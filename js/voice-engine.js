export class VoiceEngine {
  constructor({ onSpeakingChange, onAudioLevel, onStatus }) {
    this.onSpeakingChange = onSpeakingChange || (() => {});
    this.onAudioLevel = onAudioLevel || (() => {});
    this.onStatus = onStatus || (() => {});
    this.queue = [];
    this.isPlaying = false;
    this.currentAudio = null;
    this.audioCtx = null;
    this.analyser = null;
    this.rafId = null;
    this.browserVoices = [];
    this.synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
    if (this.synth) {
      this._loadVoices();
      this.synth.onvoiceschanged = () => this._loadVoices();
    }
  }

  _loadVoices() {
    if (!this.synth) return;
    const all = this.synth.getVoices() || [];
    this.browserVoices = [...all].sort((a, b) => {
      const score = v => (v.lang.startsWith('hi') ? 3 : v.lang === 'en-IN' ? 2 : v.lang.startsWith('en') ? 1 : 0);
      return score(b) - score(a);
    });
  }

  enqueue(items, settings, agents, onQueueComplete) {
    this.stop();
    this.queue = [...items];
    this._onComplete = onQueueComplete || (() => {});
    this._processNext(settings, agents);
  }

  stop() {
    this.queue = [];
    this.isPlaying = false;
    this._stopAnim();
    if (this.synth) {
      try { this.synth.cancel(); } catch {}
    }
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.src = '';
      } catch {}
      this.currentAudio = null;
    }
    this.onSpeakingChange(null, '');
    this.onAudioLevel(0);
  }

  skip(settings, agents) {
    if (this.synth) {
      try { this.synth.cancel(); } catch {}
    }
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.src = '';
      } catch {}
      this.currentAudio = null;
    }
    this._stopAnim();
    this._processNext(settings, agents);
  }

  async _processNext(settings, agents) {
    if (!this.queue.length) {
      this.isPlaying = false;
      this._stopAnim();
      this.onSpeakingChange(null, '');
      this.onAudioLevel(0);
      if (this._onComplete) {
        const cb = this._onComplete;
        this._onComplete = null;
        cb();
      }
      return;
    }

    this.isPlaying = true;
    const item = this.queue.shift();
    const agent = agents.find(a => a.id === item.speaker) || agents[0];
    this.onSpeakingChange(agent, item.text);

    try {
      const provider = settings.voiceProvider || 'browser';
      const ttsKey = (settings.voiceApiKey || '').trim() || (provider === 'openai' && settings.brainProvider === 'openai' ? (settings.brainApiKey || '').trim() : '');

      if (provider === 'openai' && ttsKey) {
        await this._speakOpenAI(agent, item.text, ttsKey, settings);
      } else if (provider === 'elevenlabs' && ttsKey && (settings.voiceMap?.[agent.id]?.elevenVoiceId || agent.elevenVoiceId)) {
        await this._speakElevenLabs(agent, item.text, ttsKey, settings);
      } else {
        await this._speakBrowser(agent, item.text, agents, settings);
      }
    } catch (err) {
      this.onStatus(err.message || 'Voice fallback to browser speech.');
      try {
        await this._speakBrowser(agent, item.text, agents, settings);
      } catch {}
    }

    if (this.isPlaying) {
      setTimeout(() => this._processNext(settings, agents), 220);
    }
  }

  async _speakOpenAI(agent, text, apiKey, settings) {
    const model = (settings.voiceModel || 'gpt-4o-mini-tts').trim();
    const voice = settings.voiceMap?.[agent.id]?.openaiVoice || agent.openaiVoice || 'alloy';
    const body = { model, voice, input: text, response_format: 'mp3' };
    if (model.includes('tts') && model.includes('4o')) {
      body.instructions = `Speak like a real friendly Indian teammate named ${agent.name} (${agent.role}). Personality: ${agent.vibe}. Deliver natural warm Hinglish phrasing.`;
    }
    const res = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error(`OpenAI TTS error (${res.status})`);
    const blob = await res.blob();
    await this._playBlob(blob);
  }

  async _speakElevenLabs(agent, text, apiKey, settings) {
    const voiceId = (settings.voiceMap?.[agent.id]?.elevenVoiceId || agent.elevenVoiceId || '').trim();
    const modelId = (settings.voiceModel || 'eleven_multilingual_v2').trim();
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg'
      },
      body: JSON.stringify({
        text,
        model_id: modelId,
        voice_settings: { stability: 0.45, similarity_boost: 0.8 }
      })
    });
    if (!res.ok) throw new Error(`ElevenLabs error (${res.status})`);
    const blob = await res.blob();
    await this._playBlob(blob);
  }

  _playBlob(blob) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      this.currentAudio = audio;
      this._startAudioAnalyser(audio);
      audio.onended = () => {
        URL.revokeObjectURL(url);
        this.currentAudio = null;
        this._stopAnim();
        resolve();
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        this.currentAudio = null;
        this._stopAnim();
        reject(new Error('Audio playback failed'));
      };
      audio.play().catch(reject);
    });
  }

  _speakBrowser(agent, text, agents, settings) {
    return new Promise((resolve) => {
      if (!this.synth) {
        this._startSyntheticWave();
        setTimeout(() => { this._stopAnim(); resolve(); }, Math.min(4000, Math.max(1500, text.length * 42)));
        return;
      }
      const utter = new SpeechSynthesisUtterance(text);
      const desiredName = settings.voiceMap?.[agent.id]?.browserVoiceName || '';
      let chosen = this.browserVoices.find(v => v.name === desiredName);
      if (!chosen && this.browserVoices.length) {
        const hiOrIn = this.browserVoices.filter(v => v.lang.startsWith('hi') || v.lang === 'en-IN');
        const pool = hiOrIn.length ? hiOrIn : this.browserVoices;
        const idx = Math.max(0, agents.findIndex(a => a.id === agent.id));
        chosen = pool[idx % pool.length];
      }
      if (chosen) {
        utter.voice = chosen;
        utter.lang = chosen.lang;
      } else {
        utter.lang = 'en-IN';
      }
      utter.pitch = Number(settings.voiceMap?.[agent.id]?.pitch ?? agent.browserPitch ?? 1.0);
      utter.rate = Number(settings.voiceMap?.[agent.id]?.rate ?? agent.browserRate ?? 1.0);
      this._startSyntheticWave();
      utter.onend = () => { this._stopAnim(); resolve(); };
      utter.onerror = () => { this._stopAnim(); resolve(); };
      this.synth.speak(utter);
    });
  }

  _startAudioAnalyser(audio) {
    this._stopAnim();
    try {
      if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const src = this.audioCtx.createMediaElementSource(audio);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 64;
      src.connect(this.analyser);
      this.analyser.connect(this.audioCtx.destination);
      const buf = new Uint8Array(this.analyser.frequencyBinCount);
      const tick = () => {
        if (!this.currentAudio) return;
        this.analyser.getByteFrequencyData(buf);
        const avg = buf.reduce((s, v) => s + v, 0) / buf.length;
        this.onAudioLevel(Math.min(1, avg / 110));
        this.rafId = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      this._startSyntheticWave();
    }
  }

  _startSyntheticWave() {
    this._stopAnim();
    let t = 0;
    const tick = () => {
      t += 0.14;
      const level = 0.3 + 0.55 * Math.abs(Math.sin(t) * Math.cos(t * 0.43));
      this.onAudioLevel(level);
      this.rafId = requestAnimationFrame(tick);
    };
    tick();
  }

  _stopAnim() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    this.onAudioLevel(0);
  }
}
