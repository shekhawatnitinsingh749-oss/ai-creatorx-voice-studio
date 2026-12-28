export class VoiceEngine {
  constructor({ onSpeakingChange, onAudioLevel, onStatus, onTurnStart }) {
    this.onSpeakingChange = onSpeakingChange || (() => {});
    this.onAudioLevel = onAudioLevel || (() => {});
    this.onStatus = onStatus || (() => {});
    this.onTurnStart = onTurnStart || (() => {});
    this.queue = [];
    this.isPlaying = false;
    this.currentAudio = null;
    this.audioCtx = null;
    this.analyser = null;
    this.rafId = null;
    this.keepAliveId = null;
    this.watchdogId = null;
    this._activeUtter = null;
    this._runId = 0;
    this._nextTimer = null;
    this.browserVoices = [];
    this.synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
    if (this.synth) {
      this._loadVoices();
      this.synth.onvoiceschanged = () => {
        this._loadVoices();
        if (this.onVoicesChanged) this.onVoicesChanged(this.browserVoices);
      };
      // Chrome sometimes populates voices lazily after first getVoices()
      setTimeout(() => this._loadVoices(), 250);
      setTimeout(() => this._loadVoices(), 1000);
    }
  }

  _loadVoices() {
    if (!this.synth) return [];
    const all = this.synth.getVoices() || [];
    this.browserVoices = [...all].sort((a, b) => {
      const score = v => {
        const l = (v.lang || '').toLowerCase();
        if (l.startsWith('hi-in') || l === 'hi') return 4;
        if (l === 'en-in') return 3;
        if (l.startsWith('en-')) return 2;
        return 1;
      };
      return score(b) - score(a);
    });
    return this.browserVoices;
  }

  getVoices() {
    if (!this.browserVoices.length) this._loadVoices();
    return this.browserVoices;
  }

  unlock() {
    try {
      if (!this.audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) this.audioCtx = new Ctx();
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
    } catch {}
    if (this.synth) {
      try {
        if (this.synth.paused) this.synth.resume();
      } catch {}
    }
  }

  playChime() {
    try {
      this.unlock();
      if (!this.audioCtx) return;
      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.09);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    } catch {}
  }

  enqueue(items, settings, agents, onQueueComplete) {
    this.unlock();
    const hadActiveSpeech = !!(this.synth && (this.synth.speaking || this.synth.pending)) || !!this.currentAudio || this.isPlaying;
    this._clearTimers();
    this._runId += 1;
    const runId = this._runId;
    this.queue = [...items];
    this._onComplete = onQueueComplete || (() => {});
    this.isPlaying = true;
    this._stopAnim();

    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.src = '';
      } catch {}
      this.currentAudio = null;
    }

    if (this.synth && (this.synth.speaking || this.synth.pending)) {
      try { this.synth.cancel(); } catch {}
    }

    // Classic Chrome/Android fix: wait ~100ms after cancel() so Chrome doesn't eat the next utterance.
    if (hadActiveSpeech) {
      this._nextTimer = setTimeout(() => {
        if (this._runId === runId) this._processNext(settings, agents, runId);
      }, 110);
    } else {
      this._processNext(settings, agents, runId);
    }
  }

  stop() {
    this._runId += 1;
    this._clearTimers();
    this.queue = [];
    this.isPlaying = false;
    this._activeUtter = null;
    this._onComplete = null;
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
    this.onStatus('Audio stopped.');
  }

  skip(settings, agents) {
    if (!this.isPlaying && !this.queue.length) return;
    this._runId += 1;
    const runId = this._runId;
    this._clearTimers();
    this._activeUtter = null;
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
    this._nextTimer = setTimeout(() => {
      if (this._runId === runId) this._processNext(settings, agents, runId);
    }, 100);
  }

  _clearTimers() {
    if (this._nextTimer) {
      clearTimeout(this._nextTimer);
      this._nextTimer = null;
    }
    if (this.watchdogId) {
      clearTimeout(this.watchdogId);
      this.watchdogId = null;
    }
    if (this.keepAliveId) {
      clearInterval(this.keepAliveId);
      this.keepAliveId = null;
    }
  }

  async _processNext(settings, agents, runId) {
    if (this._runId !== runId) return;
    if (!this.queue.length) {
      this.isPlaying = false;
      this._activeUtter = null;
      this._clearTimers();
      this._stopAnim();
      this.onSpeakingChange(null, '');
      this.onAudioLevel(0);
      this.onStatus('Ready — tap mic, type, or click Test Sound.');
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
    this.onTurnStart(agent, item);
    this.onSpeakingChange(agent, item.text);

    try {
      const provider = settings.voiceProvider || 'browser';
      const ttsKey =
        (settings.voiceApiKey || '').trim() ||
        (provider === 'openai' && settings.brainProvider === 'openai'
          ? (settings.brainApiKey || '').trim()
          : '');
      const hasElevenVoice = !!(settings.voiceMap?.[agent.id]?.elevenVoiceId || agent.elevenVoiceId || '').trim();

      if (provider === 'openai' && ttsKey) {
        this.onStatus(`Speaking: ${agent.name} (OpenAI TTS)...`);
        await this._speakOpenAI(agent, item.text, ttsKey, settings, runId);
      } else if (provider === 'elevenlabs' && ttsKey && hasElevenVoice) {
        this.onStatus(`Speaking: ${agent.name} (ElevenLabs)...`);
        await this._speakElevenLabs(agent, item.text, ttsKey, settings, runId);
      } else {
        await this._speakBrowser(agent, item.text, agents, settings, runId, false);
      }
    } catch (err) {
      if (this._runId !== runId) return;
      this.onStatus(`Fallback (${err.message || 'TTS failed'}) — trying browser voice...`);
      try {
        await this._speakBrowser(agent, item.text, agents, settings, runId, false);
      } catch {}
    }

    if (this._runId === runId && this.isPlaying) {
      this._nextTimer = setTimeout(() => {
        if (this._runId === runId) this._processNext(settings, agents, runId);
      }, 240);
    }
  }

  async _speakOpenAI(agent, text, apiKey, settings, runId) {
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
    if (this._runId !== runId) return;
    const blob = await res.blob();
    await this._playBlob(blob, runId);
  }

  async _speakElevenLabs(agent, text, apiKey, settings, runId) {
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
    if (this._runId !== runId) return;
    const blob = await res.blob();
    await this._playBlob(blob, runId);
  }

  _playBlob(blob, runId) {
    return new Promise((resolve, reject) => {
      if (this._runId !== runId) {
        resolve();
        return;
      }
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      this.currentAudio = audio;
      this._startAudioAnalyser(audio);
      audio.onended = () => {
        URL.revokeObjectURL(url);
        if (this.currentAudio === audio) this.currentAudio = null;
        this._stopAnim();
        resolve();
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        if (this.currentAudio === audio) this.currentAudio = null;
        this._stopAnim();
        reject(new Error('Audio playback blocked or failed'));
      };
      audio.play().catch((err) => {
        URL.revokeObjectURL(url);
        if (this.currentAudio === audio) this.currentAudio = null;
        this._stopAnim();
        reject(err);
      });
    });
  }

  _speakBrowser(agent, text, agents, settings, runId, isRetry) {
    return new Promise((resolve) => {
      if (this._runId !== runId) {
        resolve();
        return;
      }
      if (!this.synth) {
        this.onStatus('Is browser mein SpeechSynthesis nahi hai — Chrome/Edge use karo ya OpenAI/ElevenLabs TTS add karo.');
        this._startSyntheticWave();
        setTimeout(() => { this._stopAnim(); resolve(); }, Math.min(3800, Math.max(1500, text.length * 40)));
        return;
      }

      const voices = this.getVoices();
      const utter = new SpeechSynthesisUtterance(text);
      utter.volume = 1.0;

      let chosen = null;
      if (!isRetry && voices.length) {
        const desiredName = settings.voiceMap?.[agent.id]?.browserVoiceName || '';
        chosen = voices.find(v => v.name === desiredName) || null;
        if (!chosen) {
          // Prefer en-IN / English voices for Roman Hinglish, falling back to hi-IN if that's all that exists
          const enIn = voices.filter(v => (v.lang || '').toLowerCase() === 'en-in');
          const hiIn = voices.filter(v => (v.lang || '').toLowerCase().startsWith('hi'));
          const enAny = voices.filter(v => (v.lang || '').toLowerCase().startsWith('en'));
          const pool = enIn.length ? enIn : (enAny.length ? [...enAny, ...hiIn] : voices);
          const idx = Math.max(0, agents.findIndex(a => a.id === agent.id));
          chosen = pool[idx % pool.length] || voices[0];
        }
      }

      if (chosen) {
        utter.voice = chosen;
        utter.lang = chosen.lang;
      } else {
        utter.lang = 'en-IN';
      }

      const pitch = Number(settings.voiceMap?.[agent.id]?.pitch ?? agent.browserPitch ?? 1.0);
      const rate = Number(settings.voiceMap?.[agent.id]?.rate ?? agent.browserRate ?? 1.0);
      utter.pitch = Math.min(2, Math.max(0.5, pitch || 1.0));
      utter.rate = Math.min(2, Math.max(0.5, rate || 1.0));

      // Keep strong reference so Chrome never GC's the utterance mid-speech!
      this._activeUtter = utter;

      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        this._clearTimers();
        if (this._activeUtter === utter) this._activeUtter = null;
        this._stopAnim();
        resolve();
      };

      const voiceLabel = chosen ? `${chosen.name} (${chosen.lang})` : 'System Default';
      this.onStatus(
        voices.length
          ? `Speaking: ${agent.name} · ${voiceLabel}`
          : `Speaking: ${agent.name} (0 browser voices detected — check phone/PC volume & Chrome)`
      );

      utter.onstart = () => {
        if (this._runId !== runId) {
          try { this.synth.cancel(); } catch {}
          done();
          return;
        }
        this._startSyntheticWave();
      };

      utter.onend = () => done();

      utter.onerror = (ev) => {
        const errCode = ev?.error || 'unknown';
        if (errCode === 'canceled' || errCode === 'interrupted') {
          done();
          return;
        }
        if (!isRetry && chosen && this._runId === runId) {
          this.onStatus(`${chosen.name} failed (${errCode}) — retrying default voice...`);
          this._activeUtter = null;
          this._clearTimers();
          this._speakBrowser(agent, text, agents, settings, runId, true).then(resolve);
          return;
        }
        this.onStatus(`Browser voice error: ${errCode}. Phone volume / Chrome TTS check karo ya Settings mein OpenAI/ElevenLabs lagao.`);
        done();
      };

      // Chrome 15s pause workaround
      this.keepAliveId = setInterval(() => {
        try {
          if (this.synth && this.synth.paused) this.synth.resume();
        } catch {}
      }, 4500);

      // Watchdog so silent hanging voices never freeze the meeting
      const maxMs = Math.max(7000, Math.min(24000, text.length * 145 + 3000));
      this.watchdogId = setTimeout(() => {
        if (!settled) {
          this.onStatus(`Voice timed out for ${agent.name} — advancing to next speaker.`);
          try { this.synth.cancel(); } catch {}
          done();
        }
      }, maxMs);

      this._startSyntheticWave();
      try {
        if (this.synth.paused) this.synth.resume();
        this.synth.speak(utter);
      } catch (e) {
        this.onStatus(`Speech launch failed: ${e.message || e}`);
        done();
      }
    });
  }

  _startAudioAnalyser(audio) {
    this._stopAnim();
    try {
      this.unlock();
      if (!this.audioCtx) return this._startSyntheticWave();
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
