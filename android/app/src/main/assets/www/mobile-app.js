(function () {
  const native = window.AndroidNative || null;

  const AGENTS = [
    { id: 'head', name: 'Head', role: 'Meeting Host', av: '', pitch: 0.94, rate: 1.0, lang: 'hi-IN', kws: ['head', 'team', 'meeting'] },
    { id: 'zinko', name: 'Zinko', role: 'IG DMs', av: './assets/avatars/zinko.jpg', pitch: 1.22, rate: 1.08, lang: 'hi-IN', kws: ['zinko', 'instagram', 'insta', 'ig', 'dm', 'comment'] },
    { id: 'numo', name: 'Numo', role: 'FB Analytics', av: './assets/avatars/numo.jpg', pitch: 0.85, rate: 0.96, lang: 'hi-IN', kws: ['numo', 'facebook', 'fb', 'stats', 'views', 'share'] },
    { id: 'rango', name: 'Rango', role: 'Covers', av: './assets/avatars/rango.jpg', pitch: 1.12, rate: 1.04, lang: 'hi-IN', kws: ['rango', 'cover', 'thumbnail', 'design'] },
    { id: 'synco', name: 'Synco', role: 'Edit Plan', av: './assets/avatars/synco.jpg', pitch: 1.0, rate: 1.05, lang: 'hi-IN', kws: ['synco', 'edit', 'video', 'mp4', 'cut', 'reel'] },
    { id: 'katha', name: 'Katha', role: 'Scripts', av: './assets/avatars/katha.jpg', pitch: 1.18, rate: 1.03, lang: 'hi-IN', kws: ['katha', 'script', 'hook', 'caption', 'idea'] },
    { id: 'aaroh', name: 'Aaroh', role: 'YouTube SEO', av: './assets/avatars/aaroh.jpg', pitch: 0.96, rate: 1.0, lang: 'hi-IN', kws: ['aaroh', 'youtube', 'yt', 'shorts', 'title', 'kids'] },
    { id: 'khojo', name: 'Khojo', role: 'Research', av: './assets/avatars/khojo.jpg', pitch: 1.03, rate: 1.0, lang: 'hi-IN', kws: ['khojo', 'research', 'compare', 'snapchat', 'sharechat'] },
    { id: 'sutra', name: 'Sutra', role: 'Day Planner', av: './assets/avatars/sutra.jpg', pitch: 1.14, rate: 0.98, lang: 'hi-IN', kws: ['sutra', 'plan', 'schedule', 'task', 'aaj'] },
    { id: 'niti', name: 'Niti', role: 'Deals', av: './assets/avatars/niti.jpg', pitch: 1.08, rate: 0.97, lang: 'hi-IN', kws: ['niti', 'deal', 'brand', 'collab', 'rate', 'price'] },
    { id: 'bodhi', name: 'Bodhi', role: 'Study Quiz', av: './assets/avatars/bodhi.jpg', pitch: 0.95, rate: 0.95, lang: 'hi-IN', kws: ['bodhi', 'study', 'quiz', 'notes'] },
    { id: 'tarka', name: 'Tarka', role: 'Code Review', av: './assets/avatars/tarka.jpg', pitch: 0.91, rate: 1.02, lang: 'hi-IN', kws: ['tarka', 'code', 'bug', 'apk', 'app'] },
    { id: 'sikka', name: 'Sikka', role: 'INR Budget', av: './assets/avatars/sikka.jpg', pitch: 1.09, rate: 1.01, lang: 'hi-IN', kws: ['sikka', 'expense', 'budget', 'kharcha', 'paisa'] }
  ];

  const ROLL_CALL = [
    { id: 'head', text: 'Namaste Boss! AI CreatorX Studio APK live hai. Main Head bol raha hoon — chalo sab hello bolo!' },
    { id: 'zinko', text: 'Hello Boss! Instagram aicreatorxofficial par Reel live hai. Comments milte hi draft ready!' },
    { id: 'aaroh', text: 'Hi Boss! YouTube par V2 voiced Short public hai! Kids World ko Connect tab se jod do.' },
    { id: 'numo', text: 'Namaste Boss. Facebook connect hote hi main exact views aur shares report dunga.' },
    { id: 'rango', text: 'Hey Boss! V2 9:16 aur 16:9 thumbnail dono ready hain — ekdum crisp!' },
    { id: 'synco', text: 'Yo Boss! Publish tab se ek video chuno aur saare apps par ek-ek tap mein bhej do.' },
    { id: 'katha', text: 'Hello Boss! Agle viral hook ka idea bolo, 3 seconds ke liye killer opening dungi!' },
    { id: 'khojo', text: 'Fact check: Snapchat, ShareChat aur X ke liye native Share menu best kaam karta hai.' },
    { id: 'niti', text: 'Namaste! Brand deals aane par apna rate card bata dena, turant draft kar dungi.' },
    { id: 'sutra', text: 'Hello Boss! Friday 6 PM IST review schedule set hai.' },
    { id: 'sikka', text: 'Hi Boss! Hafte ke INR kharche bhejna, exact total aur saving tip ready hai.' },
    { id: 'bodhi', text: 'Notes doge toh ek-ek karke 5 sawaalon ka quiz karwayenge!' },
    { id: 'tarka', text: 'APK pure Android native audio aur zero secret keys ke saath safe build hua hai. Over to you!' }
  ];

  let targetAgent = 'all';
  let speakQueue = [];
  let speaking = false;
  let chatHistory = [];
  let settings = loadSettings();

  function loadSettings() {
    try {
      return JSON.parse(localStorage.getItem('cx_apk_settings') || '{}');
    } catch { return {}; }
  }
  function saveSettings() {
    localStorage.setItem('cx_apk_settings', JSON.stringify(settings));
  }

  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(window._t);
    window._t = setTimeout(() => t.classList.add('hidden'), 2400);
  }

  // Tabs
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.id === 'tab-' + btn.dataset.tab));
    });
  });

  // Publish Hub
  document.getElementById('pickVideoBtn').addEventListener('click', () => {
    if (native && native.pickVideo) native.pickVideo();
    else toast('Video picker works inside the Android APK.');
  });

  window.__onVideoPicked = (name) => {
    const el = document.getElementById('pickedVideoInfo');
    el.textContent = 'Ready: ' + name;
    el.classList.add('ready');
    toast('Video selected! Ab kisi bhi platform button par tap karo.');
  };

  function getTitle() { return document.getElementById('postTitle').value.trim(); }
  function getCaption() { return document.getElementById('postCaption').value.trim(); }

  document.getElementById('copyTitleBtn').addEventListener('click', () => {
    if (native && native.copyText) native.copyText('Title', getTitle());
    else navigator.clipboard?.writeText(getTitle());
  });
  document.getElementById('copyCaptionBtn').addEventListener('click', () => {
    if (native && native.copyText) native.copyText('Caption', getCaption());
    else navigator.clipboard?.writeText(getCaption());
  });

  document.querySelectorAll('.plat-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const pkg = btn.dataset.pkg;
      const label = btn.dataset.label;
      const text = pkg === 'com.google.android.youtube' ? (getTitle() + '\n\n' + getCaption()) : getCaption();
      if (native && native.shareToPlatform) native.shareToPlatform(pkg, label, text);
      else toast('APK mein install karke 1-tap share use karo!');
    });
  });

  document.querySelectorAll('[data-url]').forEach(btn => {
    btn.addEventListener('click', () => {
      const url = btn.dataset.url;
      if (native && native.openUrl) native.openUrl(url);
      else window.open(url, '_blank');
    });
  });

  // Saved Webhook
  const whInput = document.getElementById('webhookUrl');
  whInput.value = settings.webhookUrl || '';
  document.getElementById('sendWebhookBtn').addEventListener('click', () => {
    const url = whInput.value.trim();
    if (!url) { toast('Pehle Zapier Webhook URL daalo!'); return; }
    settings.webhookUrl = url;
    saveSettings();
    const payload = JSON.stringify({
      brand: 'AI CreatorX',
      title: getTitle(),
      caption: getCaption(),
      videoUrl: document.getElementById('publicVideoUrl').value.trim(),
      instagram: '@aicreatorxofficial',
      youtube: '@aicreatorx.official',
      timestamp: new Date().toISOString()
    });
    document.getElementById('webhookStatus').textContent = 'Sending webhook...';
    if (native && native.triggerWebhook) native.triggerWebhook(url, payload);
    else toast('Webhook works inside APK.');
  });
  window.__onWebhookResult = (ok, msg) => {
    document.getElementById('webhookStatus').textContent = msg;
    toast(ok ? 'Webhook triggered!' : 'Webhook failed');
  };

  // Native TTS Queue
  const voiceStatus = document.getElementById('voiceStatusLine');
  window.__onNativeTtsReady = (ok) => {
    voiceStatus.textContent = ok ? 'Android Native Hindi/Indian Voice: READY' : 'Android TTS init warning — check phone Speech settings';
  };
  setTimeout(() => {
    if (native && native.isTtsReady && native.isTtsReady()) {
      voiceStatus.textContent = 'Android Native Hindi/Indian Voice: READY';
    } else if (!native) {
      voiceStatus.textContent = 'Browser preview mode (install APK for native Android TTS)';
    }
  }, 800);

  function setStage(a, text, isSpeaking) {
    document.getElementById('stageName').textContent = a.name;
    document.getElementById('stageRole').textContent = a.role;
    document.getElementById('stageQuote').textContent = '"' + text + '"';
    const av = document.getElementById('stageAv');
    av.classList.toggle('speaking', !!isSpeaking);
    av.innerHTML = a.av ? `<img src="${a.av}" alt="${a.name}" />` : a.name.slice(0, 2).toUpperCase();
    document.querySelectorAll('.agent-tile').forEach(el => {
      el.classList.toggle('active', el.dataset.id === a.id);
    });
  }

  function addBubble(name, text, isUser) {
    chatHistory.push({ name, text, isUser });
    const log = document.getElementById('chatLog');
    const div = document.createElement('div');
    div.className = 'bubble' + (isUser ? ' user' : '');
    const head = document.createElement('div');
    head.className = 'bubble-head';
    head.textContent = name;
    const body = document.createElement('div');
    body.textContent = text;
    div.appendChild(head);
    div.appendChild(body);
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
  }

  function playQueue(items) {
    speakQueue = [...items];
    speaking = true;
    nextInQueue();
  }

  function stopAllSpeech() {
    speakQueue = [];
    speaking = false;
    if (native && native.stopSpeech) native.stopSpeech();
    if (window.speechSynthesis) try { window.speechSynthesis.cancel(); } catch {}
    document.getElementById('stageAv').classList.remove('speaking');
    voiceStatus.textContent = 'Stopped.';
  }

  function nextInQueue() {
    if (!speakQueue.length) {
      speaking = false;
      document.getElementById('stageAv').classList.remove('speaking');
      voiceStatus.textContent = 'Ready — tap Mic ya Roll Call!';
      return;
    }
    const item = speakQueue.shift();
    const a = AGENTS.find(x => x.id === item.id) || AGENTS[0];
    setStage(a, item.text, true);
    addBubble(a.name, item.text, false);
    voiceStatus.textContent = `Speaking: ${a.name} (pitch ${a.pitch}, rate ${a.rate})`;
    if (native && native.speak) {
      native.speak(item.text, a.pitch, a.rate, a.lang, item.id + '_' + Date.now());
    } else if (window.speechSynthesis) {
      const u = new SpeechSynthesisUtterance(item.text);
      u.pitch = a.pitch; u.rate = a.rate; u.lang = 'en-IN';
      u.onend = () => setTimeout(nextInQueue, 200);
      u.onerror = () => setTimeout(nextInQueue, 200);
      window.speechSynthesis.speak(u);
    } else {
      setTimeout(nextInQueue, 2200);
    }
  }

  window.__onNativeTtsDone = () => { if (speaking) setTimeout(nextInQueue, 220); };
  window.__onNativeTtsError = (err) => {
    voiceStatus.textContent = 'Voice error: ' + err;
    if (speaking) setTimeout(nextInQueue, 250);
  };

  // Roster
  const roster = document.getElementById('agentRoster');
  roster.innerHTML = AGENTS.slice(1).map(a => `
    <button class="agent-tile" data-id="${a.id}" type="button">
      <img src="${a.av}" alt="${a.name}" />
      <strong>${a.name}</strong>
      <span>${a.role}</span>
    </button>
  `).join('');
  roster.querySelectorAll('.agent-tile').forEach(btn => {
    btn.addEventListener('click', () => {
      targetAgent = btn.dataset.id;
      const a = AGENTS.find(x => x.id === targetAgent);
      playQueue([{ id: a.id, text: `Haan Boss, main ${a.name} bol raha hoon! Batao kya kaam hai?` }]);
    });
  });

  document.getElementById('addressAllBtn').addEventListener('click', () => {
    targetAgent = 'all';
    document.querySelectorAll('.agent-tile').forEach(el => el.classList.remove('active'));
    toast('Full Squad active!');
  });
  document.getElementById('rollCallBtn').addEventListener('click', () => playQueue(ROLL_CALL));
  document.getElementById('stopVoiceBtn').addEventListener('click', stopAllSpeech);
  document.getElementById('testHeaderBtn').addEventListener('click', () => {
    document.querySelector('[data-tab="squad"]').click();
    playQueue([{ id: 'zinko', text: 'Hello Boss! Awaaz check one two three. Main Zinko bol raha hoon, kya aapko meri aawaz sunai di?' }]);
  });

  // Mic
  document.getElementById('micBtn').addEventListener('click', () => {
    stopAllSpeech();
    if (native && native.startMic) native.startMic('hi-IN');
    else toast('Native mic works inside APK.');
  });
  window.__onNativeSpeechResult = (spoken) => {
    document.getElementById('chatInput').value = spoken;
    handleChatSend(spoken);
  };

  function localReply(agent, text) {
    const q = text.toLowerCase();
    if (/hello|hi|namaste/.test(q)) return `Hello Boss! Main ${agent.name} (${agent.role}) ready hoon. Batao kya hukm hai?`;
    if (agent.id === 'zinko') return 'Instagram aicreatorxofficial ready hai Boss! Publish tab se 1 tap mein share karo ya comment link confirm karo.';
    if (agent.id === 'numo') return 'Connect tab se Facebook Page link kar do — stats aur comparisons turant shuru!';
    if (agent.id === 'aaroh') return 'YouTube AICreatorX live hai! Kids World ko Connect tab se link karna baaki hai.';
    return `Samajh gaya Boss! ${agent.name} ready hai — Connect tab mein Gemini ya OpenAI key daal kar aur smart Hinglish baat kar sakte ho.`;
  }

  async function handleChatSend(raw) {
    const text = (raw || '').trim();
    if (!text) return;
    document.getElementById('chatInput').value = '';
    addBubble('Boss (You)', text, true);

    const provider = settings.aiProvider || 'local';
    const key = (settings.aiKey || '').trim();

    if (provider !== 'local' && key) {
      try {
        const prompt = `You run a Hindi/Hinglish meeting for AI CreatorX (@aicreatorxofficial IG, @aicreatorx.official YT). Target: ${targetAgent}. Pick 1-3 agents from: ${AGENTS.map(a => a.id + '(' + a.role + ')').join(', ')}. Reply ONLY JSON array: [{"id":"zinko","text":"short spoken Hinglish"}]. User: ${text}`;
        let rawReply = '';
        if (provider === 'gemini') {
          const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json' } })
          });
          const d = await r.json();
          rawReply = d?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
        } else {
          const r = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
            body: JSON.stringify({ model: 'gpt-4o-mini', messages: [{ role: 'user', content: prompt }] })
          });
          const d = await r.json();
          rawReply = d?.choices?.[0]?.message?.content || '[]';
        }
        const parsed = JSON.parse(rawReply.replace(/```json|```/g, '').trim());
        if (Array.isArray(parsed) && parsed.length) {
          playQueue(parsed.map(x => ({ id: x.id || 'head', text: String(x.text || '') })));
          return;
        }
      } catch (e) {
        toast('AI API fallback to Local mode');
      }
    }

    let picked;
    if (targetAgent !== 'all') {
      picked = [AGENTS.find(a => a.id === targetAgent) || AGENTS[0]];
    } else if (/sab|sabhi|all|hello/.test(text.toLowerCase())) {
      picked = AGENTS.filter(a => ['head', 'zinko', 'aaroh', 'rango'].includes(a.id));
    } else {
      const m = AGENTS.find(a => a.kws.some(k => text.toLowerCase().includes(k)));
      picked = m ? [m] : [AGENTS[0], AGENTS[5]];
    }
    playQueue(picked.map(a => ({ id: a.id, text: localReply(a, text) })));
  }

  document.getElementById('chatSendBtn').addEventListener('click', () => handleChatSend(document.getElementById('chatInput').value));

  // Settings Tab
  document.getElementById('aiProvider').value = settings.aiProvider || 'local';
  document.getElementById('aiKey').value = settings.aiKey || '';
  document.getElementById('saveKeyBtn').addEventListener('click', () => {
    settings.aiProvider = document.getElementById('aiProvider').value;
    settings.aiKey = document.getElementById('aiKey').value.trim();
    saveSettings();
    toast('Settings saved on phone!');
  });
})();
