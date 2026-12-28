import { BRAND_CONTEXT } from './agents.js?v=20261228a';

function pickLocalSpeakers(text, agents, targetId) {
  const lower = text.toLowerCase();
  if (targetId && targetId !== 'all') {
    const direct = agents.find(a => a.id === targetId);
    return direct ? [direct] : [agents[0]];
  }
  if (/\b(sab|sabhi|all|everyone|roll\s*call|intro|team)\b/.test(lower)) {
    return agents.filter(a => ['head', 'zinko', 'katha', 'rango', 'synco', 'numo'].includes(a.id));
  }
  const scored = agents
    .filter(a => a.id !== 'head')
    .map(a => {
      let score = 0;
      for (const kw of (a.keywords || [])) {
        if (lower.includes(kw)) score += kw === a.id ? 4 : 2;
      }
      return { agent: a, score };
    })
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(x => x.agent);

  if (!scored.length) {
    return [
      agents.find(a => a.id === 'head'),
      agents.find(a => a.id === 'katha'),
      agents.find(a => a.id === 'sutra')
    ].filter(Boolean);
  }
  return scored;
}

function localReplyFor(agent, userText) {
  const q = userText.toLowerCase();
  const replies = {
    head: () => {
      if (/hello|hi|namaste|hey/.test(q)) return 'Hello Boss! Poori team line par hai. Batao pehle aaj ki Reel approve karni hai ya kisi ek agent se alag kaam lena hai?';
      if (/post|upload|publish/.test(q)) return 'Drafts safe hain Boss — kuch bhi auto-post nahi hua. Instagram aur YouTube privacy (unlisted/public) confirm karte hi aage badhenge.';
      if (/plan|priority|aaj/.test(q)) return 'Chaliye smart plan banate hain — main Sutra aur Katha ko bula raha hoon taaki kaam crisp aur practical rahe.';
      return `Samajh gaya Boss: "${userText.slice(0, 70)}". Team se crisp input le kar hi final faisla aap par chhodenge.`;
    },
    zinko: () => {
      if (/hello|hi|hey/.test(q)) return 'Hii Boss! Zinko hazir hai — Instagram aicreatorxofficial par 85 posts live hain. Koi comments paste karo, turant sort kar dunga!';
      if (/link|dm/.test(q)) return 'Bio mein link fktr.in/tZZ29V2 dikha hai, par jab tak aap confirm nahi karoge main kisi DM draft mein use lock nahi karunga.';
      return 'Instagram comments aur DMs ke liye main ready hoon Boss! Bas raw comments aur approved guide link de do — bina OK ke kuch send nahi hoga.';
    },
    numo: () => {
      if (/hello|hi|hey/.test(q)) return 'Hello Boss. Numo reporting — seedha numbers aur fair comparisons, bina andaze ke.';
      if (/facebook|fb/.test(q)) return 'Facebook Page abhi connect hona baaki hai. Connect hote hi main equal timeframe ke views aur shares compare karke sirf ek next test dunga.';
      return 'Exact comparison ke liye dono Reels ke same time period (jaise pehle 24 ghante) ke views aur shares bhej do Boss.';
    },
    rango: () => {
      if (/hello|hi|hey/.test(q)) return 'Hey Boss! Rango ready hai — bol do kaunsa naya cover chamkana hai!';
      return '9:16 cover concept ke liye topic bolo Boss — main 3 punchy 2-to-5 word titles aur clean dark-navy layout turant bana dunga. Zero unasked logo ya emoji!';
    },
    synco: () => {
      if (/hello|hi|hey/.test(q)) return 'Yo Boss! Synco desk par hai. 30 second ka MP4 draft ready hai — bas audio choice bata do!';
      return 'Edit timeline ready hai Boss. Agar aap apna Hinglish voiceover doge toh main har shot ko audio-verified sync mein check karunga.';
    },
    katha: () => {
      if (/hello|hi|hey/.test(q)) return 'Namaste Boss! Katha ready hai — ek idea do, 3 scroll-stopping hooks abhi nikal deti hoon!';
      if (/idea|hook|reel|topic/.test(q)) return 'Hook try karo: "Ek AI se sab kuch puchhne ki galti band karo — maine 12 specialists bana liye!" 30 seconds mein creator + daily roles dikhao, CTA: comment AI.';
      return 'Aaj ki Reel script mein koi fake stat nahi hai Boss. Topic thoda aur specific batao toh 3 fresh opening hooks bana deta hoon!';
    },
    aaroh: () => {
      if (/hello|hi|hey/.test(q)) return 'Hello Boss! Aaroh here — AICreatorX YouTube channel (29 videos, 1,881 views) full tracking mein hai.';
      if (/kids/.test(q)) return 'Kids World alag channel rahega Boss — AI-tech video wahan post nahi karenge. Bas uska Google account connect karna baaki hai.';
      return 'Honest YouTube Shorts title ready hai: "Ek AI Se 12 Custom Agents Ki Team Kaise Banayi". Upload se pehle privacy bata dena — unlisted safest hai.';
    },
    khojo: () => {
      if (/hello|hi|hey/.test(q)) return 'Hello Boss! Khojo reporting — har claim verify karke hi table banata hoon.';
      return 'Fact check note: Snapchat aur ShareChat par Zapier se direct video posting nahi hoti, aur X video uploader nahi mila. Jo confirm na ho use main unknown hi rakhta hoon.';
    },
    sutra: () => {
      if (/hello|hi|hey/.test(q)) return 'Hi Boss! Sutra ready hai — shaant, realistic schedule bina overbooking ke.';
      return 'Aaj ki Top 3 priorities: 1) AI Reel final review & VO decision, 2) Facebook Page connect check, 3) Kids World account confirm. Free time slots batao toh time-block kar dunga!';
    },
    niti: () => {
      if (/hello|hi|hey/.test(q)) return 'Namaste Boss! Niti standing by — brand deals aur client replies ke liye sharp, polite drafts ready.';
      return 'Koi bhi quote bhejne se pehle mujhe apna approved rate card aur deliverables rule bata do Boss — main confirmation bina commit nahi karungi.';
    },
    bodhi: () => 'Namaste Boss! Apne notes ya chapter text bhej do — main ek-ek karke 5 sawaal puchhunga aur exact note line se feedback dunga.',
    tarka: () => 'Hey Boss! Code review ya bug hunt ke liye ready hoon — read-only scan karke exact line aur clean fix snippet dunga.',
    sikka: () => 'Hi Boss! Bas apne INR expenses bhej do (chai, tools, travel, ads) — exact total aur ek chhota saving tip ready hai. Zero OTP ya PIN kabhi nahi!'
  };

  if (replies[agent.id]) return replies[agent.id]();
  return `Hey Boss, main ${agent.name} (${agent.role}) hoon. "${userText.slice(0, 50)}" samajh gaya — Settings mein Gemini ya OpenAI key jodte hi main aur deeply respond karunga!`;
}

function extractJsonArray(raw) {
  const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && Array.isArray(parsed.turns)) return parsed.turns;
  } catch {
    const match = cleaned.match(/\[[\s\S]*\]/);
    if (match) {
      try { return JSON.parse(match[0]); } catch {}
    }
  }
  return null;
}

function buildSystemPrompt(agents, targetId) {
  const rosterDesc = agents
    .map(a => `- id="${a.id}" | Name: ${a.name} (${a.role}) | Vibe: ${a.personaPrompt || a.vibe}`)
    .join('\n');
  const ruleLine = targetId && targetId !== 'all'
    ? `ONLY speaker "${targetId}" should answer this turn (return a 1-item array).`
    : `Choose 1 to 3 MOST relevant speakers from the roster to reply naturally one after another like real Indian teammates on a live voice call (they can briefly react to each other). If the user greets everyone ("sab hello bolo"), pick 5-6 varied teammates with crisp 1-line greetings.`;

  return `You are running a live multi-voice AI roundtable meeting for AI CreatorX.
${BRAND_CONTEXT}

Roster:
${rosterDesc}

${ruleLine}

CRITICAL OUTPUT FORMAT:
Return ONLY a valid JSON array (no markdown outside JSON), where each item is:
{ "speaker": "<exact id from roster>", "text": "<natural, warm, human-like spoken Hinglish in 1-2 crisp sentences, easy to read aloud by TTS, no markdown symbols, no emojis>" }`;
}

export async function generateTeamReplies({ userText, agents, targetId, history, settings }) {
  const provider = settings.brainProvider || 'local';
  const apiKey = (settings.brainApiKey || '').trim();

  if (provider === 'local' || !apiKey) {
    const picked = pickLocalSpeakers(userText, agents, targetId);
    return picked.map(a => ({
      speaker: a.id,
      text: localReplyFor(a, userText)
    }));
  }

  const sysPrompt = buildSystemPrompt(agents, targetId);
  const recent = history.slice(-10).map(m => ({
    role: m.isUser ? 'user' : 'assistant',
    content: m.isUser ? m.text : `[${m.speakerName}]: ${m.text}`
  }));

  if (provider === 'gemini') {
    const model = (settings.brainModel || 'gemini-2.5-flash').trim();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const contents = [
      ...recent.map(r => ({
        role: r.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: r.content }]
      })),
      { role: 'user', parts: [{ text: userText }] }
    ];
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: sysPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.75,
          responseMimeType: 'application/json'
        }
      })
    });
    if (!res.ok) {
      const errTxt = await res.text();
      throw new Error(`Gemini error (${res.status}): ${errTxt.slice(0, 140)}`);
    }
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const turns = extractJsonArray(raw);
    if (!turns || !turns.length) throw new Error('Gemini returned unexpected format.');
    return sanitizeTurns(turns, agents);
  }

  if (provider === 'openai') {
    const model = (settings.brainModel || 'gpt-4o-mini').trim();
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        temperature: 0.75,
        messages: [
          { role: 'system', content: sysPrompt },
          ...recent,
          { role: 'user', content: userText }
        ]
      })
    });
    if (!res.ok) {
      const errTxt = await res.text();
      throw new Error(`OpenAI error (${res.status}): ${errTxt.slice(0, 140)}`);
    }
    const data = await res.json();
    const raw = data?.choices?.[0]?.message?.content || '';
    const turns = extractJsonArray(raw);
    if (!turns || !turns.length) throw new Error('OpenAI returned unexpected format.');
    return sanitizeTurns(turns, agents);
  }

  return [{ speaker: 'head', text: localReplyFor(agents[0], userText) }];
}

function sanitizeTurns(turns, agents) {
  const valid = new Set(agents.map(a => a.id));
  return turns
    .filter(t => t && typeof t.text === 'string' && t.text.trim())
    .map(t => ({
      speaker: valid.has(t.speaker) ? t.speaker : 'head',
      text: t.text.replace(/[*_`#]/g, '').trim()
    }));
}
