import { loadAllAgents, saveCustomAgent, OPENAI_VOICES, ROLL_CALL_SCRIPT } from './agents.js';
import { generateTeamReplies } from './ai-brain.js';
import { VoiceEngine } from './voice-engine.js';

const SETTINGS_KEY = 'cx_voice_studio_settings_v1';
const defaultSettings = () => ({
  brainProvider: 'local',
  brainApiKey: '',
  brainModel: 'gemini-2.5-flash',
  voiceProvider: 'browser',
  voiceApiKey: '',
  voiceModel: 'gpt-4o-mini-tts',
  voiceMap: {}
});

function loadSettings() {
  try {
    return { ...defaultSettings(), ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
  } catch {
    return defaultSettings();
  }
}

let settings = loadSettings();
let agents = loadAllAgents();
let targetId = 'all';
let history = [];
let currentLevel = 0;
let recognition = null;
let isListening = false;

// DOM refs
const els = {
  modeIndicator: document.getElementById('modeIndicator'),
  stageAvatarWrap: document.getElementById('stageAvatarWrap'),
  stageAvatarImg: document.getElementById('stageAvatarImg'),
  stageAvatarFallback: document.getElementById('stageAvatarFallback'),
  stageSpeakerName: document.getElementById('stageSpeakerName'),
  stageRoleTag: document.getElementById('stageRoleTag'),
  stageVibe: document.getElementById('stageVibe'),
  stageCaption: document.getElementById('stageCaption'),
  waveformCanvas: document.getElementById('waveformCanvas'),
  rollCallBtn: document.getElementById('rollCallBtn'),
  skipBtn: document.getElementById('skipBtn'),
  stopAudioBtn: document.getElementById('stopAudioBtn'),
  handsFreeToggle: document.getElementById('handsFreeToggle'),
  addressAllBtn: document.getElementById('addressAllBtn'),
  rosterGrid: document.getElementById('rosterGrid'),
  targetLabel: document.getElementById('targetLabel'),
  micLangSelect: document.getElementById('micLangSelect'),
  transcript: document.getElementById('transcript'),
  composerForm: document.getElementById('composerForm'),
  micBtn: document.getElementById('micBtn'),
  micHint: document.getElementById('micHint'),
  messageInput: document.getElementById('messageInput'),
  sendBtn: document.getElementById('sendBtn'),
  exportBtn: document.getElementById('exportBtn'),
  clearBtn: document.getElementById('clearBtn'),
  settingsBtn: document.getElementById('settingsBtn'),
  settingsModal: document.getElementById('settingsModal'),
  closeSettingsBtn: document.getElementById('closeSettingsBtn'),
  saveSettingsBtn: document.getElementById('saveSettingsBtn'),
  resetSettingsBtn: document.getElementById('resetSettingsBtn'),
  brainProvider: document.getElementById('brainProvider'),
  brainApiKey: document.getElementById('brainApiKey'),
  brainModel: document.getElementById('brainModel'),
  voiceProvider: document.getElementById('voiceProvider'),
  voiceApiKey: document.getElementById('voiceApiKey'),
  voiceModel: document.getElementById('voiceModel'),
  agentVoiceList: document.getElementById('agentVoiceList'),
  addAgentBtn: document.getElementById('addAgentBtn'),
  toast: document.getElementById('toast')
};

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(window._cxToast);
  window._cxToast = setTimeout(() => els.toast.classList.add('hidden'), 2400);
}

const voiceEngine = new VoiceEngine({
  onSpeakingChange: (agent, text) => {
    els.skipBtn.disabled = !agent;
    document.querySelectorAll('.roster-tile').forEach(el => {
      el.classList.toggle('is-speaking', agent && el.dataset.agentId === agent.id);
    });
    if (agent) {
      els.stageAvatarWrap.classList.add('is-speaking');
      setStage(agent, text);
    } else {
      els.stageAvatarWrap.classList.remove('is-speaking');
    }
  },
  onAudioLevel: (lvl) => {
    currentLevel = lvl;
  },
  onStatus: (msg) => showToast(msg)
});

function setStage(agent, text) {
  if (!agent) return;
  els.stageSpeakerName.textContent = agent.name;
  els.stageRoleTag.textContent = agent.role;
  els.stageVibe.textContent = agent.vibe;
  if (text) els.stageCaption.textContent = `"${text}"`;
  if (agent.avatar) {
    els.stageAvatarImg.src = agent.avatar;
    els.stageAvatarImg.alt = agent.name;
    els.stageAvatarImg.style.display = 'block';
    els.stageAvatarFallback.style.display = 'none';
    els.stageAvatarImg.onerror = () => {
      els.stageAvatarImg.style.display = 'none';
      els.stageAvatarFallback.style.display = 'flex';
      els.stageAvatarFallback.textContent = agent.badge || agent.name.slice(0, 2).toUpperCase();
    };
  } else {
    els.stageAvatarImg.style.display = 'none';
    els.stageAvatarFallback.style.display = 'flex';
    els.stageAvatarFallback.textContent = agent.badge || 'HQ';
  }
}

function updateModeChip() {
  const bMap = { local: 'Local Brain', gemini: 'Gemini Live', openai: 'OpenAI Brain' };
  const vMap = { browser: 'Browser Voice', openai: 'OpenAI TTS', elevenlabs: 'ElevenLabs Hindi' };
  els.modeIndicator.textContent = `${bMap[settings.brainProvider] || 'Local'} · ${vMap[settings.voiceProvider] || 'Browser Voice'}`;
}

function renderRoster() {
  els.rosterGrid.innerHTML = agents.filter(a => a.id !== 'head').map(a => `
    <button type="button" class="roster-tile ${targetId === a.id ? 'is-targeted' : ''}" data-agent-id="${a.id}">
      <div class="roster-avatar">
        ${a.avatar ? `<img src="${a.avatar}" alt="${a.name}" loading="lazy" onerror="this.remove();" />` : `<span>${a.badge}</span>`}
      </div>
      <span class="roster-name">${a.name}</span>
      <span class="roster-role">${a.role}</span>
    </button>
  `).join('');

  els.rosterGrid.querySelectorAll('.roster-tile').forEach(btn => {
    btn.addEventListener('click', () => {
      targetId = btn.dataset.agentId;
      const a = agents.find(x => x.id === targetId);
      els.addressAllBtn.classList.remove('active');
      els.targetLabel.textContent = a ? `Speaking to: ${a.name} (${a.role})` : 'Speaking to: Full Squad';
      renderRoster();
      if (a) setStage(a, `Haan Boss, bolo — main ${a.name} sun raha hoon!`);
    });
  });
}

function addMessage({ speakerId, speakerName, role, avatar, badge, text, isUser = false }) {
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  history.push({ speakerId, speakerName, role, text, isUser, time });
  const row = document.createElement('div');
  row.className = `msg ${isUser ? 'is-user' : ''}`;
  const avHtml = isUser
    ? 'YOU'
    : avatar
      ? `<img src="${avatar}" alt="${speakerName}" onerror="this.parentElement.textContent='${badge || 'AI'}';" />`
      : (badge || 'HQ');

  row.innerHTML = `
    <div class="msg-avatar">${avHtml}</div>
    <div class="msg-body">
      <div class="msg-head">
        <span class="msg-name">${speakerName}</span>
        <span class="msg-role">${role}</span>
      </div>
      <p class="msg-text"></p>
      <div class="msg-foot">
        <span>${time}</span>
        ${!isUser ? `<button type="button" class="msg-play">Replay voice</button>` : ''}
      </div>
    </div>
  `;
  row.querySelector('.msg-text').textContent = text;
  if (!isUser) {
    row.querySelector('.msg-play').addEventListener('click', () => {
      voiceEngine.enqueue([{ speaker: speakerId, text }], settings, agents);
    });
  }
  els.transcript.appendChild(row);
  els.transcript.scrollTop = els.transcript.scrollHeight;
}

async function handleUserMessage(rawText) {
  const text = rawText.trim();
  if (!text) return;
  els.messageInput.value = '';
  addMessage({ speakerId: 'user', speakerName: 'Boss (You)', role: 'AI CreatorX', text, isUser: true });
  els.sendBtn.disabled = true;
  els.micHint.textContent = 'Team is thinking...';

  try {
    const turns = await generateTeamReplies({
      userText: text,
      agents,
      targetId,
      history,
      settings
    });
    for (const turn of turns) {
      const a = agents.find(x => x.id === turn.speaker) || agents[0];
      addMessage({
        speakerId: a.id,
        speakerName: a.name,
        role: a.role,
        avatar: a.avatar,
        badge: a.badge,
        text: turn.text
      });
    }
    voiceEngine.enqueue(turns, settings, agents, () => {
      if (els.handsFreeToggle.checked) {
        startMic();
      }
    });
  } catch (err) {
    showToast(err.message);
    addMessage({
      speakerId: 'head',
      speakerName: 'Head',
      role: 'Meeting Host',
      badge: 'HQ',
      text: `Boss, API call mein issue aaya (${err.message}). Settings check karo ya Local Brain mode use karo.`
    });
  } finally {
    els.sendBtn.disabled = false;
    els.micHint.textContent = 'Tap mic to speak';
  }
}

// Microphone (Web Speech API)
function startMic() {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    showToast('Is browser mein mic recognition supported nahi hai — Chrome/Edge use karo.');
    return;
  }
  voiceEngine.stop();
  if (isListening && recognition) {
    recognition.stop();
    return;
  }
  recognition = new SpeechRec();
  recognition.lang = els.micLangSelect.value || 'hi-IN';
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let finalText = '';
  recognition.onstart = () => {
    isListening = true;
    els.micBtn.classList.add('is-listening');
    els.micHint.textContent = 'Sun raha hoon... boliye!';
  };
  recognition.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const chunk = e.results[i][0].transcript;
      if (e.results[i].isFinal) finalText += chunk + ' ';
      else interim += chunk;
    }
    els.messageInput.value = (finalText + interim).trim();
  };
  recognition.onerror = (e) => {
    showToast(`Mic error: ${e.error}`);
  };
  recognition.onend = () => {
    isListening = false;
    els.micBtn.classList.remove('is-listening');
    els.micHint.textContent = 'Tap mic to speak';
    if (finalText.trim()) {
      handleUserMessage(finalText.trim());
    }
  };
  recognition.start();
}

// Canvas waveform renderer
const wCtx = els.waveformCanvas.getContext('2d');
let phase = 0;
function drawWave() {
  const w = els.waveformCanvas.width;
  const h = els.waveformCanvas.height;
  wCtx.clearRect(0, 0, w, h);
  const bars = 34;
  const step = w / bars;
  phase += 0.12;
  for (let i = 0; i < bars; i++) {
    const center = 1 - Math.abs((i - bars / 2) / (bars / 2));
    const amp = currentLevel > 0.02
      ? Math.max(4, (0.25 + 0.75 * center) * (h * 0.85) * currentLevel * (0.65 + 0.35 * Math.sin(phase + i * 0.55)))
      : 4 + 2 * Math.sin(phase * 0.4 + i * 0.4);
    wCtx.fillStyle = currentLevel > 0.02 ? '#34c77b' : 'rgba(255,255,255,0.22)';
    const x = i * step + step * 0.25;
    const bw = Math.max(3, step * 0.5);
    const y = (h - amp) / 2;
    wCtx.beginPath();
    wCtx.roundRect(x, y, bw, amp, 3);
    wCtx.fill();
  }
  requestAnimationFrame(drawWave);
}
drawWave();

// Settings Modal
function renderVoiceSettingsList() {
  const vp = els.voiceProvider.value;
  els.agentVoiceList.innerHTML = agents.map(a => {
    const mapped = settings.voiceMap?.[a.id] || {};
    let control = '';
    if (vp === 'openai') {
      control = `<select data-vid="${a.id}" data-vfield="openaiVoice">
        ${OPENAI_VOICES.map(v => `<option value="${v}" ${(mapped.openaiVoice || a.openaiVoice) === v ? 'selected' : ''}>${v}</option>`).join('')}
      </select>`;
    } else if (vp === 'elevenlabs') {
      control = `<input type="text" data-vid="${a.id}" data-vfield="elevenVoiceId" value="${mapped.elevenVoiceId || a.elevenVoiceId || ''}" placeholder="Paste ElevenLabs Voice ID..." />`;
    } else {
      const pitch = mapped.pitch ?? a.browserPitch ?? 1;
      const rate = mapped.rate ?? a.browserRate ?? 1;
      control = `<span style="font-size:0.74rem;color:var(--text-muted)">Pitch ${pitch} · Rate ${rate}</span>`;
    }
    return `
      <div class="voice-row">
        <div>
          <div class="voice-row-name">${a.name}</div>
          <div class="voice-row-role">${a.role}</div>
        </div>
        <div>${control}</div>
        <button type="button" class="btn btn-ghost" data-test-voice="${a.id}">Test</button>
      </div>
    `;
  }).join('');

  els.agentVoiceList.querySelectorAll('[data-test-voice]').forEach(btn => {
    btn.addEventListener('click', () => {
      const a = agents.find(x => x.id === btn.dataset.testVoice);
      if (!a) return;
      const temp = gatherSettingsFromModal();
      voiceEngine.enqueue([{ speaker: a.id, text: `Hello Boss! Main ${a.name} hoon, ${a.role} ke liye ready!` }], temp, agents);
    });
  });
}

function gatherSettingsFromModal() {
  const voiceMap = { ...(settings.voiceMap || {}) };
  els.agentVoiceList.querySelectorAll('[data-vid]').forEach(el => {
    const id = el.dataset.vid;
    const field = el.dataset.vfield;
    voiceMap[id] = { ...(voiceMap[id] || {}), [field]: el.value.trim() };
  });
  return {
    brainProvider: els.brainProvider.value,
    brainApiKey: els.brainApiKey.value.trim(),
    brainModel: els.brainModel.value.trim(),
    voiceProvider: els.voiceProvider.value,
    voiceApiKey: els.voiceApiKey.value.trim(),
    voiceModel: els.voiceModel.value.trim(),
    voiceMap
  };
}

function openSettings() {
  els.brainProvider.value = settings.brainProvider;
  els.brainApiKey.value = settings.brainApiKey;
  els.brainModel.value = settings.brainModel || (settings.brainProvider === 'openai' ? 'gpt-4o-mini' : 'gemini-2.5-flash');
  els.voiceProvider.value = settings.voiceProvider;
  els.voiceApiKey.value = settings.voiceApiKey;
  els.voiceModel.value = settings.voiceModel || (settings.voiceProvider === 'elevenlabs' ? 'eleven_multilingual_v2' : 'gpt-4o-mini-tts');
  renderVoiceSettingsList();
  els.settingsModal.classList.remove('hidden');
}

// Event bindings
els.composerForm.addEventListener('submit', (e) => {
  e.preventDefault();
  handleUserMessage(els.messageInput.value);
});
els.micBtn.addEventListener('click', startMic);
els.rollCallBtn.addEventListener('click', () => {
  ROLL_CALL_SCRIPT.forEach(item => {
    const a = agents.find(x => x.id === item.speaker) || agents[0];
    addMessage({ speakerId: a.id, speakerName: a.name, role: a.role, avatar: a.avatar, badge: a.badge, text: item.text });
  });
  voiceEngine.enqueue(ROLL_CALL_SCRIPT, settings, agents, () => {
    if (els.handsFreeToggle.checked) startMic();
  });
});
els.skipBtn.addEventListener('click', () => voiceEngine.skip(settings, agents));
els.stopAudioBtn.addEventListener('click', () => voiceEngine.stop());
els.addressAllBtn.addEventListener('click', () => {
  targetId = 'all';
  els.addressAllBtn.classList.add('active');
  els.targetLabel.textContent = 'Speaking to: Full Squad (Smart Route)';
  renderRoster();
});
document.querySelectorAll('.chip-btn').forEach(btn => {
  btn.addEventListener('click', () => handleUserMessage(btn.dataset.prompt));
});
els.clearBtn.addEventListener('click', () => {
  voiceEngine.stop();
  history = [];
  els.transcript.innerHTML = '';
  addMessage({
    speakerId: 'head', speakerName: 'Head', role: 'Meeting Host', badge: 'HQ',
    text: 'Fresh meeting start! Mic dabao ya type karo Boss.'
  });
});
els.exportBtn.addEventListener('click', () => {
  const md = `# AI CreatorX Meeting Notes\n\n` + history.map(m => `**${m.speakerName}** (${m.role}, ${m.time}): ${m.text}`).join('\n\n');
  const blob = new Blob([md], { type: 'text/markdown' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `ai-creatorx-meeting-${new Date().toISOString().slice(0, 10)}.md`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('Meeting notes exported!');
});
els.settingsBtn.addEventListener('click', openSettings);
els.closeSettingsBtn.addEventListener('click', () => els.settingsModal.classList.add('hidden'));
els.settingsModal.addEventListener('click', (e) => {
  if (e.target === els.settingsModal) els.settingsModal.classList.add('hidden');
});
els.brainProvider.addEventListener('change', () => {
  els.brainModel.value = els.brainProvider.value === 'openai' ? 'gpt-4o-mini' : 'gemini-2.5-flash';
});
els.voiceProvider.addEventListener('change', () => {
  els.voiceModel.value = els.voiceProvider.value === 'elevenlabs' ? 'eleven_multilingual_v2' : 'gpt-4o-mini-tts';
  renderVoiceSettingsList();
});
els.saveSettingsBtn.addEventListener('click', () => {
  settings = gatherSettingsFromModal();
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  updateModeChip();
  els.settingsModal.classList.add('hidden');
  showToast('Settings saved locally!');
});
els.resetSettingsBtn.addEventListener('click', () => {
  localStorage.removeItem(SETTINGS_KEY);
  settings = defaultSettings();
  updateModeChip();
  openSettings();
  showToast('Defaults restored.');
});
document.querySelectorAll('.modal-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.modal-tab').forEach(t => t.classList.toggle('active', t === tab));
    ['brain', 'voices', 'custom'].forEach(k => {
      document.getElementById(`mtab-${k}`).classList.toggle('hidden', k !== tab.dataset.mtab);
    });
  });
});
els.addAgentBtn.addEventListener('click', () => {
  const name = document.getElementById('newAgentName').value.trim();
  const role = document.getElementById('newAgentRole').value.trim();
  const vibe = document.getElementById('newAgentVibe').value.trim() || 'Helpful, concise Hinglish teammate.';
  const rule = document.getElementById('newAgentRule').value.trim() || 'Draft only. Never auto-publish.';
  if (!name || !role) {
    showToast('Name aur Role dono required hain.');
    return;
  }
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const newAgent = {
    id, name, role,
    badge: name.slice(0, 2).toUpperCase(),
    avatar: '',
    vibe,
    personaPrompt: `You are ${name} (${role}). Vibe: ${vibe}. Rule: ${rule}. Speak natural Hinglish in 1-2 short sentences.`,
    openaiVoice: 'alloy',
    elevenVoiceId: '',
    browserPitch: 1.04,
    browserRate: 1.0,
    keywords: [id, name.toLowerCase(), role.toLowerCase()]
  };
  saveCustomAgent(newAgent);
  agents = loadAllAgents();
  renderRoster();
  renderVoiceSettingsList();
  document.getElementById('newAgentName').value = '';
  document.getElementById('newAgentRole').value = '';
  document.getElementById('newAgentVibe').value = '';
  document.getElementById('newAgentRule').value = '';
  showToast(`${name} added to squad!`);
});

// Init
updateModeChip();
renderRoster();
setStage(agents[0], 'Namaste Boss! Meeting room ready hai. Mic dabao ya type karo — poora squad aapki baat sun raha hai.');
addMessage({
  speakerId: 'head',
  speakerName: 'Head',
  role: 'Meeting Host',
  badge: 'HQ',
  text: 'Welcome Boss! Start Roll Call dabakar sabka intro suno, ya Mic dabakar seedha Hinglish mein baat karo. Real smart replies + alag Hindi voices ke liye "Voice & AI Settings" mein apni API key add kar sakte ho.'
});
