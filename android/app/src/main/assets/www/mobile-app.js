(function () {
  const native = window.AndroidNative || null;
  const APP_VERSION = '5.1.0 (versionCode 9)';
  let activeTabName = 'hq';

  function redactSecrets(val) {
    return String(val == null ? '' : val)
      .replace(/https:\/\/hooks\.zapier\.com\/hooks\/catch\/[^\s"'`)]+/gi, 'https://hooks.zapier.com/hooks/catch/[REDACTED]')
      .replace(/AIza[0-9A-Za-z_\-]{20,}/g, '[REDACTED_KEY]')
      .replace(/sk-[0-9A-Za-z_\-]{16,}/g, '[REDACTED_KEY]')
      .replace(/gsk_[0-9A-Za-z_\-]{16,}/g, '[REDACTED_KEY]')
      .replace(/EAA[0-9A-Za-z]{20,}/g, '[REDACTED_META_TOKEN]')
      .replace(/ya29\.[0-9A-Za-z_\-]{20,}/g, '[REDACTED_OAUTH_TOKEN]')
      .replace(/(ghp_|github_pat_)[0-9A-Za-z_]{16,}/g, '[REDACTED_GH_TOKEN]');
  }

  let diagLogs = [];
  try {
    const savedLogs = JSON.parse(localStorage.getItem('cx_diag_logs') || '[]');
    if (Array.isArray(savedLogs)) diagLogs = savedLogs.slice(-50);
  } catch {}

  function logDiag(level, msg) {
    const ts = new Date().toISOString().slice(11, 19);
    const clean = redactSecrets(msg).slice(0, 260);
    diagLogs.push(`[${ts}] [${level}] ${clean}`);
    if (diagLogs.length > 50) diagLogs = diagLogs.slice(-50);
    try { localStorage.setItem('cx_diag_logs', JSON.stringify(diagLogs)); } catch {}
  }

  window.__onNativeDiagLog = (level, msg) => logDiag('NATIVE-' + level, msg);
  window.addEventListener('error', (e) => {
    logDiag('ERROR', `${e.message || 'JS Error'} @ ${String(e.filename || '').split('/').pop()}:${e.lineno || 0}:${e.colno || 0}`);
  });
  window.addEventListener('unhandledrejection', (e) => {
    logDiag('PROMISE-ERR', String((e.reason && e.reason.message) || e.reason || 'Unhandled rejection'));
  });
  logDiag('BOOT', `App started v${APP_VERSION} · nativeBridge=${!!native}`);

  // Head + 15 Specialist Agents
  const AGENTS = [
    { id: 'head', name: 'Strict Head', role: 'Boss Commander & Hisab', av: '', mono: 'HQ', pitch: 0.92, rate: 1.0, kws: ['head', 'hisab', 'हिसाब', 'report', 'रिपोर्ट', 'status', 'स्टेटस', 'team', 'टीम'] },
    { id: 'raksha', name: 'Raksha', role: 'APK & Phone Guard', av: '', mono: 'RK', pitch: 0.88, rate: 0.98, kws: ['raksha', 'रक्षा', 'apk', 'एपीके', 'download', 'डाउनलोड', 'band', 'बंद', 'cancel', 'install', 'इंस्टॉल', 'uninstall', 'safe', 'सेफ', 'virus', 'permission', 'compatible', 'phone', 'फोन', 'sahi', 'सही'] },
    { id: 'zinko', name: 'Zinko', role: 'All-Channel DMs', av: './assets/avatars/zinko.jpg', pitch: 1.2, rate: 1.07, kws: ['zinko', 'जिंको', 'dm', 'डीएम', 'comment', 'कमेंट', 'instagram', 'इंस्टाग्राम', 'इंस्टा', 'insta', 'message', 'मैसेज'] },
    { id: 'katha', name: 'Katha', role: 'Script Writer', av: './assets/avatars/katha.jpg', pitch: 1.15, rate: 1.04, kws: ['katha', 'कथा', 'script', 'स्क्रिप्ट', 'hook', 'हुक', 'story', 'कहानी'] },
    { id: 'rango', name: 'Rango', role: 'Thumbnail Maker', av: './assets/avatars/rango.jpg', pitch: 1.1, rate: 1.03, kws: ['rango', 'रंगो', 'thumbnail', 'थंबनेल', 'थम्बनेल', 'cover', 'कवर', 'poster', 'design'] },
    { id: 'synco', name: 'Synco', role: 'Captions & Edits', av: './assets/avatars/synco.jpg', pitch: 1.01, rate: 1.04, kws: ['synco', 'सिंको', 'caption', 'कैप्शन', 'edit', 'एडिट', 'hashtag', 'video', 'वीडियो', 'reel', 'रील'] },
    { id: 'vahan', name: 'Vahan', role: 'Upload & Publish', av: '', mono: 'VH', pitch: 0.96, rate: 1.02, kws: ['vahan', 'वाहन', 'upload', 'अपलोड', 'publish', 'पब्लिश', 'post', 'पोस्ट', 'share', 'शेयर', 'bhej', 'भेज', 'sharechat', 'शेयरचैट', 'snapchat', 'स्नैपचैट', 'moj', 'josh', 'telegram', 'whatsapp', 'link', 'लिंक', 'connect', 'जोड़ो', 'jodo', 'apps', 'queue'] },
    { id: 'khel', name: 'Khel', role: 'Game Developer', av: '', mono: 'KH', pitch: 1.07, rate: 1.06, kws: ['khel', 'खेल', 'game', 'गेम', 'unity', 'godot', 'canvas', 'play'] },
    { id: 'tarka', name: 'Tarka', role: 'Coding Lead', av: './assets/avatars/tarka.jpg', pitch: 0.9, rate: 1.01, kws: ['tarka', 'तर्क', 'code', 'कोड', 'coding', 'कोडिंग', 'bug', 'बग', 'website'] },
    { id: 'aaroh', name: 'Aaroh', role: 'YouTube SEO', av: './assets/avatars/aaroh.jpg', pitch: 0.97, rate: 0.99, kws: ['aaroh', 'आरोह', 'youtube', 'यूट्यूब', 'yt', 'shorts', 'kids', 'title', 'seo'] },
    { id: 'numo', name: 'Numo', role: 'Analytics', av: './assets/avatars/numo.jpg', pitch: 0.86, rate: 0.96, kws: ['numo', 'न्यूमो', 'facebook', 'फेसबुक', 'fb', 'analytics', 'views', 'व्यूज', 'stats'] },
    { id: 'khojo', name: 'Khojo', role: 'Research', av: './assets/avatars/khojo.jpg', pitch: 1.02, rate: 1.0, kws: ['khojo', 'खोजो', 'research', 'रिसर्च', 'compare', 'search', 'linkedin', 'reddit', 'discord', 'tiktok', 'bluesky'] },
    { id: 'niti', name: 'Niti', role: 'Brand Deals', av: './assets/avatars/niti.jpg', pitch: 1.08, rate: 0.97, kws: ['niti', 'नीति', 'deal', 'डील', 'brand', 'ब्रांड', 'collab', 'price', 'rate'] },
    { id: 'sutra', name: 'Sutra', role: 'Day Planner', av: './assets/avatars/sutra.jpg', pitch: 1.13, rate: 0.98, kws: ['sutra', 'सूत्र', 'plan', 'प्लान', 'schedule', 'टाइम', 'aaj', 'आज'] },
    { id: 'sikka', name: 'Sikka', role: 'INR Expenses', av: './assets/avatars/sikka.jpg', pitch: 1.09, rate: 1.0, kws: ['sikka', 'सिक्का', 'expense', 'खर्चा', 'budget', 'बजट', 'paisa', 'पैसा'] },
    { id: 'bodhi', name: 'Bodhi', role: 'Study Coach', av: './assets/avatars/bodhi.jpg', pitch: 0.94, rate: 0.95, kws: ['bodhi', 'बोधी', 'study', 'पढ़ाई', 'quiz', 'notes', 'exam'] }
  ];

  // 38 Pre-loaded World + Indian Social Platforms (ZERO Zapier URLs — Phone-Direct First!)
  const DEFAULT_SOCIALS = [
    // India & Short Video
    { id: 'instagram', name: 'Instagram', badge: 'IG', cat: 'india', pkg: 'com.instagram.android', handle: '@aicreaterxofficial', url: 'https://www.instagram.com/aicreaterxofficial/', apiLive: false, linked: true, oauthUrl: '' },
    { id: 'youtube_main', name: 'YouTube (AICreatorX)', badge: 'YT', cat: 'india', pkg: 'com.google.android.youtube', handle: '@aicreatorx.official', url: 'https://studio.youtube.com/', apiLive: false, linked: true, oauthUrl: '' },
    { id: 'youtube_kids', name: 'YouTube (Kids World)', badge: 'KW', cat: 'india', pkg: 'com.google.android.youtube', handle: 'Kids World (Separate)', url: 'https://studio.youtube.com/', apiLive: false, linked: false, separate: true, oauthUrl: '' },
    { id: 'facebook', name: 'Facebook Page', badge: 'FB', cat: 'india', pkg: 'com.facebook.katana', handle: 'AI CreatorX', url: 'https://www.facebook.com/', apiLive: false, linked: false, oauthUrl: '' },
    { id: 'sharechat', name: 'ShareChat', badge: 'SC', cat: 'india', pkg: 'in.mohalla.sharechat', handle: '', url: 'https://sharechat.com/', apiLive: false, linked: false },
    { id: 'moj', name: 'Moj', badge: 'MJ', cat: 'india', pkg: 'in.mohalla.video', handle: '', url: 'https://mojapp.in/', apiLive: false, linked: false },
    { id: 'josh', name: 'Josh', badge: 'JS', cat: 'india', pkg: 'com.eterno.shortvideos', handle: '', url: 'https://myjosh.in/', apiLive: false, linked: false },
    { id: 'chingari', name: 'Chingari', badge: 'CH', cat: 'india', pkg: 'io.chingari.app', handle: '', url: 'https://chingari.io/', apiLive: false, linked: false },
    { id: 'hipi', name: 'Hipi', badge: 'HP', cat: 'india', pkg: 'com.zee5.hipi', handle: '', url: 'https://www.hipi.co.in/', apiLive: false, linked: false },
    { id: 'snapchat', name: 'Snapchat', badge: 'SN', cat: 'india', pkg: 'com.snapchat.android', handle: '', url: 'https://www.snapchat.com/', apiLive: false, linked: false },
    // Global Social & Video
    { id: 'pinterest', name: 'Pinterest', badge: 'PN', cat: 'global', pkg: 'com.pinterest', handle: '', url: 'https://www.pinterest.com/pin-creation-tool/', apiLive: false, linked: false, oauthUrl: '' },
    { id: 'x', name: 'X (Twitter)', badge: 'X', cat: 'global', pkg: 'com.twitter.android', handle: '', url: 'https://x.com/compose/post', apiLive: false, linked: false },
    { id: 'threads', name: 'Threads', badge: 'TH', cat: 'global', pkg: 'com.instagram.barcelona', handle: '', url: 'https://www.threads.net/', apiLive: false, linked: false },
    { id: 'linkedin', name: 'LinkedIn', badge: 'IN', cat: 'global', pkg: 'com.linkedin.android', handle: '', url: 'https://www.linkedin.com/feed/', apiLive: false, linked: false },
    { id: 'tiktok', name: 'TikTok', badge: 'TT', cat: 'global', pkg: 'com.zhiliaoapp.musically', handle: '', url: 'https://www.tiktok.com/upload', apiLive: false, linked: false },
    { id: 'reddit', name: 'Reddit', badge: 'RD', cat: 'global', pkg: 'com.reddit.frontpage', handle: '', url: 'https://www.reddit.com/submit', apiLive: false, linked: false },
    { id: 'discord', name: 'Discord', badge: 'DC', cat: 'global', pkg: 'com.discord', handle: '', url: 'https://discord.com/app', apiLive: false, linked: false },
    { id: 'bluesky', name: 'Bluesky', badge: 'BS', cat: 'global', pkg: 'xyz.blueskyweb.app', handle: '', url: 'https://bsky.app/', apiLive: false, linked: false },
    { id: 'mastodon', name: 'Mastodon', badge: 'MD', cat: 'global', pkg: 'org.joinmastodon.android', handle: '', url: 'https://mastodon.social/', apiLive: false, linked: false },
    { id: 'tumblr', name: 'Tumblr', badge: 'TB', cat: 'global', pkg: 'com.tumblr', handle: '', url: 'https://www.tumblr.com/new', apiLive: false, linked: false },
    { id: 'twitch', name: 'Twitch', badge: 'TW', cat: 'global', pkg: 'tv.twitch.android.app', handle: '', url: 'https://dashboard.twitch.tv/', apiLive: false, linked: false },
    { id: 'kick', name: 'Kick', badge: 'KK', cat: 'global', pkg: '', handle: '', url: 'https://kick.com/', apiLive: false, linked: false },
    { id: 'rumble', name: 'Rumble', badge: 'RM', cat: 'global', pkg: 'com.rumble.battles', handle: '', url: 'https://rumble.com/upload.php', apiLive: false, linked: false },
    { id: 'dailymotion', name: 'Dailymotion', badge: 'DM', cat: 'global', pkg: 'com.dailymotion.dailymotion', handle: '', url: 'https://www.dailymotion.com/studio', apiLive: false, linked: false },
    { id: 'vimeo', name: 'Vimeo', badge: 'VM', cat: 'global', pkg: 'com.vimeo.android.videoapp', handle: '', url: 'https://vimeo.com/upload', apiLive: false, linked: false },
    { id: 'kwai', name: 'Kwai', badge: 'KW', cat: 'global', pkg: 'com.kwai.video', handle: '', url: 'https://www.kwai.com/', apiLive: false, linked: false },
    { id: 'likee', name: 'Likee', badge: 'LK', cat: 'global', pkg: 'video.like', handle: '', url: 'https://likee.video/', apiLive: false, linked: false },
    { id: 'vk', name: 'VK', badge: 'VK', cat: 'global', pkg: 'com.vkontakte.android', handle: '', url: 'https://vk.com/', apiLive: false, linked: false },
    { id: 'bilibili', name: 'Bilibili', badge: 'BL', cat: 'global', pkg: '', handle: '', url: 'https://www.bilibili.com/', apiLive: false, linked: false },
    // Messaging & Writing
    { id: 'whatsapp', name: 'WhatsApp', badge: 'WA', cat: 'messaging', pkg: 'com.whatsapp', handle: '', url: 'https://web.whatsapp.com/', apiLive: false, linked: false },
    { id: 'whatsapp_biz', name: 'WhatsApp Business', badge: 'WB', cat: 'messaging', pkg: 'com.whatsapp.w4b', handle: '', url: 'https://business.whatsapp.com/', apiLive: false, linked: false },
    { id: 'telegram', name: 'Telegram', badge: 'TG', cat: 'messaging', pkg: 'org.telegram.messenger', handle: '', url: 'https://web.telegram.org/', apiLive: false, linked: false },
    { id: 'signal', name: 'Signal', badge: 'SG', cat: 'messaging', pkg: 'org.thoughtcrime.securesms', handle: '', url: 'https://signal.org/', apiLive: false, linked: false },
    { id: 'viber', name: 'Viber', badge: 'VB', cat: 'messaging', pkg: 'com.viber.voip', handle: '', url: 'https://www.viber.com/', apiLive: false, linked: false },
    { id: 'line', name: 'LINE', badge: 'LN', cat: 'messaging', pkg: 'jp.naver.line.android', handle: '', url: 'https://line.me/', apiLive: false, linked: false },
    { id: 'medium', name: 'Medium', badge: 'ME', cat: 'messaging', pkg: 'com.medium.reader', handle: '', url: 'https://medium.com/new-story', apiLive: false, linked: false },
    { id: 'substack', name: 'Substack', badge: 'SS', cat: 'messaging', pkg: '', handle: '', url: 'https://substack.com/', apiLive: false, linked: false },
    { id: 'quora', name: 'Quora', badge: 'QR', cat: 'messaging', pkg: 'com.quora.android', handle: '', url: 'https://www.quora.com/', apiLive: false, linked: false }
  ];

  const DEFAULT_LEDGER = [
    { id: 't1', agent: 'zinko', title: 'Instagram Reel live (@aicreaterxofficial) — DM link confirmation pending', status: 'Draft Ready', time: 'Today' },
    { id: 't2', agent: 'vahan', title: 'YouTube Short V2 voiced published (ByJZqqeOusQ)', status: 'Done', time: 'Today' },
    { id: 't3', agent: 'rango', title: 'V2 9:16 + 16:9 viral thumbnails built & saved', status: 'Done', time: 'Today' },
    { id: 't4', agent: 'vahan', title: 'Links tab mein ShareChat, Snapchat & phone apps scan karo', status: 'Draft Ready', time: 'Next' }
  ];

  function loadJson(k, fallback) {
    try {
      const raw = localStorage.getItem(k);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed || fallback;
    } catch { return fallback; }
  }

  let targetAgent = 'all';
  let speakQueue = [];
  let speaking = false;
  let installedVoices = [];
  let scannedApps = [];
  let activeFilter = 'all';
  let settings = loadJson('cx_v2_settings', {});
  let ledger = loadJson('cx_v3_ledger', loadJson('cx_v2_ledger', DEFAULT_LEDGER));
  let socials = mergeDefaultSocials(loadJson('cx_v3_socials', []));
  let selectedTargets = new Set(loadJson('cx_v3_queue_sel', ['instagram', 'youtube_main', 'sharechat', 'snapchat']));
  let activeQueue = [];
  let queueIdx = 0;

  function mergeDefaultSocials(saved) {
    const out = [];
    const seen = new Set();
    const savedMap = new Map((Array.isArray(saved) ? saved : []).map(s => [s.id, s]));
    DEFAULT_SOCIALS.forEach(def => {
      const prev = savedMap.get(def.id);
      if (prev) {
        const rawOauth = String(def.oauthUrl || prev.oauthUrl || '');
        const cleanOauth = /zapier\.com/i.test(rawOauth) ? '' : rawOauth;
        out.push({
          ...def,
          ...prev,
          handle: (def.id === 'instagram' && prev.handle === '@aicreatorxofficial') ? '@aicreaterxofficial' : (prev.handle || def.handle),
          url: (def.id === 'instagram' && /aicreatorxofficial/i.test(prev.url || '')) ? def.url : (prev.url || def.url),
          oauthUrl: cleanOauth,
          apiLive: def.apiLive || !!prev.apiLive
        });
      } else {
        out.push({ ...def, installed: false, videoActivity: '', textActivity: '', hookUrl: '' });
      }
      seen.add(def.id);
    });
    (Array.isArray(saved) ? saved : []).forEach(s => {
      if (s && s.id && !seen.has(s.id)) out.push(s);
    });
    return out;
  }

  function saveSettings() { localStorage.setItem('cx_v2_settings', JSON.stringify(settings)); }
  function saveLedger() { localStorage.setItem('cx_v3_ledger', JSON.stringify(ledger)); renderLedger(); }
  function saveSocials() {
    localStorage.setItem('cx_v3_socials', JSON.stringify(socials));
    renderSocialHub();
    renderQueueTargets();
    renderLedger();
  }
  function saveQueueSel() {
    localStorage.setItem('cx_v3_queue_sel', JSON.stringify(Array.from(selectedTargets)));
  }

  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(window._cxToast);
    window._cxToast = setTimeout(() => t.classList.add('hidden'), 2600);
  }

  function makeBadge(name) {
    const words = String(name || 'AP').trim().split(/\s+/);
    if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
    return words[0].slice(0, 2).toUpperCase();
  }

  // ---------- NAVIGATION ----------
  function goTab(name) {
    activeTabName = name;
    logDiag('TAB', name);
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.id === 'tab-' + name));
    if (name === 'create') renderThumb();
    if (name === 'links') renderSocialHub();
    if (name === 'publish') renderQueueTargets();
    if (name === 'guard') { refreshDeviceInfo(); renderGuardApps(); if (typeof renderDiagReport === 'function') renderDiagReport(); }
  }
  document.querySelectorAll('.nav-btn').forEach(btn => btn.addEventListener('click', () => goTab(btn.dataset.tab)));
  document.getElementById('jumpLinksBtn').addEventListener('click', () => goTab('links'));
  document.getElementById('openGuardBtn').addEventListener('click', () => goTab('guard'));
  document.getElementById('jumpGuardBtn').addEventListener('click', () => goTab('guard'));

  // ---------- HEAD ACCOUNTABILITY LEDGER ----------
  function addTask(agentId, title, status = 'Draft Ready') {
    logDiag('TASK', `${agentId}: ${title} (${status})`);
    ledger.unshift({
      id: 't_' + Date.now() + '_' + Math.floor(Math.random() * 999),
      agent: agentId,
      title,
      status,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
    if (ledger.length > 50) ledger = ledger.slice(0, 50);
    saveLedger();
  }

  function renderLedger() {
    const done = ledger.filter(x => x.status === 'Done').length;
    const linkedCount = socials.filter(s => s.linked).length;
    document.getElementById('kpiTotal').textContent = ledger.length;
    document.getElementById('kpiDone').textContent = done;
    document.getElementById('kpiLinked').textContent = linkedCount;
    document.getElementById('kpiAgents').textContent = AGENTS.length - 1;

    const list = document.getElementById('ledgerList');
    if (!ledger.length) {
      list.textContent = 'Abhi koi task nahi — upar se assign karo!';
      return;
    }
    list.innerHTML = '';
    ledger.forEach(item => {
      const a = AGENTS.find(x => x.id === item.agent) || AGENTS[0];
      const div = document.createElement('div');
      div.className = 'ledger-item';

      const top = document.createElement('div');
      top.className = 'ledger-top';
      const strong = document.createElement('strong');
      strong.textContent = `${a.name} (${a.role})`;
      const pill = document.createElement('span');
      pill.className = 'status-pill' + (item.status === 'Done' ? ' done' : '');
      pill.textContent = item.status;
      top.appendChild(strong); top.appendChild(pill);

      const desc = document.createElement('div');
      desc.className = 'ledger-desc';
      desc.textContent = item.title;

      const foot = document.createElement('div');
      foot.className = 'ledger-foot';
      const timeSpan = document.createElement('span');
      timeSpan.textContent = item.time;
      const btns = document.createElement('div');
      btns.className = 'ledger-btns';

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button'; toggleBtn.className = 'mini-btn';
      toggleBtn.textContent = item.status === 'Done' ? 'Reopen' : 'Mark Done';
      toggleBtn.addEventListener('click', () => {
        item.status = item.status === 'Done' ? 'Draft Ready' : 'Done';
        saveLedger();
      });
      const delBtn = document.createElement('button');
      delBtn.type = 'button'; delBtn.className = 'mini-btn'; delBtn.textContent = 'Del';
      delBtn.addEventListener('click', () => {
        ledger = ledger.filter(x => x.id !== item.id);
        saveLedger();
      });
      btns.appendChild(toggleBtn); btns.appendChild(delBtn);
      foot.appendChild(timeSpan); foot.appendChild(btns);

      div.appendChild(top); div.appendChild(desc); div.appendChild(foot);
      list.appendChild(div);
    });
  }

  function buildHisabSpeech() {
    const done = ledger.filter(x => x.status === 'Done').length;
    const draft = ledger.length - done;
    const linked = socials.filter(s => s.linked).length;
    const installed = socials.filter(s => s.installed).length;
    return `Boss, Strict Head report! Total ${ledger.length} tasks hain — ${done} complete aur ${draft} draft par pending. Abhi ${linked} social apps linked hain aur phone par ${installed} apps detected hain. Links tab se koi bhi naya app jodo aur Post tab se 1-video queue chalao!`;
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
    goTab('squad'); playQueue([{ id: 'head', text: buildHisabSpeech() }]);
  });
  document.getElementById('quickHisabBtn').addEventListener('click', () => {
    goTab('hq'); playQueue([{ id: 'head', text: buildHisabSpeech() }]);
  });
  document.getElementById('exportLedgerBtn').addEventListener('click', () => {
    const summary = 'AI CreatorX Head Ledger:\n' + ledger.map(x => `[${x.status}] ${x.agent.toUpperCase()}: ${x.title}`).join('\n');
    copyAny('Head Hisab', summary);
  });

  function copyAny(label, text) {
    if (native && native.copyText) native.copyText(label, text);
    else navigator.clipboard?.writeText(text).catch(() => {});
    toast('Copied: ' + label);
  }

  // ---------- UNIVERSAL SOCIAL HUB ("DUNIYA KE SARE APPS") ----------
  function scanPhoneApps(silent) {
    if (!native || !native.getInstalledShareApps) {
      document.getElementById('scanStatusLine').textContent = 'Browser preview mode — install APK on Android to auto-scan every installed app.';
      if (!silent) toast('Auto-scan works inside the Android APK.');
      return;
    }
    try {
      const raw = native.getInstalledShareApps();
      const list = JSON.parse(raw || '[]');
      scannedApps = Array.isArray(list) ? list : [];

      const byPkg = new Map(scannedApps.map(a => [a.pkg, a]));
      // Update existing directory entries
      socials.forEach(s => {
        if (s.pkg && byPkg.has(s.pkg)) {
          const hit = byPkg.get(s.pkg);
          s.installed = true;
          s.videoActivity = hit.videoActivity || '';
          s.textActivity = hit.textActivity || '';
        } else if (s.pkg && native.isAppInstalled) {
          s.installed = !!native.isAppInstalled(s.pkg);
        }
      });

      // Auto-import any OTHER installed video/social app on phone that isn't in directory yet
      const knownPkgs = new Set(socials.filter(s => s.pkg).map(s => s.pkg));
      let added = 0;
      const skipNoise = ['com.android.bluetooth', 'com.google.android.gms', 'com.android.mms', 'com.google.android.apps.docs', 'com.google.android.gm', 'com.android.nfc', 'com.google.android.apps.nbu.files'];
      scannedApps.forEach(app => {
        if (!app.pkg || knownPkgs.has(app.pkg)) return;
        if (!app.video) return; // keep list relevant to video/social sharing; text-only still available in picker dropdown!
        if (skipNoise.some(n => app.pkg.startsWith(n))) return;
        socials.push({
          id: 'pkg_' + app.pkg.replace(/[^a-zA-Z0-9]/g, '_'),
          name: app.label || app.pkg,
          badge: makeBadge(app.label || app.pkg),
          cat: 'custom',
          pkg: app.pkg,
          handle: '',
          url: '',
          hookUrl: '',
          apiLive: false,
          linked: false,
          installed: true,
          videoActivity: app.videoActivity || '',
          textActivity: app.textActivity || '',
          isScanned: true
        });
        knownPkgs.add(app.pkg);
        added++;
      });

      // Populate picker dropdown inside "+ Add Any App"
      const picker = document.getElementById('scannedPicker');
      picker.innerHTML = '';
      const defOpt = document.createElement('option');
      defOpt.value = ''; defOpt.textContent = `-- Pick from ${scannedApps.length} installed share apps --`;
      picker.appendChild(defOpt);
      scannedApps.forEach(app => {
        const opt = document.createElement('option');
        opt.value = app.pkg;
        opt.textContent = `${app.label} (${app.video ? 'video' : 'text'})`;
        opt.dataset.label = app.label;
        picker.appendChild(opt);
      });

      const installedNow = socials.filter(s => s.installed).length;
      document.getElementById('scanStatusLine').textContent = `Scanned ${scannedApps.length} phone share apps · ${installedNow} matched/ready · +${added} new video apps added!`;
      saveSocials();
      if (!silent) toast(`Scan done! ${installedNow} apps ready on phone.`);
    } catch (e) {
      document.getElementById('scanStatusLine').textContent = 'Scan error: ' + e.message;
    }
  }

  document.getElementById('scanAppsBtn').addEventListener('click', () => scanPhoneApps(false));
  document.getElementById('scannedPicker').addEventListener('change', (e) => {
    const pkg = e.target.value;
    if (!pkg) return;
    const opt = e.target.options[e.target.selectedIndex];
    document.getElementById('socPkgIn').value = pkg;
    if (!document.getElementById('socNameIn').value.trim()) {
      document.getElementById('socNameIn').value = opt.dataset.label || pkg;
    }
  });

  function openSocialEditor(item) {
    const card = document.getElementById('addSocialCard');
    card.classList.remove('hidden');
    if (item) {
      document.getElementById('addSocialHeading').textContent = 'Edit / Link: ' + item.name;
      document.getElementById('editSocialId').value = item.id;
      document.getElementById('socNameIn').value = item.name || '';
      document.getElementById('socCatIn').value = item.cat || 'custom';
      document.getElementById('socHandleIn').value = item.handle || '';
      document.getElementById('socPkgIn').value = item.pkg || '';
      document.getElementById('socUrlIn').value = item.url || '';
      document.getElementById('socHookIn').value = item.hookUrl || '';
      document.getElementById('socSeparateIn').checked = !!item.separate;
    } else {
      document.getElementById('addSocialHeading').textContent = 'Add / Link Any Social Platform in the World';
      document.getElementById('editSocialId').value = '';
      document.getElementById('socNameIn').value = '';
      document.getElementById('socCatIn').value = 'custom';
      document.getElementById('socHandleIn').value = '';
      document.getElementById('socPkgIn').value = '';
      document.getElementById('socUrlIn').value = '';
      document.getElementById('socHookIn').value = '';
      document.getElementById('socSeparateIn').checked = false;
    }
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  document.getElementById('toggleAddSocialBtn').addEventListener('click', () => {
    const card = document.getElementById('addSocialCard');
    if (!card.classList.contains('hidden') && !document.getElementById('editSocialId').value) {
      card.classList.add('hidden');
    } else {
      openSocialEditor(null);
    }
  });
  document.getElementById('cancelSocialBtn').addEventListener('click', () => {
    document.getElementById('addSocialCard').classList.add('hidden');
  });

  document.getElementById('saveSocialBtn').addEventListener('click', () => {
    const editId = document.getElementById('editSocialId').value.trim();
    const name = document.getElementById('socNameIn').value.trim();
    if (!name) { toast('Platform ka naam daalo!'); return; }
    const cat = document.getElementById('socCatIn').value;
    const handle = document.getElementById('socHandleIn').value.trim();
    const pkg = document.getElementById('socPkgIn').value.trim();
    const url = document.getElementById('socUrlIn').value.trim();
    const hookUrl = document.getElementById('socHookIn').value.trim();
    const separate = document.getElementById('socSeparateIn').checked;
    const installed = (native && native.isAppInstalled && pkg) ? !!native.isAppInstalled(pkg) : false;

    if (editId) {
      const idx = socials.findIndex(s => s.id === editId);
      if (idx >= 0) {
        socials[idx] = { ...socials[idx], name, badge: makeBadge(name), cat, handle, pkg, url, hookUrl, separate, linked: true, installed: socials[idx].installed || installed };
        selectedTargets.add(editId);
      }
    } else {
      const newId = 'custom_' + Date.now();
      socials.unshift({
        id: newId, name, badge: makeBadge(name), cat, handle, pkg, url, hookUrl, separate,
        apiLive: false, linked: true, installed, videoActivity: '', textActivity: ''
      });
      selectedTargets.add(newId);
    }
    saveQueueSel();
    saveSocials();
    document.getElementById('addSocialCard').classList.add('hidden');
    addTask('vahan', `Linked platform: ${name}${handle ? ' (' + handle + ')' : ''}`, 'Done');
    toast(`${name} linked & ready!`);
  });

  document.getElementById('exportLinksBtn').addEventListener('click', () => {
    const linked = socials.filter(s => s.linked || s.installed);
    const lines = linked.map(s => `[${s.linked ? 'LINKED' : 'ON PHONE'}] ${s.name}${s.handle ? ' ' + s.handle : ''}${s.pkg ? ' (' + s.pkg + ')' : ''}${s.url ? ' -> ' + s.url : ''}`);
    copyAny('Social Links', 'AI CreatorX Connected Socials:\n' + lines.join('\n'));
  });

  document.querySelectorAll('#socFilters .filter-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      activeFilter = pill.dataset.filter;
      document.querySelectorAll('#socFilters .filter-pill').forEach(p => p.classList.toggle('active', p === pill));
      renderSocialHub();
    });
  });
  document.getElementById('socSearch').addEventListener('input', renderSocialHub);

  function renderSocialHub() {
    const linkedCount = socials.filter(s => s.linked).length;
    const instCount = socials.filter(s => s.installed).length;
    const apiCount = socials.filter(s => s.apiLive).length;
    document.getElementById('socLinkedCount').textContent = linkedCount;
    document.getElementById('socInstalledCount').textContent = instCount;
    document.getElementById('socTotalCount').textContent = socials.length;
    document.getElementById('socApiCount').textContent = apiCount;

    const q = (document.getElementById('socSearch').value || '').trim().toLowerCase();
    const filtered = socials.filter(s => {
      if (activeFilter === 'linked' && !s.linked) return false;
      if (activeFilter === 'installed' && !s.installed) return false;
      if (['india', 'global', 'messaging', 'custom'].includes(activeFilter) && s.cat !== activeFilter) return false;
      if (q && !(`${s.name} ${s.handle || ''} ${s.pkg || ''} ${s.cat || ''}`.toLowerCase().includes(q))) return false;
      return true;
    }).sort((a, b) => {
      const sa = (a.apiLive ? 4 : 0) + (a.linked ? 2 : 0) + (a.installed ? 1 : 0);
      const sb = (b.apiLive ? 4 : 0) + (b.linked ? 2 : 0) + (b.installed ? 1 : 0);
      return sb - sa;
    });

    const list = document.getElementById('socialList');
    list.innerHTML = '';
    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'card-desc';
      empty.textContent = 'Koi match nahi mila — upar "+ Add Any App" dabao aur kisi bhi app/website ko jodo!';
      list.appendChild(empty);
      return;
    }

    filtered.forEach(s => {
      const card = document.createElement('div');
      card.className = 'social-item' + (s.linked ? ' linked' : '') + (s.separate ? ' separate' : '');

      const top = document.createElement('div');
      top.className = 'social-top';

      const idWrap = document.createElement('div');
      idWrap.className = 'social-id';
      const badge = document.createElement('div');
      badge.className = 'soc-badge';
      badge.textContent = s.badge || makeBadge(s.name);
      const txt = document.createElement('div');
      const nm = document.createElement('span');
      nm.className = 'social-name';
      nm.textContent = s.name;
      const meta = document.createElement('span');
      meta.className = 'social-meta';
      meta.textContent = [s.handle || 'Tap Edit to add @handle', s.pkg || (s.url ? 'Web platform' : '')].filter(Boolean).join(' · ');
      txt.appendChild(nm); txt.appendChild(meta);
      idWrap.appendChild(badge); idWrap.appendChild(txt);

      const pills = document.createElement('div');
      pills.className = 'social-pills';
      if (s.separate) {
        const p = document.createElement('span'); p.className = 'status-pill danger'; p.textContent = 'Separate'; pills.appendChild(p);
      }
      if (s.apiLive) {
        const p = document.createElement('span'); p.className = 'status-pill done'; p.textContent = 'API Live'; pills.appendChild(p);
      } else if (s.linked) {
        const p = document.createElement('span'); p.className = 'status-pill done'; p.textContent = 'Linked'; pills.appendChild(p);
      }
      if (s.installed) {
        const p = document.createElement('span'); p.className = 'status-pill installed'; p.textContent = 'On Phone'; pills.appendChild(p);
      }
      top.appendChild(idWrap); top.appendChild(pills);

      const actions = document.createElement('div');
      actions.className = 'social-actions';

      const linkBtn = document.createElement('button');
      linkBtn.type = 'button'; linkBtn.className = 'mini-btn ' + (s.linked ? 'live' : 'accent');
      linkBtn.textContent = s.linked ? 'Linked ✓' : 'Link';
      linkBtn.addEventListener('click', () => {
        s.linked = !s.linked;
        if (s.linked) selectedTargets.add(s.id);
        saveQueueSel();
        saveSocials();
        toast(s.linked ? `${s.name} linked!` : `${s.name} unlinked.`);
      });
      actions.appendChild(linkBtn);

      const postBtn = document.createElement('button');
      postBtn.type = 'button'; postBtn.className = 'mini-btn accent';
      postBtn.textContent = 'Share 1-Tap';
      postBtn.addEventListener('click', () => dispatchToPlatform(s));
      actions.appendChild(postBtn);

      const openBtn = document.createElement('button');
      openBtn.type = 'button'; openBtn.className = 'mini-btn';
      openBtn.textContent = 'Open';
      openBtn.addEventListener('click', () => {
        if (native && native.openApp) native.openApp(s.pkg || '', s.url || '');
        else if (s.url) window.open(s.url, '_blank');
        else toast('URL set nahi hai — Edit mein add karo.');
      });
      actions.appendChild(openBtn);

      if (s.oauthUrl) {
        const oaBtn = document.createElement('button');
        oaBtn.type = 'button'; oaBtn.className = 'mini-btn accent';
        oaBtn.textContent = 'OAuth';
        oaBtn.addEventListener('click', () => openExternal(s.oauthUrl));
        actions.appendChild(oaBtn);
      }

      if (s.hookUrl) {
        const whBtn = document.createElement('button');
        whBtn.type = 'button'; whBtn.className = 'mini-btn live';
        whBtn.textContent = 'Webhook';
        whBtn.addEventListener('click', () => firePlatformWebhook(s));
        actions.appendChild(whBtn);
      }

      const editBtn = document.createElement('button');
      editBtn.type = 'button'; editBtn.className = 'mini-btn';
      editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', () => openSocialEditor(s));
      actions.appendChild(editBtn);

      if (String(s.id).startsWith('custom_') || s.isScanned) {
        const delBtn = document.createElement('button');
        delBtn.type = 'button'; delBtn.className = 'mini-btn';
        delBtn.textContent = 'Del';
        delBtn.addEventListener('click', () => {
          socials = socials.filter(x => x.id !== s.id);
          selectedTargets.delete(s.id);
          saveQueueSel();
          saveSocials();
        });
        actions.appendChild(delBtn);
      }

      card.appendChild(top); card.appendChild(actions);
      list.appendChild(card);
    });
  }

  // ---------- PLATFORM-AWARE CAPTION ADAPTER & DISPATCH ----------
  function adaptCaption(s) {
    const title = document.getElementById('postTitle').value.trim();
    const base = document.getElementById('postCaption').value.trim();
    const auto = document.getElementById('autoAdaptCap').checked;
    if (!auto) return (s.id.startsWith('youtube') && title) ? `${title}\n\n${base}` : base;

    if (s.id.startsWith('youtube')) return `${title}\n\n${base}\n\nSubscribe: @aicreatorx.official`;
    if (s.id === 'x') {
      const compact = `${title}\n${base}`.replace(/\s+/g, ' ').trim();
      return compact.length > 275 ? compact.slice(0, 272) + '...' : compact;
    }
    if (['sharechat', 'moj', 'josh', 'chingari', 'hipi'].includes(s.id)) {
      return `${title}\n${base}\n#HindiTech #ShareChatIndia #DesiCreator`;
    }
    if (s.id === 'snapchat') return `${title} — ${base.slice(0, 90)}`;
    if (s.id === 'linkedin') return `${title}\n\n${base.replace(/#\w+/g, '').trim()}\n\n#AI #Productivity #CreatorEconomy #AICreatorX`;
    if (['reddit', 'medium', 'substack', 'quora', 'pinterest'].includes(s.id)) return `${title}\n\n${base}`;
    return base;
  }

  function dispatchToPlatform(s) {
    if (s.separate) {
      toast('Warning: Separate/Kids account! Check content before posting.');
    }
    const text = adaptCaption(s);
    const textOnly = document.getElementById('textOnlyMode').checked;
    const act = textOnly ? (s.textActivity || '') : (s.videoActivity || '');
    if (native && native.shareMediaToTarget) {
      native.shareMediaToTarget(s.pkg || '', act, s.name, text, s.url || '', textOnly);
    } else if (native && native.shareToPlatform) {
      native.shareToPlatform(s.pkg || 'all', s.name, text);
    } else {
      copyAny(s.name + ' caption', text);
      if (s.url) window.open(s.url, '_blank');
      else toast('Install APK to share directly into ' + s.name);
    }
  }

  function firePlatformWebhook(s) {
    if (!s.hookUrl) return;
    const payload = JSON.stringify({
      brand: 'AI CreatorX',
      platform: s.name,
      handle: s.handle || '',
      title: document.getElementById('postTitle').value.trim(),
      caption: adaptCaption(s),
      videoUrl: document.getElementById('publicVideoUrl').value.trim(),
      timestamp: new Date().toISOString()
    });
    if (native && native.triggerWebhook) native.triggerWebhook(s.hookUrl, payload);
    toast('Webhook fired for ' + s.name + '!');
  }

  // ---------- VAHAN MULTI-POST QUEUE ----------
  function renderQueueTargets() {
    const grid = document.getElementById('queueTargetsGrid');
    grid.innerHTML = '';
    const ordered = [...socials].sort((a, b) => {
      const sa = (selectedTargets.has(a.id) ? 8 : 0) + (a.linked ? 4 : 0) + (a.installed ? 2 : 0);
      const sb = (selectedTargets.has(b.id) ? 8 : 0) + (b.linked ? 4 : 0) + (b.installed ? 2 : 0);
      return sb - sa;
    });
    let kidsWarn = false;
    ordered.forEach(s => {
      const isSel = selectedTargets.has(s.id);
      if (isSel && s.separate) kidsWarn = true;
      const lbl = document.createElement('label');
      lbl.className = 'target-chip' + (isSel ? ' selected' : '') + (s.separate ? ' separate' : '');
      const cb = document.createElement('input');
      cb.type = 'checkbox'; cb.checked = isSel;
      cb.addEventListener('change', () => {
        if (cb.checked) selectedTargets.add(s.id);
        else selectedTargets.delete(s.id);
        saveQueueSel();
        renderQueueTargets();
      });
      const info = document.createElement('div');
      const st = document.createElement('strong');
      st.textContent = s.name;
      const sp = document.createElement('span');
      sp.textContent = s.separate ? 'SEPARATE! Check!' : (s.installed ? 'On Phone · Ready' : (s.linked ? 'Linked · Web' : (s.cat || 'global')));
      info.appendChild(st); info.appendChild(sp);
      lbl.appendChild(cb); lbl.appendChild(info);
      grid.appendChild(lbl);
    });
    document.getElementById('selectedQueueCount').textContent = selectedTargets.size;
    document.getElementById('kidsWarnBox').classList.toggle('hidden', !kidsWarn);
  }

  document.getElementById('selectLinkedQueueBtn').addEventListener('click', () => {
    socials.filter(s => s.linked && !s.separate).forEach(s => selectedTargets.add(s.id));
    saveQueueSel(); renderQueueTargets();
  });
  document.getElementById('selectInstalledQueueBtn').addEventListener('click', () => {
    socials.filter(s => s.installed && !s.separate).forEach(s => selectedTargets.add(s.id));
    saveQueueSel(); renderQueueTargets();
  });
  document.getElementById('clearQueueSelBtn').addEventListener('click', () => {
    selectedTargets.clear(); saveQueueSel(); renderQueueTargets();
  });

  function updateQueueBanner(stateText) {
    const banner = document.getElementById('queueBanner');
    if (!activeQueue.length || queueIdx >= activeQueue.length) {
      banner.classList.add('hidden');
      return;
    }
    const cur = activeQueue[queueIdx];
    document.getElementById('queueProgressText').textContent = `Queue ${queueIdx + 1}/${activeQueue.length}: ${cur.name}`;
    document.getElementById('queueStateText').textContent = stateText || 'Ready';
    banner.classList.remove('hidden');
  }

  function launchCurrentQueueItem() {
    if (queueIdx >= activeQueue.length) {
      activeQueue = [];
      updateQueueBanner('');
      toast('Poori Multi-Post Queue complete!');
      playQueue([{ id: 'vahan', text: 'Boss, sabhi selected apps ka queue complete ho gaya! Hisab ledger mein save kar diya hai.' }]);
      return;
    }
    const cur = activeQueue[queueIdx];
    updateQueueBanner('Opened — wapas aate hi Next dabao');
    dispatchToPlatform(cur);
  }

  document.getElementById('startQueueBtn').addEventListener('click', () => {
    activeQueue = socials.filter(s => selectedTargets.has(s.id));
    if (!activeQueue.length) { toast('Kam se kam 1 platform select karo!'); return; }
    queueIdx = 0;
    launchCurrentQueueItem();
  });
  document.getElementById('queueNextBtn').addEventListener('click', () => {
    const doneItem = activeQueue[queueIdx];
    if (doneItem) addTask('vahan', `Posted / shared to ${doneItem.name}`, 'Done');
    queueIdx++;
    launchCurrentQueueItem();
  });
  document.getElementById('queueReopenBtn').addEventListener('click', launchCurrentQueueItem);
  document.getElementById('queueSkipBtn').addEventListener('click', () => {
    queueIdx++;
    launchCurrentQueueItem();
  });
  document.getElementById('queueStopBtn').addEventListener('click', () => {
    activeQueue = [];
    updateQueueBanner('');
    toast('Queue stopped.');
  });

  window.__onAppResumed = () => {
    if (activeQueue.length && queueIdx < activeQueue.length) {
      const next = activeQueue[queueIdx + 1];
      updateQueueBanner(next ? `Back! Done? Next: ${next.name}` : 'Back! Last app — tap Done!');
    }
  };

  document.getElementById('systemShareBtn').addEventListener('click', () => {
    const textOnly = document.getElementById('textOnlyMode').checked;
    const cap = document.getElementById('postCaption').value.trim();
    if (native && native.shareMediaToTarget) native.shareMediaToTarget('all', '', 'All Apps', cap, '', textOnly);
    else toast('Install APK to open Android Share Menu.');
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
    // Auto-scan phone share apps silently on startup inside APK
    scanPhoneApps(true);
  }, 650);

  function pickVoiceForAgent(agentId) {
    if (!installedVoices.length) return '';
    const idx = Math.max(0, AGENTS.findIndex(a => a.id === agentId));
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
    av.innerHTML = '';
    if (a.av) {
      const img = document.createElement('img'); img.src = a.av; img.alt = a.name; av.appendChild(img);
    } else {
      av.textContent = a.mono || a.name.slice(0, 2).toUpperCase();
    }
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

  function playQueue(items) { speakQueue = [...items]; speaking = true; nextInQueue(); }
  function stopSpeech() {
    speakQueue = []; speaking = false;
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
    if (native && native.speak) native.speak(item.text, a.pitch, a.rate, 'hi-IN', vName, a.id + '_' + Date.now());
    else if (window.speechSynthesis) {
      const u = new SpeechSynthesisUtterance(item.text);
      u.pitch = a.pitch; u.rate = a.rate; u.lang = 'en-IN';
      u.onend = () => setTimeout(nextInQueue, 200);
      u.onerror = () => setTimeout(nextInQueue, 200);
      window.speechSynthesis.speak(u);
    } else setTimeout(nextInQueue, 1800);
  }
  window.__onNativeTtsDone = () => { if (speaking) setTimeout(nextInQueue, 200); };
  window.__onNativeTtsError = (err) => { voiceStatus.textContent = 'Voice error: ' + err; if (speaking) setTimeout(nextInQueue, 240); };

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
    if (!document.getElementById('confirmBeforeSend').checked) {
      document.getElementById('chatInput').value = arr[0]; handleSend(arr[0]); return;
    }
    const box = document.getElementById('confirmBox');
    const chips = document.getElementById('candidateChips');
    chips.innerHTML = '';
    arr.forEach(c => {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'cand-chip'; btn.textContent = c;
      btn.addEventListener('click', () => { box.classList.add('hidden'); document.getElementById('chatInput').value = c; handleSend(c); });
      chips.appendChild(btn);
    });
    document.getElementById('chatInput').value = arr[0];
    box.classList.remove('hidden');
  };
  document.getElementById('cancelConfirmBtn').addEventListener('click', () => document.getElementById('confirmBox').classList.add('hidden'));

  // ---------- SMART ACTION ROUTER ----------
  // ---------- v4.0 HUMAN-TALK REAL WORKING AGENTS ENGINE ----------
  let chatMemory = [];

  function extractCleanTopic(text, stripWords) {
    let t = String(text || '').trim();
    const re = new RegExp(`\\b(${stripWords})\\b`, 'gi');
    t = t.replace(re, ' ').replace(/\s+/g, ' ').trim();
    return t.length >= 2 ? t.slice(0, 60) : 'AI tools for creators';
  }

  function applyAgentAction(act) {
    if (!act || !act.type) return;
    if (act.type === 'thumb') {
      if (act.line1) document.getElementById('thLine1').value = String(act.line1).slice(0, 18);
      if (act.line2) document.getElementById('thLine2').value = String(act.line2).slice(0, 18);
      if (act.badge) document.getElementById('thBadge').value = String(act.badge).slice(0, 22);
      renderThumb();
      setTimeout(() => goTab('create'), 850);
    } else if (act.type === 'caption') {
      const cap = String(act.caption || '').trim();
      if (cap) {
        document.getElementById('genCapOut').value = cap;
        document.getElementById('postCaption').value = cap;
        copyAny('Caption', cap);
      }
      if (act.title) document.getElementById('postTitle').value = String(act.title);
      setTimeout(() => goTab('publish'), 950);
    } else if (act.type === 'links') {
      setTimeout(() => goTab('links'), 850);
    } else if (act.type === 'guard') {
      refreshDeviceInfo();
      setTimeout(() => goTab('guard'), 850);
    } else if (act.type === 'post') {
      setTimeout(() => goTab('publish'), 850);
    } else if (act.type === 'game') {
      setTimeout(() => { goTab('create'); document.getElementById('gameStartBtn').click(); }, 850);
    }
  }

  function updateBrainBadge() {
    const prov = settings.aiProvider || 'local';
    const hasKey = !!(settings.aiKey || '').trim();
    const badge = document.getElementById('brainModeBadge');
    const card = document.getElementById('quickBrainCard');
    if (!badge) return;
    if (prov !== 'local' && hasKey) {
      badge.textContent = `LIVE ${prov.toUpperCase()} AI Brain ON`;
      badge.style.color = '#34c77b';
      if (card) card.style.borderColor = 'rgba(52,199,123,0.45)';
    } else {
      badge.textContent = 'Offline Smart Mode';
      badge.style.color = '#f2b646';
    }
  }
  document.getElementById('getFreeKeyBtn').addEventListener('click', () => openExternal('https://aistudio.google.com/apikey'));
  document.getElementById('activateBrainBtn').addEventListener('click', () => {
    const k = document.getElementById('quickGeminiKey').value.trim();
    if (!k || k.length < 15) { toast('Pehle valid Gemini API key paste karo!'); return; }
    settings.aiProvider = 'gemini';
    settings.aiKey = k;
    saveSettings();
    document.getElementById('aiProvider').value = 'gemini';
    document.getElementById('aiKey').value = k;
    updateBrainBadge();
    toast('LIVE Gemini AI Brain chalu ho gaya!');
    playQueue([{ id: 'head', text: 'Shabaash bhai! Ab mere paas asli Gemini dimag aa gaya hai — bolo kya kaam karna hai, hum sab bilkul insaanon ki tarah samajhkar karenge!' }]);
  });

  function smartReply(agent, text) {
    const low = text.toLowerCase();
    if (agent.id === 'head') {
      const done = ledger.filter(x => x.status === 'Done').length;
      const pending = ledger.length - done;
      const linked = socials.filter(s => s.linked).length;
      const brain = (settings.aiProvider !== 'local' && (settings.aiKey || '').trim()) ? 'LIVE AI chalu hai' : 'abhi offline mode hai — upar free Gemini key daal doge to aur smart baat karunga';
      return `Haan bhai, sun raha hoon! Abhi ${done} kaam poore hain aur ${pending} baki hain, aur ${linked} apps jude hain. Mera dimag ${brain}. Seedha batao abhi kaun sa ek kaam karwana hai?`;
    }
    if (agent.id === 'raksha') {
      const urlMatch = text.match(/https?:\/\/\S+/i);
      setTimeout(() => goTab('guard'), 950);
      if (urlMatch) {
        document.getElementById('apkUrlInput').value = urlMatch[0];
        const chk = evaluateApkUrl(urlMatch[0]);
        document.getElementById('apkVerdictBox').textContent = chk.msg;
        addTask('raksha', `Scanned URL -> ${chk.score}`, 'Done');
        return `Bhai, maine yeh link turant check kar liya — result hai ${chk.score}. ${chk.msg.slice(0, 110)}`;
      }
      return buildRakshaSpeech();
    }
    if (agent.id === 'zinko') {
      const clean = text.slice(0, 70);
      const reply1 = `Shukriya bhai! 🙌 Free setup aur guide yahan hai: AI CreatorX link se dekh lo!`;
      const dm = `Hey bhai! Message ke liye thanks — batao kis AI tool ya video setup mein madad chahiye?`;
      copyAny('Zinko Reply', reply1);
      addTask('zinko', `Drafted comment reply + DM for: ${clean}`, 'Draft Ready');
      return `Arre bhai bilkul! Maine reply copy kar diya hai — "${reply1}" Aur agar DM bhejna ho to likh dena: "${dm}" — bina aapke OK kuch send nahi hoga.`;
    }
    if (agent.id === 'rango') {
      const topic = extractCleanTopic(text, 'rango|रंगो|thumbnail|थंबनेल|थम्बनेल|cover|कवर|banao|बनाओ|bana|do|de|ek|ka|ki|ke|poster|design|please|bhai|yaar');
      const parts = topic.toUpperCase().split(' ').filter(Boolean);
      const l1 = parts.slice(0, Math.min(2, parts.length)).join(' ') || 'STOP THIS';
      const l2 = parts.slice(2, 4).join(' ') || 'MUST WATCH!';
      document.getElementById('thLine1').value = l1.slice(0, 16);
      document.getElementById('thLine2').value = l2.slice(0, 16);
      renderThumb();
      setTimeout(() => goTab('create'), 950);
      addTask('rango', `Built thumbnail: ${l1} / ${l2}`, 'Done');
      return `Lo bhai, maine thumbnail abhi update kar diya! Headline lagaya hai "${l1} — ${l2}". Create tab mein dekh lo aur pasand aaye to sidha Gallery mein PNG save kar lena.`;
    }
    if (agent.id === 'katha') {
      const topic = extractCleanTopic(text, 'katha|कथा|script|स्क्रिप्ट|hook|हुक|likho|लिखो|likh|banao|बनाओ|do|de|ek|video|reel|bhai|yaar|pe|par|ke|liye');
      document.getElementById('capTopic').value = topic;
      generateCaptionPackage();
      addTask('katha', `Wrote 30s hook & script: ${topic}`, 'Done');
      return `Sunno bhai, "${topic}" par yeh hook zabardast chalega: "Ruko! Agar aap ${topic} galat tareeke se kar rahe ho, to agle 30 second mein sahi shortcut dekh lo!" Poora script Create tab mein bhar diya hai.`;
    }
    if (agent.id === 'synco') {
      const topic = extractCleanTopic(text, 'synco|सिंको|caption|कैप्शन|hashtag|banao|बनाओ|likho|likh|video|reel|bhai|yaar|ke|liye|do|de');
      document.getElementById('capTopic').value = topic;
      generateCaptionPackage();
      const cap = document.getElementById('genCapOut').value;
      document.getElementById('postCaption').value = cap;
      copyAny('Synco Caption', cap);
      addTask('synco', `Caption ready & copied: ${topic}`, 'Done');
      return `Done bhai! "${topic}" ka badhiya caption aur hashtags bana kar Post Hub mein daal diye hain aur copy bhi kar diya hai — bas ab 1 tap mein share karo!`;
    }
    if (agent.id === 'vahan') {
      const wantsLink = /link|connect|जोड़ो|jodo|app|scan|list/.test(low);
      // Auto-tick any social platform the user actually spoke!
      let ticked = [];
      socials.forEach(s => {
        const key = s.name.toLowerCase().split(' ')[0];
        if (key.length >= 3 && low.includes(key) && !s.separate) {
          selectedTargets.add(s.id); ticked.push(s.name);
        }
      });
      if (ticked.length) { saveQueueSel(); renderQueueTargets(); }
      setTimeout(() => goTab(wantsLink ? 'links' : 'publish'), 950);
      return wantsLink
        ? 'Chalo bhai, Universal Links Hub khol diya hai — phone ke apps scan karo ya naya app seedha jod lo!'
        : (ticked.length ? `Samajh gaya bhai! Maine ${ticked.join(', ')} tick kar diye hain. Video chun kar Start Queue dabao!` : 'Post Hub khol diya hai bhai — 1 video chuno aur jitne apps par bhejna hai tick karke Queue start kar do.');
    }
    if (agent.id === 'aaroh') {
      const topic = extractCleanTopic(text, 'aaroh|आरोह|youtube|यूट्यूब|yt|title|seo|shorts|banao|do|de|bhai');
      const title = `${topic} — Sahi Tareeka Hindi Mein! #Shorts`;
      document.getElementById('postTitle').value = title;
      copyAny('YouTube Title', title);
      addTask('aaroh', `YT SEO title ready: ${title}`, 'Done');
      return `Bhai YouTube ke liye yeh clean title best rahega: "${title}". Maine copy kar diya hai aur Post tab mein bhar diya hai. Yaad rakhna, sirf AICreatorX par dalenge!`;
    }
    if (agent.id === 'sikka') {
      const nums = (text.match(/\d+(?:\.\d+)?/g) || []).map(Number);
      if (nums.length) {
        const sum = nums.reduce((a, b) => a + b, 0);
        const prev = Number(localStorage.getItem('cx_sikka_total') || 0);
        const nextTotal = prev + sum;
        localStorage.setItem('cx_sikka_total', String(nextTotal));
        addTask('sikka', `Added ₹${sum} (${nums.join('+')}) — Running Total: ₹${nextTotal}`, 'Done');
        return `Hisaab pakka bhai! Aaj ka total hua ${sum} rupaye (${nums.join(' plus ')}). Ab tak ka kul kharcha ho gaya ${nextTotal} rupaye — maine save kar diya hai!`;
      }
      const prev = Number(localStorage.getItem('cx_sikka_total') || 0);
      return `Haan bhai, abhi tak kul darj kharcha ${prev} rupaye hai. Naya kharcha jodna ho to bas bol do — jaise "chai 20 recharge 299", main turant jod dunga!`;
    }
    if (agent.id === 'sutra') {
      addTask('sutra', 'Today 3-block plan prepared', 'Done');
      return 'Chalo bhai aaj ka simple plan set karte hain — subah 30 min script aur hook, dopahar 45 min shoot aur edit, aur shaam ko upload plus comment replies. Overload bilkul nahi!';
    }
    if (agent.id === 'khel') {
      addTask('khel', 'Opened game lab: ' + text.slice(0, 40), 'Done');
      setTimeout(() => { goTab('create'); document.getElementById('gameStartBtn').click(); }, 950);
      return 'Maza aayega bhai! Maine Create tab mein game chalu kar diya hai — naya custom game banwana ho to upar free Gemini key daal kar mujhe idea bata dena!';
    }
    if (agent.id === 'tarka') {
      addTask('tarka', 'Coding query: ' + text.slice(0, 45), 'Draft Ready');
      return 'Haan bhai, Tarka sun raha hoon! Code likhne ya bug pakadne ke liye upar ek free Gemini key daal doge to main real runnable code seedha yahin likh kar de dunga.';
    }
    return `Haan bhai, main ${agent.name} bol raha hoon — "${text.slice(0, 45)}" samajh gaya. Batao iska agla exact step kya rakhna hai?`;
  }

  async function handleSend(raw) {
    const text = (raw || '').trim();
    if (!text) return;
    document.getElementById('chatInput').value = '';
    addBubble('Aap (Boss)', text, true);
    chatMemory.push({ role: 'user', text });
    if (chatMemory.length > 8) chatMemory = chatMemory.slice(-8);

    const provider = settings.aiProvider || 'local';
    const key = (settings.aiKey || '').trim();
    if (provider !== 'local' && key) {
      try {
        const hist = chatMemory.slice(0, -1).map(m => `${m.role}: ${m.text}`).join('\n');
        const prompt = `You are Strict Head coordinating 15 focused teammates for AI CreatorX (ONLY AI CreatorX across IG @aicreatorxofficial, YT @aicreatorx.official, FB Page, Pinterest, ShareChat, Snapchat; NEVER Kids World).
Speak EXACTLY like a warm, natural, helpful Indian human friend/teammate in casual spoken Hinglish or Hindi (NOT robotic, never say "Roger Boss" or "task note kar liya").
ACTUALLY DO the requested job inside your reply (write the real hook/script, real caption, exact rupee math, real code snippet, real DM draft, etc.).
Recent conversation:
${hist}
User just said: "${text}"
Target agent: ${targetAgent}
Available IDs: head, raksha, zinko, katha, rango, synco, vahan, khel, tarka, aaroh, numo, khojo, niti, sutra, sikka, bodhi.
Return ONLY valid JSON array of 1 to 2 speakers:
[{"id":"katha","text":"human spoken reply doing the actual job","action":null}]
Optional action object (only when relevant):
- {"type":"thumb","badge":"...","line1":"...","line2":"..."}
- {"type":"caption","title":"...","caption":"..."}
- {"type":"links"} or {"type":"post"} or {"type":"guard"} or {"type":"game"}`;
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
          parsed.forEach(p => {
            chatMemory.push({ role: p.id || 'head', text: String(p.text || '') });
            if (p.action) applyAgentAction(p.action);
          });
          addTask(parsed[0].id || 'head', text.slice(0, 55), 'Done');
          playQueue(parsed.map(x => ({ id: x.id || 'head', text: String(x.text || '') })));
          return;
        }
      } catch {
        toast('API error — offline smart mode chala raha hoon.');
      }
    }

    const low = text.toLowerCase();
    let chosen;
    if (targetAgent !== 'all') chosen = [AGENTS.find(a => a.id === targetAgent) || AGENTS[0]];
    else if (/sab|sabhi|all|सब|सभी|roll/.test(low)) chosen = ['head', 'raksha', 'zinko', 'katha', 'rango', 'synco', 'vahan', 'sikka', 'khel'].map(id => AGENTS.find(a => a.id === id));
    else {
      const m = AGENTS.find(a => a.kws.some(k => low.includes(k)));
      chosen = m ? [m] : [AGENTS[0]];
    }
    const turns = chosen.map(a => {
      const reply = smartReply(a, text);
      chatMemory.push({ role: a.id, text: reply });
      return { id: a.id, text: reply };
    });
    playQueue(turns);
  }

  document.getElementById('chatSendBtn').addEventListener('click', () => handleSend(document.getElementById('chatInput').value));

  const roster = document.getElementById('agentRoster');
  roster.innerHTML = '';
  AGENTS.slice(1).forEach(a => {
    const btn = document.createElement('button');
    btn.className = 'agent-tile'; btn.dataset.id = a.id; btn.type = 'button';
    if (a.av) {
      const img = document.createElement('img'); img.src = a.av; img.alt = a.name; btn.appendChild(img);
    } else {
      const m = document.createElement('div'); m.className = 'mono'; m.textContent = a.mono; btn.appendChild(m);
    }
    const st = document.createElement('strong'); st.textContent = a.name;
    const sp = document.createElement('span'); sp.textContent = a.role;
    btn.appendChild(st); btn.appendChild(sp);
    btn.addEventListener('click', () => {
      targetAgent = a.id;
      playQueue([{ id: a.id, text: `Haan bhai, bolo — main ${a.name} (${a.role}) hoon. Seedha kaam batao, abhi karta hoon!` }]);
    });
    roster.appendChild(btn);
  });
  document.getElementById('addressAllBtn').addEventListener('click', () => {
    targetAgent = 'all';
    document.querySelectorAll('.agent-tile').forEach(el => el.classList.remove('active'));
    toast('Smart Route active!');
  });
  document.getElementById('rollCallBtn').addEventListener('click', () => {
    playQueue([
      { id: 'head', text: 'Arre bhai, poori team line par hai! Ek-ek karke sab apna kaam batate hain.' },
      { id: 'katha', text: 'Main Katha — topic bolo, abhi hook aur script likhti hoon!' },
      { id: 'rango', text: 'Main Rango — headline bolo, abhi thumbnail banata hoon!' },
      { id: 'synco', text: 'Main Synco — mast caption aur hashtags seedha Post Hub mein!' },
      { id: 'vahan', text: 'Main Vahan — sabhi social apps link aur queue share!' },
      { id: 'zinko', text: 'Main Zinko — comments aur DM ke insaanon jaise reply!' },
      { id: 'sikka', text: 'Main Sikka — turant exact rupaye ka hisaab!' },
      { id: 'raksha', text: 'Main Raksha — APK download, band karna aur phone safety!' },
      { id: 'khel', text: 'Main Khel — playable games aur coding idea!' }
    ]);
  });
  document.getElementById('testHeaderBtn').addEventListener('click', () => {
    goTab('squad');
    playQueue([{ id: 'zinko', text: 'Hello Boss! Awaaz check one two three. Alag aawaz saaf sunai di?' }]);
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
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    const rg = ctx.createRadialGradient(w * 0.78, h * 0.35, 30, w * 0.78, h * 0.35, w * 0.45);
    rg.addColorStop(0, theme === 'crimson' ? 'rgba(229,88,88,0.38)' : 'rgba(242,182,70,0.32)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);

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
        : `Abhi tak yeh galti kar rahe ho? "${topic}" ka real setup dekho!`;
    document.getElementById('genCapOut').value =
      `${hook}\n\nIs video mein clear steps, practical tips aur zero fake claims.\nPoora guide chahiye? Niche "${cta}" comment karo aur follow karo AI CreatorX ko!\n\n#AICreatorX #AIAgents #HinglishTech #${style === 'game' ? 'GameDevIndia' : 'AITools'} #Shorts`;
  }
  document.getElementById('genCapBtn').addEventListener('click', () => {
    generateCaptionPackage();
    addTask('synco', 'Generated caption for: ' + document.getElementById('capTopic').value.slice(0, 40));
    toast('Caption & script ready!');
  });
  document.getElementById('copyGenBtn').addEventListener('click', () => copyAny('Caption', document.getElementById('genCapOut').value));
  document.getElementById('pushToPublishBtn').addEventListener('click', () => {
    if (!document.getElementById('genCapOut').value) generateCaptionPackage();
    document.getElementById('postCaption').value = document.getElementById('genCapOut').value;
    goTab('publish'); toast('Moved to Post Hub!');
  });

  // ---------- KHEL PLAYABLE MINI-GAME ----------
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
    if (snake.some(s => s.x === head.x && s.y === head.y)) { clearInterval(loop); loop = null; toast('Game Over! Score: ' + score); return; }
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      score += 1; document.getElementById('gameScore').textContent = score;
      if (score > best) { best = score; localStorage.setItem('cx_snake_best', best); document.getElementById('gameBest').textContent = best; }
      food = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
    } else snake.pop();
    drawGame();
  }
  document.getElementById('gameStartBtn').addEventListener('click', () => {
    snake = [{ x: 10, y: 7 }]; dir = { x: 1, y: 0 }; score = 0;
    document.getElementById('gameScore').textContent = '0';
    if (loop) clearInterval(loop);
    loop = setInterval(stepGame, 130); drawGame();
  });
  document.querySelectorAll('.dpad-btn').forEach(b => b.addEventListener('click', () => {
    const d = b.dataset.dir;
    if (d === 'left' && dir.x !== 1) dir = { x: -1, y: 0 };
    if (d === 'right' && dir.x !== -1) dir = { x: 1, y: 0 };
    if (d === 'up' && dir.y !== 1) dir = { x: 0, y: -1 };
    if (d === 'down' && dir.y !== -1) dir = { x: 0, y: 1 };
  }));
  drawGame();

  // ---------- VIDEO PICK, OAUTH, GLOBAL WEBHOOK, KEY ----------
  document.getElementById('pickVideoBtn').addEventListener('click', () => {
    if (native && native.pickVideo) native.pickVideo();
    else toast('Video picker works inside APK.');
  });
  window.__onVideoPicked = (name) => {
    const el = document.getElementById('pickedVideoInfo');
    let extra = '';
    if (native && native.getSelectedVideoMeta) {
      try {
        const m = JSON.parse(native.getSelectedVideoMeta());
        if (m.ok && m.sizeBytes > 0) extra = ` (${(m.sizeBytes / (1024 * 1024)).toFixed(1)} MB)`;
      } catch {}
    }
    el.textContent = 'Ready: ' + name + extra; el.classList.add('ready');
    const cmdMeta = document.getElementById('cmdPickedMeta');
    if (cmdMeta) { cmdMeta.textContent = 'Ready: ' + name + extra; cmdMeta.classList.add('ready'); }
    addTask('vahan', 'Video loaded: ' + name + extra, 'Draft Ready');
  };

  function openExternal(u) {
    if (native && native.openUrl) native.openUrl(u);
    else window.open(u, '_blank');
  }
  document.querySelectorAll('[data-url]').forEach(btn => btn.addEventListener('click', () => openExternal(btn.dataset.url)));

  const V6_PACK = {
    title: 'Google Antigravity के 12 Secret Commands + /swarm vs /boost + Code Video! #Shorts',
    caption: 'गूगल एंटीग्रेविटी के 12 Commands जो ज़्यादातर लोग नहीं जानते! 🚀 (10 Built-in + 2 Installable Video Skills)\n\nपूरी 12 Commands की लिस्ट चाहिए? अभी कमेंट में "COMMAND" लिखिए और AI CreatorX को फॉलो कीजिए! 📩\n\n#AICreatorX #GoogleAntigravity #AIAgents #Remotion #HyperFrames #CodingIndia #HindiTech #Shorts',
    tags: 'AI CreatorX, Google Antigravity, Antigravity Commands, Remotion, HyperFrames, AI Coding, Hindi Tech, Shorts',
    videoUrl: 'https://shekhawatnitinsingh749-oss.github.io/ai-creatorx-voice-studio/assets/reels/ai-creatorx-v6-antigravity-commands.mp4',
    thumbUrl: 'https://shekhawatnitinsingh749-oss.github.io/ai-creatorx-voice-studio/assets/reels/ai-creatorx-v6-commands-thumb-yt.png'
  };

  const V5_PACK = {
    title: 'अपना खुद का Personal AI Agent, Custom App & Video Editing बनवाइए! #Shorts',
    caption: 'क्या आपको भी अपना खुद का Personal AI Agent या Custom App चाहिए जो आपका रोज़ का काम आसान बना दे? 🚀\n\nAI CreatorX पर अब उपलब्ध है Paid Personal Service — सब कुछ आपके नियम, आपकी भाषा और आपके कंट्रोल के साथ:\n✅ Custom AI Agents (Script, Thumbnail, Caption, Research, Planning, Budget & DM/Comment Drafts)\n✅ Custom Android APK / Web App / Study & Mini-Game Apps\n✅ Pro Video Editing, Reels, Shorts & Thumbnails\n✅ कोई भी दूसरी डिजिटल सर्विस — बस अपना काम बताइए!\n\nअपना ऑर्डर या जानकारी के लिए अभी कमेंट में "AGENT" लिखिए या Instagram (@aicreatorxofficial) पर डायरेक्ट DM कीजिए! 📩\n\n#AICreatorX #AIAgents #CustomApp #VideoEditing #HindiTech #ContentCreatorIndia #AITools #Shorts',
    tags: 'AI CreatorX, Custom AI Agent, App Development, Video Editing Service, Hindi Tech, AI Agents India, Shorts',
    videoUrl: 'https://shekhawatnitinsingh749-oss.github.io/ai-creatorx-voice-studio/assets/reels/ai-creatorx-v5-custom-agents-promo.mp4',
    thumbUrl: 'https://shekhawatnitinsingh749-oss.github.io/ai-creatorx-voice-studio/assets/reels/ai-creatorx-v5-agents-thumb-yt.png'
  };

  const VAYU_PACK = {
    title: 'वायुमॉन्स (VayuMons) Season 1 FULL MOVIE | Ep 1–3 Hindi Anime Series!',
    caption: 'वायुमॉन्स (VayuMons) — Season 1 Full Movie! ⚡🐉\n0:00 Ep 1: चमकता अंडा\n1:04 Ep 2: पहला दोस्त, पहली लड़ाई\n2:11 Ep 3: तूफ़ान का राजा\n\nआवाज़: वीर • बिजलु • तारा • पंखु • आकाश-नाग • मेघ-रक्षक\nSeason 2 चाहिए? कमेंट में "VAYUMONS" लिखिए! #VayuMons #HindiAnime #AICreatorX #OriginalAnime #KidsFantasy',
    tags: 'VayuMons, Hindi Anime, Original Anime, Kids Cartoon, Sky Dragon, Bijlu, AI CreatorX',
    videoUrl: 'https://shekhawatnitinsingh749-oss.github.io/ai-creatorx-voice-studio/assets/reels/vayumons-s1-full-movie-ig-9x16.mp4',
    thumbUrl: 'https://shekhawatnitinsingh749-oss.github.io/ai-creatorx-voice-studio/assets/reels/vayumons-s1-cover-9x16.png'
  };

  function applyPack(pk, label) {
    document.getElementById('postTitle').value = pk.title;
    document.getElementById('postCaption').value = pk.caption;
    document.getElementById('postTags').value = pk.tags;
    document.getElementById('publicVideoUrl').value = pk.videoUrl;
    document.getElementById('publicThumbUrl').value = pk.thumbUrl;
    toast(`${label} loaded!`);
  }
  const loadV6El = document.getElementById('loadV6Btn');
  if (loadV6El) loadV6El.addEventListener('click', () => applyPack(V6_PACK, 'V6 Pack'));
  document.getElementById('loadV5Btn').addEventListener('click', () => applyPack(V5_PACK, 'V5 Pack'));
  const loadVayuEl = document.getElementById('loadVayuBtn');
  if (loadVayuEl) loadVayuEl.addEventListener('click', () => applyPack(VAYU_PACK, 'VayuMons Movie Pack'));

  document.getElementById('downloadV5Btn').addEventListener('click', () => {
    const u = document.getElementById('publicVideoUrl').value.trim() || V6_PACK.videoUrl;
    const fn = u.split('/').pop().split('?')[0] || 'aicreatorx-video.mp4';
    if (native && native.startMediaDownload) {
      native.startMediaDownload(u, fn, 'video/mp4');
      addTask('vahan', 'Downloading MP4: ' + fn, 'Done');
    } else {
      openExternal(u);
    }
  });

  let pendingAutoPubPayload = '';
  let pendingAutoPubSummary = '';
  document.getElementById('webhookUrl').value = settings.webhookUrl || '';

  document.getElementById('saveWebhookBtn').addEventListener('click', () => {
    const url = document.getElementById('webhookUrl').value.trim();
    if (!url || !url.startsWith('https://')) { toast('Valid https:// Zapier webhook URL daalo!'); return; }
    settings.webhookUrl = url; saveSettings();
    document.getElementById('webhookStatus').textContent = 'Webhook saved locally on phone (never uploaded to GitHub).';
    toast('Webhook saved on phone!');
  });

  function buildAutoPublishRequest() {
    const url = document.getElementById('webhookUrl').value.trim();
    const videoUrl = document.getElementById('publicVideoUrl').value.trim();
    const platforms = [];
    if (document.getElementById('autoPubYt').checked) platforms.push('youtube');
    if (document.getElementById('autoPubIg').checked) platforms.push('instagram');
    if (!url || !url.startsWith('https://')) return { err: 'Pehle private Zapier Webhook URL daalo!' };
    if (!videoUrl || (!videoUrl.startsWith('https://') && !videoUrl.startsWith('http://'))) return { err: 'Valid public http/https MP4 video URL daalo!' };
    if (!platforms.length) return { err: 'Kam se kam 1 platform tick karo (YouTube / Instagram)!' };

    const tags = document.getElementById('postTags').value
      .split(',')
      .map(t => t.trim())
      .filter(Boolean);
    const privacy = document.getElementById('autoPubPrivacy').value || 'public';
    const title = document.getElementById('postTitle').value.trim();
    const caption = document.getElementById('postCaption').value.trim();
    const thumbUrl = document.getElementById('publicThumbUrl').value.trim();

    return {
      url,
      platforms,
      privacy,
      summary: `AI CreatorX ONLY -> ${platforms.map(p => p === 'youtube' ? 'YouTube (AICreatorX)' : 'Instagram (@aicreatorxofficial)').join(' + ')} | Privacy: ${privacy} | Title: "${title.slice(0, 52)}"`,
      payload: JSON.stringify({
        brand: 'AI CreatorX',
        confirmed: true,
        videoUrl,
        thumbnailUrl: thumbUrl,
        title,
        caption,
        tags,
        platforms,
        privacyStatus: privacy,
        timestamp: new Date().toISOString()
      })
    };
  }

  document.getElementById('sendWebhookBtn').addEventListener('click', () => {
    const req = buildAutoPublishRequest();
    if (req.err) {
      document.getElementById('webhookStatus').textContent = req.err;
      toast(req.err);
      return;
    }
    settings.webhookUrl = req.url; saveSettings();
    pendingAutoPubPayload = req.payload;
    pendingAutoPubSummary = req.summary;
    document.getElementById('autoPubConfirmText').textContent = `Live publish confirm karo? ${req.summary}`;
    document.getElementById('autoPubConfirmBox').classList.remove('hidden');
  });

  document.getElementById('cancelAutoPubBtn').addEventListener('click', () => {
    pendingAutoPubPayload = '';
    document.getElementById('autoPubConfirmBox').classList.add('hidden');
    document.getElementById('webhookStatus').textContent = 'Cancelled — koi video publish nahi hua.';
  });

  document.getElementById('confirmAutoPubBtn').addEventListener('click', () => {
    const url = (settings.webhookUrl || document.getElementById('webhookUrl').value || '').trim();
    document.getElementById('autoPubConfirmBox').classList.add('hidden');
    if (!url || !pendingAutoPubPayload) { toast('Dubara 1-Tap Auto-Publish dabao.'); return; }
    document.getElementById('webhookStatus').textContent = 'Sending to Zapier Auto-Publisher...';
    if (native && native.triggerWebhook) native.triggerWebhook(url, pendingAutoPubPayload);
    else document.getElementById('webhookStatus').textContent = 'Cloud Auto-Publish works inside installed APK v4.1.';
    pendingAutoPubPayload = '';
  });

  window.__onWebhookResult = (ok, msg) => {
    document.getElementById('webhookStatus').textContent = ok
      ? `${msg} · Sent: ${pendingAutoPubSummary || 'AI CreatorX'} (Check YouTube/IG in ~1-2 min)`
      : msg;
    if (ok) {
      addTask('vahan', '1-Tap Auto-Publish sent (' + (pendingAutoPubSummary || 'AI CreatorX').slice(0, 48) + ')', 'Done');
      playQueue([{ id: 'vahan', text: 'Done bhai! Auto-publish request Zapier ko bhej di hai. 1 se 2 minute mein AI CreatorX par check kar lena!' }]);
    }
  };

  document.getElementById('aiProvider').value = settings.aiProvider || 'local';
  document.getElementById('aiKey').value = settings.aiKey || '';
  document.getElementById('saveKeyBtn').addEventListener('click', () => {
    settings.aiProvider = document.getElementById('aiProvider').value;
    settings.aiKey = document.getElementById('aiKey').value.trim();
    saveSettings(); toast('Saved locally on phone!');
  });

  // ---------- RAKSHA: APK DOWNLOAD, STOP, COMPATIBILITY & SAFETY GUARD ----------
  let lastDevInfo = null;
  let activeDownloadId = localStorage.getItem('cx_raksha_dl_id') || '';
  let dlPollTimer = null;

  function refreshDeviceInfo() {
    if (!native || !native.getDeviceInfo) {
      document.getElementById('devCompatLine').textContent = 'Browser mode — install APK on phone for live Android/ABI/RAM/Storage check.';
      return;
    }
    try {
      const d = JSON.parse(native.getDeviceInfo());
      lastDevInfo = d;
      document.getElementById('devAndroid').textContent = 'v' + (d.android || '?');
      document.getElementById('devAbi').textContent = (d.abi || '?').replace('arm64-v8a', 'arm64').replace('armeabi-v7a', 'arm32');
      document.getElementById('devRam').textContent = (d.ramFreeGb || '?') + 'G';
      document.getElementById('devStorage').textContent = (d.storageFreeGb || '?') + 'G';
      const permTxt = d.canInstallUnknown ? 'Install Unknown Apps: ON' : 'Install Unknown Apps: OFF (Fix button dabao!)';
      document.getElementById('devCompatLine').textContent = `${d.model} · SDK ${d.sdk} · Best APK variant: ${d.abi} (ya universal) · ${permTxt}`;
    } catch (e) {
      document.getElementById('devCompatLine').textContent = 'Phone info error: ' + e.message;
    }
  }

  function buildRakshaSpeech() {
    refreshDeviceInfo();
    if (!lastDevInfo) {
      return 'Raksha ready hai Boss! Guard tab khol diya hai — APK URL paste karke safe ya risky check karo, download start ya band karo, aur install se pehle permissions scan karo.';
    }
    const perm = lastDevInfo.canInstallUnknown ? 'on' : 'off';
    return `Raksha report Boss! Aapka phone Android ${lastDevInfo.android}, CPU ${lastDevInfo.abi} hai, aur ${lastDevInfo.storageFreeGb} GB free storage hai. Install permission abhi ${perm} hai. Sirf HTTPS official ya universal APK install karna!`;
  }

  function evaluateApkUrl(rawUrl) {
    const u = (rawUrl || '').trim();
    const low = u.toLowerCase();
    const reasons = [];
    let score = 'SAFE';
    if (!u) return { score: 'CAUTION', msg: 'Pehle koi APK URL daalo.' };
    if (low.startsWith('http://')) { score = 'STOP'; reasons.push('Unsafe HTTP link (HTTPS nahi hai)'); }
    if (!low.startsWith('https://') && !low.startsWith('http://')) { score = 'STOP'; reasons.push('Valid web URL nahi hai'); }
    if (/^https?:\/\/\d+\.\d+\.\d+\.\d+/.test(low)) { score = 'STOP'; reasons.push('Raw IP address — suspicious!'); }
    if (/(mod|hack|crack|premium-free|unlimited|patched|unlocked|cheat|lucky-?patcher)/.test(low)) {
      score = 'STOP'; reasons.push('Modded/cracked APK keyword detected — virus/ban risk!');
    }
    if (/(bit\.ly|tinyurl|rb\.gy|t\.co|shorturl|is\.gd)/.test(low) && score !== 'STOP') {
      score = 'CAUTION'; reasons.push('Shortened link — asli domain chhupa hai');
    }
    const trusted = /(github\.com|githubusercontent\.com|github\.io|f-droid\.org|apkmirror\.com|play\.google\.com)/.test(low);
    if (trusted && score === 'SAFE') reasons.push('Trusted source domain');
    else if (!trusted && score === 'SAFE') { score = 'CAUTION'; reasons.push('Unknown third-party domain — install se pehle inspect karo'); }
    if (!/\.(apk|zip)(\?|$)/.test(low) && score !== 'STOP') {
      score = 'CAUTION'; reasons.push('Direct .apk/.zip link nahi lag raha');
    }
    const abiHint = lastDevInfo ? ` · Best for your phone: ${lastDevInfo.abi} ya universal` : '';
    return { score, msg: `${score}: ${reasons.join(' · ')}${abiHint}` };
  }

  document.getElementById('refreshDevBtn').addEventListener('click', refreshDeviceInfo);
  document.getElementById('fixInstallPermBtn').addEventListener('click', () => {
    if (native && native.openInstallSettings) native.openInstallSettings();
    else toast('Phone Settings -> Apps -> Install unknown apps -> Chrome/Files Allow karo.');
  });
  document.getElementById('rakshaSpeakBtn').addEventListener('click', () => playQueue([{ id: 'raksha', text: buildRakshaSpeech() }]));
  document.getElementById('checkApkUrlBtn').addEventListener('click', () => {
    const res = evaluateApkUrl(document.getElementById('apkUrlInput').value);
    document.getElementById('apkVerdictBox').textContent = res.msg;
    addTask('raksha', `URL checked (${res.score}): ${document.getElementById('apkUrlInput').value.slice(0, 42)}`, 'Done');
    toast(res.score === 'STOP' ? 'Risky link! Mat download karo.' : res.score + ' verdict ready');
  });

  function pollDownload() {
    clearInterval(dlPollTimer);
    if (!activeDownloadId || !native || !native.getDownloadStatus) return;
    dlPollTimer = setInterval(() => {
      try {
        const s = JSON.parse(native.getDownloadStatus(activeDownloadId));
        const kb = Math.round((s.done || 0) / 1024);
        const tot = s.total > 0 ? ` / ${Math.round(s.total / 1024)} KB` : '';
        document.getElementById('dlProgressLine').textContent = `Download #${activeDownloadId}: ${s.status} (${kb} KB${tot})`;
        if (['SUCCESS', 'FAILED', 'STOPPED', 'ERROR'].includes(s.status)) {
          clearInterval(dlPollTimer);
          if (s.status === 'SUCCESS') addTask('raksha', 'APK download complete #' + activeDownloadId, 'Done');
        }
      } catch { clearInterval(dlPollTimer); }
    }, 1000);
  }

  document.getElementById('startApkDlBtn').addEventListener('click', () => {
    const url = document.getElementById('apkUrlInput').value.trim();
    const check = evaluateApkUrl(url);
    document.getElementById('apkVerdictBox').textContent = check.msg;
    if (check.score === 'STOP') { toast('Raksha ne risky link rok diya!'); return; }
    const fname = url.split('/').pop().split('?')[0] || 'checked-app.apk';
    if (native && native.startApkDownload) {
      const res = JSON.parse(native.startApkDownload(url, fname));
      if (res.ok) {
        activeDownloadId = res.id;
        localStorage.setItem('cx_raksha_dl_id', activeDownloadId);
        document.getElementById('dlProgressLine').textContent = `Started #${res.id}: ${res.fileName}`;
        addTask('raksha', 'Started APK download: ' + res.fileName, 'Draft Ready');
        pollDownload();
      } else {
        document.getElementById('dlProgressLine').textContent = 'Download error: ' + res.error;
        openExternal(url);
      }
    } else {
      openExternal(url);
    }
  });

  document.getElementById('stopApkDlBtn').addEventListener('click', () => {
    clearInterval(dlPollTimer);
    if (!activeDownloadId) { toast('Koi active download nahi hai.'); return; }
    if (native && native.cancelApkDownload) {
      const ok = native.cancelApkDownload(activeDownloadId);
      document.getElementById('dlProgressLine').textContent = ok ? `Download #${activeDownloadId} band/cancel kar diya.` : 'Active download nahi mila (ya finish ho chuka hai).';
      addTask('raksha', 'Cancelled APK download #' + activeDownloadId, 'Done');
      activeDownloadId = '';
      localStorage.removeItem('cx_raksha_dl_id');
    } else {
      toast('Download cancel Android APK ke andar kaam karta hai.');
    }
  });

  document.getElementById('openDlFolderBtn').addEventListener('click', () => {
    if (native && native.openDownloads) native.openDownloads();
    else toast('Phone ke Files -> Downloads folder ko kholo.');
  });

  document.getElementById('pickApkCheckBtn').addEventListener('click', () => {
    if (native && native.pickApkToInspect) native.pickApkToInspect();
    else toast('APK file inspector Android app ke andar kaam karta hai.');
  });

  window.__onApkInspected = (rep) => {
    const box = document.getElementById('apkInspectResult');
    if (!rep || !rep.ok) {
      box.textContent = 'STOP: ' + ((rep && rep.error) || 'Invalid APK file!');
      return;
    }
    const risky = Array.isArray(rep.riskyPerms) ? rep.riskyPerms : [];
    const verdict = !rep.compatible ? 'STOP (Purana phone)' : (risky.length >= 2 ? 'CAUTION (High-risk permissions!)' : 'SAFE TO REVIEW');
    box.textContent = `${verdict} | ${rep.appLabel} (${rep.packageName}) v${rep.versionName} · ${rep.sizeKb} KB · minSdk ${rep.minSdk} vs phone SDK ${rep.phoneSdk} · Perms: ${rep.permCount}` + (risky.length ? ` · Risky: ${risky.join(', ')}` : ' · Risky perms: None');
    addTask('raksha', `Inspected APK: ${rep.appLabel} -> ${verdict}`, 'Done');
    toast(verdict);
  };

  function renderGuardApps() {
    const list = document.getElementById('guardAppList');
    if (!list) return;
    list.innerHTML = '';
    const q = (document.getElementById('guardAppSearch').value || '').trim().toLowerCase();
    const items = socials.filter(s => s.installed && s.pkg && (!q || (`${s.name} ${s.pkg}`.toLowerCase().includes(q))));
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'card-desc';
      empty.textContent = 'Links tab mein "Scan Phone Apps" dabao — yahan har installed app ka Force Stop / Uninstall button aa jayega!';
      list.appendChild(empty);
      return;
    }
    items.forEach(s => {
      const row = document.createElement('div');
      row.className = 'social-item';
      const top = document.createElement('div'); top.className = 'social-top';
      const left = document.createElement('div');
      const nm = document.createElement('span'); nm.className = 'social-name'; nm.textContent = s.name;
      const pkg = document.createElement('span'); pkg.className = 'social-meta'; pkg.textContent = s.pkg;
      left.appendChild(nm); left.appendChild(pkg);
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'mini-btn accent'; btn.textContent = 'App Info / Stop';
      btn.addEventListener('click', () => {
        if (native && native.openAppInfo) native.openAppInfo(s.pkg);
        else toast('App Info Android phone par khulta hai.');
      });
      top.appendChild(left); top.appendChild(btn);
      row.appendChild(top);
      list.appendChild(row);
    });
  }
  document.getElementById('guardAppSearch').addEventListener('input', renderGuardApps);

  // ---------- 1-TAP DEBUG REPORT (SECRET-SAFE DIAGNOSTICS EXPORTER) ----------
  function safeUrlHost(raw) {
    const s = String(raw || '').trim();
    if (!s) return 'none';
    try { return new URL(s).host; } catch { return 'invalid-url'; }
  }

  function buildDebugReport() {
    let dev = lastDevInfo;
    if (!dev && native && native.getDeviceInfo) {
      try { dev = JSON.parse(native.getDeviceInfo()); } catch {}
    }
    let nativeLogs = [];
    if (native && native.getNativeDiagLogs) {
      try {
        const parsed = JSON.parse(native.getNativeDiagLogs());
        if (Array.isArray(parsed)) nativeLogs = parsed;
      } catch {}
    }
    const bridgeMethods = native
      ? ['speak', 'startMic', 'pickVideo', 'getSelectedVideoMeta', 'uploadAndCaptionViaGemini', 'uploadVideoDirectYouTube', 'uploadThumbDirectYouTube', 'publishInstagramDirect', 'publishFacebookDirect', 'dispatchCloudRender', 'pollCloudRender', 'saveTextFileToDownloads', 'shareMediaToTarget', 'getDeviceInfo', 'inspectApkUri', 'copyText', 'sharePlainText', 'getNativeDiagLogs']
          .map(m => `${m}:${typeof native[m] === 'function' ? 'OK' : 'MISSING'}`)
          .join(', ')
      : 'AndroidNative bridge NOT available (Web browser mode)';

    const linked = socials.filter(s => s.linked).map(s => s.name);
    const installed = socials.filter(s => s.installed).map(s => s.name);
    const voiceLangs = installedVoices.slice(0, 5).map(v => `${v.lang || v.name}${v.offline ? '(off)' : ''}`).join(', ') || 'none';
    const recentLedger = ledger.slice(0, 6).map(t => `- [${t.status}] ${t.agent}: ${redactSecrets(t.title)}`).join('\n') || '- none';
    const webhookEl = document.getElementById('webhookUrl');
    const savedWebhook = (settings.webhookUrl || (webhookEl ? webhookEl.value : '') || '').trim();
    const webhookStatus = (document.getElementById('webhookStatus') || {}).textContent || '-';
    const pickedInfo = (document.getElementById('pickedVideoInfo') || {}).textContent || '-';
    const pubUrl = (document.getElementById('publicVideoUrl') || {}).value || '-';
    const pubYt = !!(document.getElementById('autoPubYt') || {}).checked;
    const pubIg = !!(document.getElementById('autoPubIg') || {}).checked;
    const pubPriv = (document.getElementById('autoPubPrivacy') || {}).value || '-';
    const aiProv = settings.aiProvider || 'local';
    const hasKey = !!(settings.aiKey && String(settings.aiKey).trim().length > 0);
    const keyLen = hasKey ? String(settings.aiKey).trim().length : 0;

    const allErrors = diagLogs
      .filter(l => /\[(ERROR|PROMISE-ERR|NATIVE-JS-ERROR|NATIVE-WEBERR|NATIVE-WEBHOOK-ERR|NATIVE-AUTOCAP-ERR|NATIVE-YT-DIRECT-ERR|NATIVE-IG-DIRECT-ERR|NATIVE-FB-DIRECT-ERR|NATIVE-CLOUD-RENDER-ERR)/.test(l))
      .concat(nativeLogs.filter(l => /(ERROR|ERR|FAIL)/i.test(l)));

    const vaultFlags = `Gemini:${settings.dcGeminiKey ? 'SET' : 'NO'} | YT:${settings.dcYtToken ? 'SET' : 'NO'} | Meta:${settings.dcMetaToken ? 'SET' : 'NO'} | GH:${settings.dcGhToken ? 'SET' : 'NO'}`;

    const lines = [
      '=== AI CreatorX Studio Debug Report ===',
      `App: v${APP_VERSION}`,
      `Time: ${new Date().toISOString()}`,
      `Active Tab: ${activeTabName}`,
      '',
      '--- Phone & System ---',
      dev
        ? `Android: ${dev.android || '?'} (SDK ${dev.sdk || '?'}) | Device: ${dev.model || '?'} | ABI: ${dev.abi || '?'} | RAM: ${dev.ramFreeGb || '?'} / ${dev.ramTotalGb || '?'} GB | Free Storage: ${dev.storageFreeGb || '?'} GB | UnknownApps: ${dev.canInstallUnknown}`
        : 'Device info unavailable (WebView bridge missing)',
      `UserAgent: ${navigator.userAgent}`,
      '',
      '--- Bridge & Voice ---',
      `Bridge: ${bridgeMethods}`,
      `TTS Voices Count: ${installedVoices.length} | Sample: ${voiceLangs}`,
      '',
      '--- App State (Secrets Redacted) ---',
      `Direct Vault (Zero Zapier): ${vaultFlags}`,
      `AI Brain: ${aiProv} | API Key: ${hasKey ? `SET (len ${keyLen}, REDACTED)` : 'NOT SET'}`,
      `Zapier Webhook (legacy): ${savedWebhook ? `SET (host: ${safeUrlHost(savedWebhook)}, path REDACTED)` : 'NOT SET'}`,
      `Auto-Publish Checks: YT=${pubYt} IG=${pubIg} Privacy=${pubPriv}`,
      `Last Webhook Status: ${redactSecrets(webhookStatus)}`,
      `Public Video URL: ${redactSecrets(pubUrl)}`,
      `Picked Local Video: ${redactSecrets(pickedInfo)}`,
      `Socials: ${socials.length} total | ${installed.length} installed | ${linked.length} linked (${linked.join(', ') || 'none'})`,
      `Queue Selected: ${Array.from(selectedTargets).join(', ') || 'none'}`,
      '',
      '--- Recent Ledger (Last 6) ---',
      recentLedger,
      '',
      `--- Errors & Warnings (${allErrors.length}) ---`,
      allErrors.length ? allErrors.slice(-20).map(x => redactSecrets(x)).join('\n') : '(No errors recorded)',
      '',
      `--- Native Logs (${nativeLogs.length}) ---`,
      nativeLogs.length ? nativeLogs.slice(-20).map(x => redactSecrets(x)).join('\n') : '(No native warnings/errors)',
      '',
      `--- Activity Timeline (Last 25 of ${diagLogs.length}) ---`,
      diagLogs.length ? diagLogs.slice(-25).map(x => redactSecrets(x)).join('\n') : '(Empty)',
      '=== End Report (API Keys, Tokens & Webhook Auto-Hidden) ==='
    ];
    return lines.join('\n');
  }

  function renderDiagReport() {
    const box = document.getElementById('diagReportBox');
    if (box) box.value = buildDebugReport();
  }

  function copyDiagReport(silentFallbackToast) {
    const txt = buildDebugReport();
    const box = document.getElementById('diagReportBox');
    const st = document.getElementById('diagStatusLine');
    if (box) box.value = txt;

    if (native && native.copyText) {
      native.copyText('AI CreatorX Debug Report', txt);
      if (st) st.textContent = `Copied (${txt.length} chars) · Secrets auto-hidden! Chat mein paste karke bhej do.`;
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => {
        if (st) st.textContent = `Copied (${txt.length} chars)! Chat mein paste karo.`;
        toast(silentFallbackToast || 'Report copied! Chat mein paste karo.');
      }).catch(() => {
        if (box) { box.focus(); box.select(); }
        if (st) st.textContent = 'Box select karke Copy dabao.';
      });
    } else if (box) {
      box.focus(); box.select();
      try { document.execCommand('copy'); } catch {}
      if (st) st.textContent = 'Report ready — Copy karke chat mein paste karo.';
      toast('Report ready!');
    }
  }

  document.getElementById('openReportBtn').addEventListener('click', () => {
    goTab('guard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    copyDiagReport('Full Report copied! Chat mein paste karke bhej do.');
  });
  document.getElementById('copyDiagBtn').addEventListener('click', () => copyDiagReport());
  document.getElementById('refreshDiagBtn').addEventListener('click', () => {
    refreshDeviceInfo();
    renderDiagReport();
    document.getElementById('diagStatusLine').textContent = 'Report refreshed!';
    toast('Report refreshed!');
  });
  document.getElementById('shareDiagBtn').addEventListener('click', () => {
    const txt = buildDebugReport();
    if (native && native.sharePlainText) native.sharePlainText('AI CreatorX Studio v5.0 Report', txt);
    else copyDiagReport('Copied — share feature works inside APK!');
  });
  document.getElementById('clearDiagBtn').addEventListener('click', () => {
    diagLogs = [];
    try { localStorage.removeItem('cx_diag_logs'); } catch {}
    if (native && native.clearNativeDiagLogs) native.clearNativeDiagLogs();
    logDiag('BOOT', 'Logs cleared by user');
    renderDiagReport();
    document.getElementById('diagStatusLine').textContent = 'Logs cleared!';
    toast('Error logs cleared!');
  });

  // ---------- v5.0 ZERO-ZAPIER DIRECT CONNECT VAULT & 1-COMMAND PIPELINE ----------
  let lastCloudReleaseUrl = settings.lastCloudReleaseUrl || '';
  let cloudPollTimer = null;

  function loadDirectVaultUI() {
    const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    setV('dcGeminiKey', settings.dcGeminiKey || settings.aiKey || '');
    setV('dcGhToken', settings.dcGhToken || '');
    setV('dcGhRepo', settings.dcGhRepo || 'shekhawatnitinsingh749-oss/ai-creatorx-voice-studio');
    setV('dcYtToken', settings.dcYtToken || '');
    setV('dcMetaToken', settings.dcMetaToken || '');
    setV('dcIgId', settings.dcIgId || '17841444764594174');
    setV('dcFbPageId', settings.dcFbPageId || '');
  }

  function saveDirectVault() {
    const getV = (id) => (document.getElementById(id)?.value || '').trim();
    settings.dcGeminiKey = getV('dcGeminiKey');
    settings.dcGhToken = getV('dcGhToken');
    settings.dcGhRepo = getV('dcGhRepo') || 'shekhawatnitinsingh749-oss/ai-creatorx-voice-studio';
    settings.dcYtToken = getV('dcYtToken');
    settings.dcMetaToken = getV('dcMetaToken');
    settings.dcIgId = getV('dcIgId') || '17841444764594174';
    settings.dcFbPageId = getV('dcFbPageId');
    if (settings.dcGeminiKey && !settings.aiKey) {
      settings.aiProvider = 'gemini';
      settings.aiKey = settings.dcGeminiKey;
      updateBrainBadge();
    }
    saveSettings();
    toast('Direct Connect keys saved on phone ONLY!');
    const st = document.getElementById('directPubStatus');
    if (st) st.textContent = 'Keys saved locally on phone (never sent anywhere except official APIs).';
  }

  const saveVaultBtn = document.getElementById('saveDirectVaultBtn');
  if (saveVaultBtn) saveVaultBtn.addEventListener('click', saveDirectVault);

  function setPipeStep(id, state, label) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('running', 'done', 'err');
    if (state) el.classList.add(state);
    const pill = el.querySelector('.status-pill');
    if (pill) pill.textContent = label;
  }

  window.__onDirectProgress = (tag, pct, msg) => {
    if (tag === 'caption') {
      const fill = document.getElementById('cmdProgressFill');
      if (fill) fill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      const st = document.getElementById('cmdStatusLine');
      if (st) st.textContent = msg;
      if (pct >= 10 && pct < 84) setPipeStep('stepSynco', 'running', `${pct}%`);
      if (pct >= 84 && pct < 100) {
        setPipeStep('stepSynco', 'done', 'Active');
        setPipeStep('stepKatha', 'running', 'Writing');
        setPipeStep('stepRango', 'running', 'Designing');
        setPipeStep('stepAaroh', 'running', 'SEO');
      }
    } else {
      const fill = document.getElementById('directPubProgress');
      if (fill) fill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      const st = document.getElementById('directPubStatus');
      if (st) st.textContent = msg;
    }
  };

  window.__onAutoCaptionDone = (res) => {
    if (!res || !res.ok) {
      const err = (res && res.error) || 'Auto-caption failed.';
      document.getElementById('cmdStatusLine').textContent = 'Error: ' + err;
      setPipeStep('stepSynco', 'err', 'Error');
      toast('Error: ' + err.slice(0, 60));
      return;
    }
    const srt = String(res.srt || res.transcript || '').trim();
    document.getElementById('cmdSrtOut').value = srt;
    if (res.title) document.getElementById('postTitle').value = res.title;
    if (res.caption) {
      const fullCap = (res.hook ? res.hook + '\n\n' : '') + res.caption;
      document.getElementById('postCaption').value = fullCap;
      document.getElementById('genCapOut').value = fullCap;
    }
    if (res.tags) document.getElementById('postTags').value = Array.isArray(res.tags) ? res.tags.join(', ') : String(res.tags);
    if (res.thumb_badge) document.getElementById('thBadge').value = String(res.thumb_badge).slice(0, 22);
    if (res.thumb_line1) document.getElementById('thLine1').value = String(res.thumb_line1).slice(0, 16);
    if (res.thumb_line2) document.getElementById('thLine2').value = String(res.thumb_line2).slice(0, 16);
    renderThumb();
    setPipeStep('stepSynco', 'done', 'SRT Ready');
    setPipeStep('stepKatha', 'done', 'Hook OK');
    setPipeStep('stepRango', 'done', 'Thumb OK');
    setPipeStep('stepAaroh', 'done', 'SEO OK');
    setPipeStep('stepVahan', 'done', 'Review Now');
    document.getElementById('cmdProgressFill').style.width = '100%';
    document.getElementById('cmdStatusLine').textContent = `Complete! Detected lang: ${res.detected_lang || 'auto'} · Review & Direct Post dabao!`;
    addTask('synco', 'Auto-captioned video + full squad pack: ' + (res.title || '').slice(0, 42), 'Done');
    playQueue([{ id: 'head', text: 'Done bhai! Synco ne subtitles bana di hain, Katha ne hook likh diya, Rango ne thumbnail update kar diya aur Aaroh ne YouTube SEO ready kar diya. Review karke direct post kar do!' }]);
  };

  window.__onDirectPublishResult = (res) => {
    const st = document.getElementById('directPubStatus');
    if (!res || !res.ok) {
      const msg = `${(res && res.platform) || 'Publish'} failed: ${(res && res.error) || 'Unknown error'}`;
      if (st) st.textContent = msg;
      toast(msg.slice(0, 70));
      return;
    }
    if (res.platform === 'youtube') {
      if (st) st.textContent = `YouTube LIVE (Direct, Zero Zapier!): ${res.url}`;
      addTask('vahan', `Direct YT upload: ${res.videoId}`, 'Done');
      // Auto-push Rango canvas thumbnail PNG straight to YouTube!
      const ytTok = (settings.dcYtToken || '').trim();
      const cv = document.getElementById('thumbCanvas');
      if (ytTok && cv && native && native.uploadThumbDirectYouTube) {
        renderThumb();
        native.uploadThumbDirectYouTube(ytTok, res.videoId, cv.toDataURL('image/png'));
      }
      playQueue([{ id: 'vahan', text: 'Shabaash bhai! Video bina Zapier ke seedha YouTube par upload ho gaya aur thumbnail bhi lag raha hai!' }]);
    } else if (res.platform === 'youtube_thumb') {
      if (st) st.textContent += ' · Custom thumbnail attached!';
    } else if (res.platform === 'instagram') {
      if (st) st.textContent = `Instagram Reel LIVE (Direct, Zero Zapier!): ${res.url || res.mediaId}`;
      addTask('vahan', `Direct IG Reel: ${res.mediaId}`, 'Done');
      playQueue([{ id: 'vahan', text: 'Instagram Reel bina Zapier ke seedha publish ho gaya bhai!' }]);
    } else if (res.platform === 'facebook') {
      if (st) st.textContent = `Facebook Video LIVE (Direct!): ${res.url}`;
      addTask('vahan', `Direct FB Video: ${res.mediaId}`, 'Done');
    }
  };

  window.__onCloudRenderDispatched = (res) => {
    const st = document.getElementById('cloudStatusLine');
    if (!res || !res.ok) {
      if (st) st.textContent = 'Cloud dispatch failed: ' + ((res && res.error) || 'Check GitHub PAT (workflow scope)');
      toast('Cloud start failed!');
      return;
    }
    if (st) st.textContent = `Cloud render started on GitHub (${res.repo})! Status auto-checking...`;
    addTask('synco', 'Started cloud video render: ' + (document.getElementById('cloudTopic').value || '').slice(0, 40), 'Draft Ready');
    clearInterval(cloudPollTimer);
    cloudPollTimer = setInterval(() => {
      if (native && native.pollCloudRender && settings.dcGhToken) {
        native.pollCloudRender(settings.dcGhToken, settings.dcGhRepo || '');
      }
    }, 15000);
  };

  window.__onCloudRenderStatus = (res) => {
    const st = document.getElementById('cloudStatusLine');
    if (!res || !res.ok) {
      if (st) st.textContent = 'Status check error: ' + ((res && res.error) || 'unknown');
      return;
    }
    if (res.status === 'none') { if (st) st.textContent = 'Abhi koi cloud render run nahi mila.'; return; }
    if (res.releaseUrl) {
      lastCloudReleaseUrl = res.releaseUrl;
      settings.lastCloudReleaseUrl = res.releaseUrl;
      saveSettings();
    }
    if (st) st.textContent = `Run #${res.id}: ${res.status}${res.conclusion ? ' (' + res.conclusion + ')' : ''}`;
    if (res.status === 'completed') {
      clearInterval(cloudPollTimer);
      if (res.conclusion === 'success') {
        toast('Cloud video ready! Tap "Open Release".');
        playQueue([{ id: 'synco', text: 'Cloud video render complete ho gaya bhai! Open Release dabao aur MP4, subtitles, thumbnail download ya direct publish kar lo!' }]);
      }
    }
  };

  // Wire Command tab buttons
  const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
  bind('cmdPickVideoBtn', () => {
    if (native && native.pickVideo) native.pickVideo();
    else toast('Video picker works inside Android APK.');
  });
  bind('cmdRunCaptionBtn', () => {
    const gKey = (settings.dcGeminiKey || settings.aiKey || document.getElementById('dcGeminiKey')?.value || '').trim();
    if (!gKey) { toast('Pehle Direct Connect mein Gemini Key save karo!'); goTab('publish'); return; }
    if (!native || !native.uploadAndCaptionViaGemini) { toast('Direct video streaming works inside installed APK v5.0.'); return; }
    const hint = (document.getElementById('cmdHintTopic')?.value || '').trim();
    document.getElementById('cmdProgressFill').style.width = '5%';
    setPipeStep('stepSynco', 'running', 'Starting');
    setPipeStep('stepKatha', '', 'Waiting');
    setPipeStep('stepRango', '', 'Waiting');
    setPipeStep('stepAaroh', '', 'Waiting');
    setPipeStep('stepVahan', '', 'Waiting');
    native.uploadAndCaptionViaGemini(gKey, hint);
  });
  bind('cmdSaveSrtBtn', () => {
    const srt = document.getElementById('cmdSrtOut').value.trim();
    if (!srt) { toast('Abhi .srt captions empty hain.'); return; }
    const fn = 'aicreatorx-' + Date.now() + '.srt';
    if (native && native.saveTextFileToDownloads) native.saveTextFileToDownloads(fn, srt, 'application/x-subrip');
    else copyAny('SRT Subtitles', srt);
  });
  bind('cmdCopySrtBtn', () => {
    const srt = document.getElementById('cmdSrtOut').value.trim();
    if (srt) copyAny('SRT Subtitles', srt);
    else toast('Abhi captions empty hain.');
  });
  bind('cmdGoPostBtn', () => goTab('publish'));
  bind('cmdJumpVaultBtn', () => {
    goTab('publish');
    const c = document.getElementById('directVaultCard');
    if (c) c.scrollIntoView({ behavior: 'smooth' });
  });

  bind('presetV8Btn', () => {
    const t = document.getElementById('cloudTopic'); if (t) t.value = 'PRESET:v8_morning_3hrs';
    const c = document.getElementById('cloudCta'); if (c) c.value = 'AGENT';
    const m = document.getElementById('cloudMode'); if (m) m.value = 'topic_to_video';
    toast('Talking V8 preset loaded!');
  });
  bind('presetV7Btn', () => {
    const t = document.getElementById('cloudTopic'); if (t) t.value = 'PRESET:v7_dailylife_biz';
    const c = document.getElementById('cloudCta'); if (c) c.value = 'ASSISTANT';
    const m = document.getElementById('cloudMode'); if (m) m.value = 'topic_to_video';
    toast('Talking V7 preset loaded!');
  });
  bind('cloudStartBtn', () => {
    saveDirectVault();
    const tok = (settings.dcGhToken || '').trim();
    const topic = (document.getElementById('cloudTopic')?.value || '').trim();
    if (!tok) { toast('Pehle Advanced Vault mein GitHub PAT save karo!'); goTab('publish'); return; }
    if (!topic) { toast('Pehle 1-Command topic likho ya preset chuno!'); return; }
    if (!native || !native.dispatchCloudRender) { toast('Cloud dispatch works inside APK v5.1.'); return; }
    const inputs = {
      mode: document.getElementById('cloudMode').value || 'topic_to_video',
      topic,
      source_video_url: (document.getElementById('cloudSrcUrl')?.value || '').trim(),
      aspect: document.getElementById('cloudAspect').value || '9x16',
      speed: (document.getElementById('cloudSpeed')?.value || '1.45').trim(),
      cta_keyword: (document.getElementById('cloudCta')?.value || 'AGENT').trim()
    };
    document.getElementById('cloudStatusLine').textContent = 'Triggering 30fps Talking Creator Cloud Render...';
    native.dispatchCloudRender(tok, settings.dcGhRepo || '', JSON.stringify(inputs));
  });
  bind('cloudPollBtn', () => {
    if (!settings.dcGhToken) { toast('GitHub PAT save karo!'); return; }
    if (native && native.pollCloudRender) native.pollCloudRender(settings.dcGhToken, settings.dcGhRepo || '');
  });
  bind('cloudOpenReleaseBtn', () => {
    if (lastCloudReleaseUrl) openExternal(lastCloudReleaseUrl);
    else toast('Abhi koi completed release link nahi mila — Check Status dabao.');
  });

  bind('directYtPubBtn', () => {
    saveDirectVault();
    if (!settings.dcYtToken) { toast('YouTube OAuth Bearer Token (ya29...) save karo!'); return; }
    if (!native || !native.uploadVideoDirectYouTube) { toast('Direct YT upload works inside APK v5.1.'); return; }
    const title = document.getElementById('postTitle').value.trim();
    const desc = document.getElementById('postCaption').value.trim();
    const tags = document.getElementById('postTags').value.trim();
    const priv = document.getElementById('autoPubPrivacy').value || 'private';
    native.uploadVideoDirectYouTube(settings.dcYtToken, title, desc, tags, priv, '28');
  });
  bind('directIgPubBtn', () => {
    saveDirectVault();
    if (!settings.dcMetaToken || !settings.dcIgId) { toast('Meta Token + IG User ID save karo!'); return; }
    if (!native || !native.publishInstagramDirect) { toast('Direct IG publish works inside APK v5.1.'); return; }
    const vUrl = document.getElementById('publicVideoUrl').value.trim();
    const cUrl = document.getElementById('publicThumbUrl').value.trim();
    const cap = document.getElementById('postCaption').value.trim();
    native.publishInstagramDirect(settings.dcMetaToken, settings.dcIgId, vUrl, cUrl, cap);
  });
  bind('directFbPubBtn', () => {
    saveDirectVault();
    if (!settings.dcMetaToken || !settings.dcFbPageId) { toast('Meta Token + Facebook Page ID save karo!'); return; }
    if (!native || !native.publishFacebookDirect) { toast('Direct FB publish works inside APK v5.1.'); return; }
    const vUrl = document.getElementById('publicVideoUrl').value.trim();
    const title = document.getElementById('postTitle').value.trim();
    const cap = document.getElementById('postCaption').value.trim();
    native.publishFacebookDirect(settings.dcMetaToken, settings.dcFbPageId, vUrl, title, cap);
  });

  // Init
  renderLedger();
  renderSocialHub();
  renderQueueTargets();
  renderThumb();
  refreshDeviceInfo();
  loadDirectVaultUI();
  updateBrainBadge();
  renderDiagReport();
  if (activeDownloadId) pollDownload();
})();
