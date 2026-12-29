(function () {
  const native = window.AndroidNative || null;

  // Head + 14 Specialist Agents (exact roles requested by user)
  const AGENTS = [
    { id: 'head', name: 'Strict Head', role: 'Boss Commander & Hisab', av: '', mono: 'HQ', pitch: 0.92, rate: 1.0, kws: ['head', 'hisab', 'हिसाब', 'report', 'रिपोर्ट', 'status', 'स्टेटस', 'team', 'टीम'] },
    { id: 'zinko', name: 'Zinko', role: 'All-Channel DMs', av: './assets/avatars/zinko.jpg', pitch: 1.2, rate: 1.07, kws: ['zinko', 'जिंको', 'dm', 'डीएम', 'comment', 'कमेंट', 'instagram', 'इंस्टाग्राम', 'इंस्टा', 'insta', 'message', 'मैसेज'] },
    { id: 'katha', name: 'Katha', role: 'Script Writer', av: './assets/avatars/katha.jpg', pitch: 1.15, rate: 1.04, kws: ['katha', 'कथा', 'script', 'स्क्रिप्ट', 'hook', 'हुक', 'story', 'कहानी'] },
    { id: 'rango', name: 'Rango', role: 'Thumbnail Maker', av: './assets/avatars/rango.jpg', pitch: 1.1, rate: 1.03, kws: ['rango', 'रंगो', 'thumbnail', 'थंबनेल', 'थम्बनेल', 'cover', 'कवर', 'poster', 'design'] },
    { id: 'synco', name: 'Synco', role: 'Captions & Edits', av: './assets/avatars/synco.jpg', pitch: 1.01, rate: 1.04, kws: ['synco', 'सिंको', 'caption', 'कैप्शन', 'edit', 'एडिट', 'hashtag', 'video', 'वीडियो', 'reel', 'रील'] },
    { id: 'vahan', name: 'Vahan', role: 'Upload & Publish', av: '', mono: 'VH', pitch: 0.96, rate: 1.02, kws: ['vahan', 'वाहन', 'upload', 'अपलोड', 'publish', 'पब्लिश', 'post', 'पोस्ट', 'share', 'शेयर', 'bhej', 'भेज'] },
    { id: 'khel', name: 'Khel', role: 'Game Developer', av: '', mono: 'KH', pitch: 1.07, rate: 1.06, kws: ['khel', 'खेल', 'game', 'गेम', 'unity', 'godot', 'canvas', 'play'] },
    { id: 'tarka', name: 'Tarka', role: 'Coding Lead', av: './assets/avatars/tarka.jpg', pitch: 0.9, rate: 1.01, kws: ['tarka', 'तर्क', 'code', 'कोड', 'coding', 'कोडिंग', 'bug', 'बग', 'apk', 'app', 'ऐप', 'website'] },
    { id: 'aaroh', name: 'Aaroh', role: 'YouTube SEO', av: './assets/avatars/aaroh.jpg', pitch: 0.97, rate: 0.99, kws: ['aaroh', 'आरोह', 'youtube', 'यूट्यूब', 'yt', 'shorts', 'kids', 'title', 'seo'] },
    { id: 'numo', name: 'Numo', role: 'Analytics', av: './assets/avatars/numo.jpg', pitch: 0.86, rate: 0.96, kws: ['numo', 'न्यूमो', 'facebook', 'फेसबुक', 'fb', 'analytics', 'views', 'व्यूज', 'stats'] },
    { id: 'khojo', name: 'Khojo', role: 'Research', av: './assets/avatars/khojo.jpg', pitch: 1.02, rate: 1.0, kws: ['khojo', 'खोजो', 'research', 'रिसर्च', 'compare', 'search', 'snapchat', 'sharechat'] },
    { id: 'niti', name: 'Niti', role: 'Brand Deals', av: './assets/avatars/niti.jpg', pitch: 1.08, rate: 0.97, kws: ['niti', 'नीति', 'deal', 'डील', 'brand', 'ब्रांड', 'collab', 'price', 'rate'] },
    { id: 'sutra', name: 'Sutra', role: 'Day Planner', av: './assets/avatars/sutra.jpg', pitch: 1.13, rate: 0.98, kws: ['sutra', 'सूत्र', 'plan', 'प्लान', 'schedule', 'टाइम', 'aaj', 'आज'] },
    { id: 'sikka', name: 'Sikka', role: 'INR Expenses', av: './assets/avatars/sikka.jpg', pitch: 1.09, rate: 1.0, kws: ['sikka', 'सिक्का', 'expense', 'खर्चा', 'budget', 'बजट', 'paisa', 'पैसा'] },
    { id: 'bodhi', name: 'Bodhi', role: 'Study Coach', av: './assets/avatars/bodhi.jpg', pitch: 0.94, rate: 0.95, kws: ['bodhi', 'बोधी', 'study', 'पढ़ाई', 'quiz', 'notes', 'exam'] }
  ];

  const DEFAULT_LEDGER = [
    { id: 't1', agent: 'zinko', title: 'Instagram Reel live (@aicreatorxofficial) — DM link confirmation pending', status: 'Draft Ready', time: 'Today' },
    { id: 't2', agent: 'vahan', title: 'YouTube Short V2 voiced published (ByJZqqeOusQ)', status: 'Done', time: 'Today' },
    { id: 't3', agent: 'rango', title: 'V2 9:16 + 16:9 viral thumbnails built & saved', status: 'Done', time: 'Today' },
    { id: 't4', agent: 'numo', title: 'Connect Facebook Pages & Pinterest in Publish tab', status: 'Draft Ready', time: 'Pending Auth' }
  ];

  let targetAgent = 'all';
  let speakQueue = [];
  let speaking = false;
  let installedVoices = [];
  let settings = loadJson('cx_v2_settings', {});
  let ledger = loadJson('cx_v2_ledger', DEFAULT_LEDGER);

  function loadJson(k, fallback) {
    try { return JSON.parse(localStorage.getItem(k) || '') || fallback; } catch { return fallback; }
  }
  function saveSettings() { localStorage.setItem('cx_v2_settings', JSON.stringify(settings)); }
  function saveLedger() { localStorage.setItem('cx_v2_ledger', JSON.stringify(ledger)); renderLedger(); }

  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(window._cxToast);
    window._cxToast = setTimeout(() => t.classList.add('hidden'), 2400);
  }

  // ---------- NAVIGATION ----------
  function goTab(name) {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.id === 'tab-' + name));
    if (name === 'create') renderThumb();
  }
  document.querySelectorAll('.nav-btn').forEach(btn => btn.addEventListener('click', () => goTab(btn.dataset.tab)));

  // ---------- HEAD ACCOUNTABILITY LEDGER ("SABKA HISAB") ----------
  function addTask(agentId, title, status = 'Draft Ready') {
    const item = {
      id: 't_' + Date.now() + '_' + Math.floor(Math.random() * 999),
      agent: agentId,
      title,
      status,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    ledger.unshift(item);
    if (ledger.length > 40) ledger = ledger.slice(0, 40);
    saveLedger();
  }

  function renderLedger() {
    const done = ledger.filter(x => x.status === 'Done').length;
    const draft = ledger.length - done;
    document.getElementById('kpiTotal').textContent = ledger.length;
    document.getElementById('kpiDone').textContent = done;
    document.getElementById('kpiDraft').textContent = draft;
    document.getElementById('kpiAgents').textContent = AGENTS.length - 1;

    const list = document.getElementById('ledgerList');
    if (!ledger.length) {
      list.innerHTML = '<div class="card-desc">Abhi koi task nahi — upar se assign karo!</div>';
      return;
    }
    list.innerHTML = '';
    ledger.forEach(item => {
      const a = AGENTS.find(x => x.id === item.agent) || AGENTS[0];
      const div = document.createElement('div');
      div.className = 'ledger-item';
      div.innerHTML = `
        <div class="ledger-top">
          <strong></strong>
          <span class="status-pill ${item.status === 'Done' ? 'done' : ''}"></span>
        </div>
        <div class="ledger-desc"></div>
        <div class="ledger-foot">
          <span></span>
          <div class="ledger-btns">
            <button type="button" class="mini-btn" data-act="toggle">${item.status === 'Done' ? 'Reopen' : 'Mark Done'}</button>
            <button type="button" class="mini-btn" data-act="del">Del</button>
          </div>
        </div>`;
      div.querySelector('strong').textContent = `${a.name} (${a.role})`;
      div.querySelector('.status-pill').textContent = item.status;
      div.querySelector('.ledger-desc').textContent = item.title;
      div.querySelector('.ledger-foot span').textContent = item.time;
      div.querySelector('[data-act="toggle"]').addEventListener('click', () => {
        item.status = item.status === 'Done' ? 'Draft Ready' : 'Done';
        saveLedger();
      });
      div.querySelector('[data-act="del"]').addEventListener('click', () => {
        ledger = ledger.filter(x => x.id !== item.id);
        saveLedger();
      });
      list.appendChild(div);
    });
  }

  function buildHisabSpeech() {
    const done = ledger.filter(x => x.status === 'Done').length;
    const draft = ledger.length - done;
    return `Boss, Strict Head report! Total ${ledger.length} tasks hain — ${done} complete aur ${draft} draft ya approval par pending hain. Instagram aur YouTube AICreatorX live hain. Facebook, Pinterest aur Kids World aapke one-time login ka wait kar rahe hain.`;
  }

  document.getElementById('assignAddBtn').addEventListener('click', () => {
    const aId = document.getElementById('assignAgent').value;
    const txt = document.getElementById('assignText').value.trim();
    if (!txt) { toast('Pehle task likho!'); return; }
    addTask(aId, txt, 'Draft Ready');
    document.getElementById('assignText').value = '';
    const a = AGENTS.find(x => x.id === aId) || AGENTS[0];
    toast(`Assigned to ${a.name}!`);
    playQueue([{ id: a.id, text: `Roger Boss! Task note kar liya: ${txt}` }]);
  });

  document.getElementById('headSpeakBtn').addEventListener('click', () => {
    goTab('squad');
    playQueue([{ id: 'head', text: buildHisabSpeech() }]);
  });
  document.getElementById('quickHisabBtn').addEventListener('click', () => {
    goTab('hq');
    playQueue([{ id: 'head', text: buildHisabSpeech() }]);
  });
  document.getElementById('exportLedgerBtn').addEventListener('click', () => {
    const summary = 'AI CreatorX Head Ledger:\n' + ledger.map(x => `[${x.status}] ${x.agent.toUpperCase()}: ${x.title}`).join('\n');
    if (native && native.copyText) native.copyText('Head Hisab', summary);
    else navigator.clipboard?.writeText(summary);
    toast('Full hisab copied!');
  });

  // ---------- NATIVE REAL MULTI-VOICE ENGINE ----------
  const voiceStatus = document.getElementById('voiceStatusLine');
  window.__onNativeTtsReady = (ok, voices) => {
    installedVoices = Array.isArray(voices) ? voices : [];
    voiceStatus.textContent = ok
      ? `Native Android TTS READY · ${installedVoices.length} voices detected`
      : 'TTS warning — phone Speech/TTS settings check karo';
  };
  setTimeout(() => {
    if (native && native.refreshVoices) native.refreshVoices();
    else if (!native) voiceStatus.textContent = 'Browser mode (install APK for native Android voice)';
  }, 600);

  function pickVoiceForAgent(agentId) {
    if (!installedVoices.length) return '';
    const idx = Math.max(0, AGENTS.findIndex(a => a.id === agentId));
    // Prefer distinct hi-IN + en-IN pool first
    const pref = installedVoices.filter(v => /^(hi|en-in)/i.test(v.lang || ''));
    const pool = pref.length >= 2 ? pref : installedVoices;
    return pool[idx % pool.length].name || '';
  }

  function setStage(a, text, isSpeaking) {
    document.getElementById('stageName').textContent = a.name;
    document.getElementById('stageRole').textContent = a.role;
    document.getElementById('stageQuote').textContent = '"' + text + '"';
    const av = document.getElementById('stageAv');
    av.classList.toggle('speaking', !!isSpeaking);
    av.innerHTML = a.av ? `<img src="${a.av}" alt="${a.name}" />` : (a.mono || a.name.slice(0, 2).toUpperCase());
    document.querySelectorAll('.agent-tile').forEach(el => el.classList.toggle('active', el.dataset.id === a.id));
  }

  function addBubble(name, text, isUser) {
    const log = document.getElementById('chatLog');
    const div = document.createElement('div');
    div.className = 'bubble' + (isUser ? ' user' : '');
    const h = document.createElement('div'); h.className = 'bubble-head'; h.textContent = name;
    const b = document.createElement('div'); b.textContent = text;
    div.appendChild(h); div.appendChild(b);
    log.appendChild(div); log.scrollTop = log.scrollHeight;
  }

  function playQueue(items) {
    speakQueue = [...items];
    speaking = true;
    nextInQueue();
  }
  function stopSpeech() {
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
      voiceStatus.textContent = `Ready · ${installedVoices.length} voices`;
      return;
    }
    const item = speakQueue.shift();
    const a = AGENTS.find(x => x.id === item.id) || AGENTS[0];
    const vName = pickVoiceForAgent(a.id);
    setStage(a, item.text, true);
    addBubble(a.name, item.text, false);
    voiceStatus.textContent = `Speaking: ${a.name} (${vName ? vName.slice(-14) : 'pitch ' + a.pitch})`;
    if (native && native.speak) {
      native.speak(item.text, a.pitch, a.rate, 'hi-IN', vName, a.id + '_' + Date.now());
    } else if (window.speechSynthesis) {
      const u = new SpeechSynthesisUtterance(item.text);
      u.pitch = a.pitch; u.rate = a.rate; u.lang = 'en-IN';
      u.onend = () => setTimeout(nextInQueue, 200);
      u.onerror = () => setTimeout(nextInQueue, 200);
      window.speechSynthesis.speak(u);
    } else {
      setTimeout(nextInQueue, 2000);
    }
  }
  window.__onNativeTtsDone = () => { if (speaking) setTimeout(nextInQueue, 200); };
  window.__onNativeTtsError = (err) => {
    voiceStatus.textContent = 'Voice error: ' + err;
    if (speaking) setTimeout(nextInQueue, 240);
  };

  // ---------- FIXED BILINGUAL MIC + CONFIRM CHIPS ----------
  document.getElementById('micBtn').addEventListener('click', () => {
    stopSpeech();
    const lang = document.getElementById('micLangSel').value || 'en-IN';
    if (native && native.startMic) native.startMic(lang);
    else toast('Native mic works inside APK.');
  });

  window.__onNativeSpeechCandidates = (cands) => {
    const arr = Array.isArray(cands) ? cands : [];
    if (!arr.length) return;
    const mustConfirm = document.getElementById('confirmBeforeSend').checked;
    if (!mustConfirm) {
      document.getElementById('chatInput').value = arr[0];
      handleSend(arr[0]);
      return;
    }
    const box = document.getElementById('confirmBox');
    const chips = document.getElementById('candidateChips');
    chips.innerHTML = '';
    arr.forEach(c => {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'cand-chip'; btn.textContent = c;
      btn.addEventListener('click', () => {
        box.classList.add('hidden');
        document.getElementById('chatInput').value = c;
        handleSend(c);
      });
      chips.appendChild(btn);
    });
    document.getElementById('chatInput').value = arr[0];
    box.classList.remove('hidden');
  };
  document.getElementById('cancelConfirmBtn').addEventListener('click', () => {
    document.getElementById('confirmBox').classList.add('hidden');
  });

  // ---------- REAL ACTION ROUTER ----------
  function smartReply(agent, text) {
    const q = text.toLowerCase();
    if (agent.id === 'head') return buildHisabSpeech();
    if (agent.id === 'zinko') {
      addTask('zinko', 'DM / comment triage request: ' + text.slice(0, 50));
      return 'Zinko ready hai Boss! Instagram, Facebook aur YouTube comments paste karo — draft reply aur approved-link DM turant bana dunga. Bina OK send nahi hoga.';
    }
    if (agent.id === 'rango') {
      addTask('rango', 'Thumbnail draft: ' + text.slice(0, 40));
      setTimeout(() => goTab('create'), 900);
      return 'Rango ne Thumbnail Maker khol diya hai Boss! Create tab mein apna headline edit karke PNG seedha Gallery mein save kar lo.';
    }
    if (agent.id === 'katha') {
      document.getElementById('capTopic').value = text.slice(0, 55);
      generateCaptionPackage();
      addTask('katha', 'Script generated for: ' + text.slice(0, 40));
      return 'Katha ne Hook aur Script draft kar diya hai Boss! Create tab mein dekh kar Publish Hub bhej do.';
    }
    if (agent.id === 'synco') {
      document.getElementById('capTopic').value = text.slice(0, 55);
      generateCaptionPackage();
      addTask('synco', 'Caption generated for: ' + text.slice(0, 40));
      return 'Synco ne video ke liye Hinglish caption aur hashtags ready kar diye hain! Create tab mein review karke 1 tap mein Publish Hub bhej do.';
    }
    if (agent.id === 'vahan') {
      setTimeout(() => goTab('publish'), 900);
      return 'Vahan ne Publish Hub khol diya hai Boss! 1 video chuno aur Instagram, YouTube, Facebook, Snapchat, ShareChat, Pinterest, X par 1-1 tap mein bhej do.';
    }
    if (agent.id === 'khel') {
      addTask('khel', 'Game session: ' + text.slice(0, 45));
      setTimeout(() => goTab('create'), 900);
      return 'Khel ready hai Boss! Create tab mein playable Neon Runner game ready hai — custom game code ke liye Gemini ya OpenAI key jodo!';
    }
    if (agent.id === 'tarka') {
      addTask('tarka', 'Coding task logged: ' + text.slice(0, 45));
      return 'Tarka standby par hai Boss! Real code generation aur bug fixes ke liye Publish tab ke neeche Gemini ya OpenAI key save karo.';
    }
    return `Boss, main ${agent.name} (${agent.role}) sun raha hoon! "${text.slice(0, 40)}" note kar liya hai.`;
  }

  async function handleSend(raw) {
    const text = (raw || '').trim();
    if (!text) return;
    document.getElementById('chatInput').value = '';
    addBubble('Boss (You)', text, true);

    const provider = settings.aiProvider || 'local';
    const key = (settings.aiKey || '').trim();
    if (provider !== 'local' && key) {
      try {
        const prompt = `You are Strict Head coordinating 14 real agents for AI CreatorX (Instagram @aicreatorxofficial, YouTube @aicreatorx.official + Kids World separate). Target: ${targetAgent}. Agents: ${AGENTS.map(a => a.id + ':' + a.role).join(', ')}. Answer user accurately in natural short Hinglish (max 2 sentences per speaker). NEVER claim you posted/sent anything unless user confirmed. Return ONLY JSON array: [{"id":"zinko","text":"..."}]. User said: ${text}`;
        let out = '[]';
        if (provider === 'gemini') {
          const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json' } })
          });
          const d = await r.json();
          out = d?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
        } else {
          const r = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
            body: JSON.stringify({ model: 'gpt-4o-mini', messages: [{ role: 'user', content: prompt }] })
          });
          const d = await r.json();
          out = d?.choices?.[0]?.message?.content || '[]';
        }
        const parsed = JSON.parse(out.replace(/```json|```/g, '').trim());
        if (Array.isArray(parsed) && parsed.length) {
          addTask(parsed[0].id || 'head', text.slice(0, 60));
          playQueue(parsed.map(x => ({ id: x.id || 'head', text: String(x.text || '') })));
          return;
        }
      } catch {
        toast('API error — local smart router use kar raha hoon.');
      }
    }

    const low = text.toLowerCase();
    let chosen;
    if (targetAgent !== 'all') {
      chosen = [AGENTS.find(a => a.id === targetAgent) || AGENTS[0]];
    } else if (/sab|sabhi|all|सब|सभी|roll/.test(low)) {
      chosen = ['head', 'zinko', 'katha', 'rango', 'synco', 'vahan', 'khel', 'tarka'].map(id => AGENTS.find(a => a.id === id));
    } else {
      const m = AGENTS.find(a => a.kws.some(k => low.includes(k)));
      chosen = m ? [m] : [AGENTS[0]];
    }
    playQueue(chosen.map(a => ({ id: a.id, text: smartReply(a, text) })));
  }

  document.getElementById('chatSendBtn').addEventListener('click', () => handleSend(document.getElementById('chatInput').value));

  // Roster
  const roster = document.getElementById('agentRoster');
  roster.innerHTML = AGENTS.slice(1).map(a => `
    <button class="agent-tile" data-id="${a.id}" type="button">
      ${a.av ? `<img src="${a.av}" alt="${a.name}" />` : `<div class="mono">${a.mono}</div>`}
      <strong>${a.name}</strong>
      <span>${a.role}</span>
    </button>`).join('');
  roster.querySelectorAll('.agent-tile').forEach(btn => {
    btn.addEventListener('click', () => {
      targetAgent = btn.dataset.id;
      const a = AGENTS.find(x => x.id === targetAgent);
      playQueue([{ id: a.id, text: `Haan Boss, main ${a.name} (${a.role}) sun raha hoon!` }]);
    });
  });
  document.getElementById('addressAllBtn').addEventListener('click', () => {
    targetAgent = 'all';
    document.querySelectorAll('.agent-tile').forEach(el => el.classList.remove('active'));
    toast('Smart Route active!');
  });
  document.getElementById('rollCallBtn').addEventListener('click', () => {
    playQueue([
      { id: 'head', text: 'Strict Head roll call shuru!' },
      { id: 'zinko', text: 'Zinko ready — sabhi channels ke DM drafts!' },
      { id: 'katha', text: 'Katha ready — hooks aur scripts!' },
      { id: 'rango', text: 'Rango ready — PNG thumbnails!' },
      { id: 'synco', text: 'Synco ready — video captions aur edits!' },
      { id: 'vahan', text: 'Vahan ready — upload aur publish hub!' },
      { id: 'khel', text: 'Khel ready — game development!' },
      { id: 'tarka', text: 'Tarka ready — coding aur bugs!' }
    ]);
  });
  document.getElementById('testHeaderBtn').addEventListener('click', () => {
    goTab('squad');
    playQueue([{ id: 'zinko', text: 'Hello Boss! Awaaz check one two three. Kya aapko meri alag aawaz saaf sunai di?' }]);
  });
  document.getElementById('stopVoiceBtn').addEventListener('click', stopSpeech);

  // ---------- RANGO IN-APP THUMBNAIL MAKER ----------
  function renderThumb() {
    const cv = document.getElementById('thumbCanvas');
    const isVert = document.getElementById('thFormat').value === '9x16';
    cv.width = isVert ? 1080 : 1280;
    cv.height = isVert ? 1920 : 720;
    const ctx = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    const theme = document.getElementById('thTheme').value;
    const g = ctx.createLinearGradient(0, 0, w, h);
    if (theme === 'amber') { g.addColorStop(0, '#121316'); g.addColorStop(1, '#2d210b'); }
    else if (theme === 'crimson') { g.addColorStop(0, '#0b0e18'); g.addColorStop(1, '#3b0a17'); }
    else { g.addColorStop(0, '#06112b'); g.addColorStop(1, '#102956'); }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Glow accent orb
    const rg = ctx.createRadialGradient(w * 0.78, h * 0.35, 30, w * 0.78, h * 0.35, w * 0.45);
    rg.addColorStop(0, theme === 'crimson' ? 'rgba(229,88,88,0.38)' : 'rgba(242,182,70,0.32)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);

    const badge = (document.getElementById('thBadge').value || 'AI CREATORX').toUpperCase();
    const l1 = (document.getElementById('thLine1').value || '').toUpperCase();
    const l2 = (document.getElementById('thLine2').value || '').toUpperCase();

    ctx.textAlign = 'center';
    const by = isVert ? h * 0.32 : h * 0.22;
    ctx.fillStyle = '#e11d48';
    const bw = Math.min(w * 0.75, badge.length * (isVert ? 24 : 20) + 70);
    const rx = (w - bw) / 2, ry = by - 28, rh = 56, rr = 28;
    ctx.beginPath();
    ctx.moveTo(rx + rr, ry);
    ctx.lineTo(rx + bw - rr, ry);
    ctx.arcTo(rx + bw, ry, rx + bw, ry + rh, rr);
    ctx.arcTo(rx + bw, ry + rh, rx, ry + rh, rr);
    ctx.arcTo(rx, ry + rh, rx, ry, rr);
    ctx.arcTo(rx, ry, rx + bw, ry, rr);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${isVert ? 30 : 26}px sans-serif`;
    ctx.fillText(badge, w / 2, by + 10);

    ctx.font = `900 ${isVert ? 124 : 118}px sans-serif`;
    ctx.lineWidth = 10; ctx.strokeStyle = '#050814';
    ctx.strokeText(l1, w / 2, isVert ? h * 0.46 : h * 0.47);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(l1, w / 2, isVert ? h * 0.46 : h * 0.47);

    ctx.font = `900 ${isVert ? 136 : 132}px sans-serif`;
    ctx.strokeText(l2, w / 2, isVert ? h * 0.56 : h * 0.67);
    ctx.fillStyle = '#ffd600';
    ctx.fillText(l2, w / 2, isVert ? h * 0.56 : h * 0.67);

    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = `bold ${isVert ? 32 : 26}px sans-serif`;
    ctx.fillText('AI CREATORX', w / 2, isVert ? h * 0.72 : h * 0.85);
  }
  ['thBadge', 'thLine1', 'thLine2', 'thFormat', 'thTheme'].forEach(id => {
    document.getElementById(id).addEventListener('input', renderThumb);
    document.getElementById(id).addEventListener('change', renderThumb);
  });
  document.getElementById('renderThumbBtn').addEventListener('click', renderThumb);
  document.getElementById('saveThumbBtn').addEventListener('click', () => {
    renderThumb();
    const url = document.getElementById('thumbCanvas').toDataURL('image/png');
    const name = 'aicreatorx-' + document.getElementById('thFormat').value + '-' + Date.now() + '.png';
    if (native && native.savePngToGallery) {
      native.savePngToGallery(url, name);
      addTask('rango', 'Saved thumbnail PNG: ' + name, 'Done');
    } else {
      const a = document.createElement('a'); a.href = url; a.download = name; a.click();
      toast('Thumbnail downloaded!');
    }
  });
  window.__onPngSaved = (ok, msg) => toast(ok ? 'Saved to Gallery!' : 'Save failed: ' + msg);

  // ---------- KATHA & SYNCO CAPTION GENERATOR ----------
  function generateCaptionPackage() {
    const topic = document.getElementById('capTopic').value.trim() || 'AI tips';
    const style = document.getElementById('capStyle').value;
    const cta = (document.getElementById('capCta').value.trim() || 'AI').toUpperCase();
    const hook = style === 'game'
      ? `Sirf mobile/AI se "${topic}" banana possible hai? Dekho exact step!`
      : style === 'tutorial'
        ? `"${topic}" ka sabse aasaan Hinglish guide — save kar lo!`
        : `Abhi tak yeh galti kar rahe ho? "${topic}" ka real game-changer setup dekho!`;
    const body = `${hook}\n\nIs video mein clear steps, practical tips aur zero fake claims.\nPoora guide chahiye? Niche "${cta}" comment karo aur follow karo AI CreatorX ko!\n\n#AICreatorX #AIAgents #HinglishTech #${style === 'game' ? 'GameDevIndia' : 'AITools'} #Shorts`;
    document.getElementById('genCapOut').value = body;
  }
  document.getElementById('genCapBtn').addEventListener('click', () => {
    generateCaptionPackage();
    addTask('synco', 'Generated caption for: ' + document.getElementById('capTopic').value.slice(0, 40));
    toast('Caption & script ready!');
  });
  document.getElementById('copyGenBtn').addEventListener('click', () => {
    const txt = document.getElementById('genCapOut').value;
    if (native && native.copyText) native.copyText('Caption', txt);
    else navigator.clipboard?.writeText(txt);
  });
  document.getElementById('pushToPublishBtn').addEventListener('click', () => {
    const txt = document.getElementById('genCapOut').value;
    if (!txt) { generateCaptionPackage(); }
    document.getElementById('postCaption').value = document.getElementById('genCapOut').value;
    goTab('publish');
    toast('Moved to Publish Hub!');
  });

  // ---------- KHEL PLAYABLE MINI-GAME (NEON SNAKE) ----------
  const gcv = document.getElementById('gameCanvas');
  const gctx = gcv.getContext('2d');
  const CELL = 16, COLS = gcv.width / CELL, ROWS = gcv.height / CELL;
  let snake = [{ x: 10, y: 7 }], dir = { x: 1, y: 0 }, food = { x: 14, y: 7 }, score = 0, loop = null;
  let best = Number(localStorage.getItem('cx_snake_best') || 0);
  document.getElementById('gameBest').textContent = best;

  function drawGame() {
    gctx.fillStyle = '#090d16'; gctx.fillRect(0, 0, gcv.width, gcv.height);
    gctx.fillStyle = '#f2b646';
    gctx.beginPath(); gctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, 6, 0, Math.PI * 2); gctx.fill();
    snake.forEach((s, i) => {
      gctx.fillStyle = i === 0 ? '#34c77b' : '#218b55';
      gctx.fillRect(s.x * CELL + 1, s.y * CELL + 1, CELL - 2, CELL - 2);
    });
  }
  function stepGame() {
    const head = { x: (snake[0].x + dir.x + COLS) % COLS, y: (snake[0].y + dir.y + ROWS) % ROWS };
    if (snake.some(s => s.x === head.x && s.y === head.y)) {
      clearInterval(loop); loop = null; toast('Game Over! Score: ' + score); return;
    }
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      score += 1;
      document.getElementById('gameScore').textContent = score;
      if (score > best) { best = score; localStorage.setItem('cx_snake_best', best); document.getElementById('gameBest').textContent = best; }
      food = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
    } else snake.pop();
    drawGame();
  }
  document.getElementById('gameStartBtn').addEventListener('click', () => {
    snake = [{ x: 10, y: 7 }]; dir = { x: 1, y: 0 }; score = 0;
    document.getElementById('gameScore').textContent = '0';
    if (loop) clearInterval(loop);
    loop = setInterval(stepGame, 130);
    drawGame();
  });
  document.querySelectorAll('.dpad-btn').forEach(b => b.addEventListener('click', () => {
    const d = b.dataset.dir;
    if (d === 'left' && dir.x !== 1) dir = { x: -1, y: 0 };
    if (d === 'right' && dir.x !== -1) dir = { x: 1, y: 0 };
    if (d === 'up' && dir.y !== 1) dir = { x: 0, y: -1 };
    if (d === 'down' && dir.y !== -1) dir = { x: 0, y: 1 };
  }));
  drawGame();

  // ---------- VAHAN PUBLISH HUB ----------
  document.getElementById('pickVideoBtn').addEventListener('click', () => {
    if (native && native.pickVideo) native.pickVideo();
    else toast('Video picker works inside APK.');
  });
  window.__onVideoPicked = (name) => {
    const el = document.getElementById('pickedVideoInfo');
    el.textContent = 'Ready: ' + name; el.classList.add('ready');
    addTask('vahan', 'Video loaded: ' + name, 'Draft Ready');
  };
  document.querySelectorAll('.plat-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const pkg = btn.dataset.pkg, label = btn.dataset.label;
      const cap = document.getElementById('postCaption').value.trim();
      const title = document.getElementById('postTitle').value.trim();
      const text = pkg === 'com.google.android.youtube' ? (title + '\n\n' + cap) : cap;
      addTask('vahan', `Shared to ${label}`, 'Done');
      if (native && native.shareToPlatform) native.shareToPlatform(pkg, label, text);
      else toast('APK mein install karke 1-tap share use karo.');
    });
  });
  document.querySelectorAll('[data-url]').forEach(btn => btn.addEventListener('click', () => {
    const u = btn.dataset.url;
    if (native && native.openUrl) native.openUrl(u);
    else window.open(u, '_blank');
  }));
  document.getElementById('webhookUrl').value = settings.webhookUrl || '';
  document.getElementById('sendWebhookBtn').addEventListener('click', () => {
    const url = document.getElementById('webhookUrl').value.trim();
    if (!url) { toast('Webhook URL daalo!'); return; }
    settings.webhookUrl = url; saveSettings();
    const payload = JSON.stringify({
      brand: 'AI CreatorX',
      title: document.getElementById('postTitle').value.trim(),
      caption: document.getElementById('postCaption').value.trim(),
      videoUrl: document.getElementById('publicVideoUrl').value.trim(),
      timestamp: new Date().toISOString()
    });
    document.getElementById('webhookStatus').textContent = 'Triggering webhook...';
    if (native && native.triggerWebhook) native.triggerWebhook(url, payload);
  });
  window.__onWebhookResult = (ok, msg) => {
    document.getElementById('webhookStatus').textContent = msg;
    if (ok) addTask('vahan', 'Zapier webhook triggered', 'Done');
  };

  // Settings
  document.getElementById('aiProvider').value = settings.aiProvider || 'local';
  document.getElementById('aiKey').value = settings.aiKey || '';
  document.getElementById('saveKeyBtn').addEventListener('click', () => {
    settings.aiProvider = document.getElementById('aiProvider').value;
    settings.aiKey = document.getElementById('aiKey').value.trim();
    saveSettings();
    toast('Saved locally on phone!');
  });

  // Init
  renderLedger();
  renderThumb();
})();
