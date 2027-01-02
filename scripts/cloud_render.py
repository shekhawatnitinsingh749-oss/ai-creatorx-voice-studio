#!/usr/bin/env python3
"""AI CreatorX Cloud Auto-Caption & 30fps Talking-Avatar Render Pipeline.

Modes (works with origin/main .github/workflows/cloud-render-pipeline.yml — NO workflow edit needed):
  1. topic_to_video with TOPIC="PRESET:v8_morning_3hrs" or "PRESET:v7_dailylife_biz"
     -> Full 30fps Talking Red & Orange Anime Creator + Live Business Growth & Client Reply Demo
  2. topic_to_video with any freeform TOPIC
     -> LLM (Gemini/OpenAI if key set) or Hindi script + Talking Red & Orange Anime Creator + Live Cards
  3. caption_existing with SOURCE_VIDEO_URL
     -> faster-whisper auto-transcript + .srt + burnt-in subtitles + Hook/Title/SEO + covers
"""
import asyncio
import json
import math
import os
import random
import shutil
import struct
import subprocess
import wave
from pathlib import Path

import requests
from PIL import Image, ImageDraw, ImageFilter, ImageFont

REPO_ROOT = Path(__file__).resolve().parent.parent
BRAND_DIR = REPO_ROOT / "assets" / "brand-kit"
OUT = Path("cloud_out")
WORK = Path("cloud_work")
OUT.mkdir(parents=True, exist_ok=True)
WORK.mkdir(parents=True, exist_ok=True)

MODE = os.environ.get("MODE", "topic_to_video").strip()
TOPIC = os.environ.get("TOPIC", "AI CreatorX Personal AI Assistant").strip()
SRC_URL = os.environ.get("SOURCE_VIDEO_URL", "").strip()
ASPECT = os.environ.get("ASPECT", "9x16").strip()
SPEED = float(os.environ.get("SPEED", "1.45") or "1.45")
CTA_KW = (os.environ.get("CTA_KEYWORD", "AGENT") or "AGENT").strip().upper()
GEMINI_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
OPENAI_KEY = os.environ.get("OPENAI_API_KEY", "").strip()

FONT_BOLD = "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf"
FONT_REG = "/usr/share/fonts/truetype/freefont/FreeSans.ttf"
FPS = 30

PRESETS = {
    "v7_dailylife_biz": {
        "slug": "ai-creatorx-v7-dailylife-assistant",
        "title": "दैनिक जीवन में AI Agent के 5 फायदे + Personal AI Business Assistant! #Shorts",
        "cta_word": "ASSISTANT",
        "badge_text": "DAILY LIFE + BUSINESS AI",
        "cover_badge": "AI AGENT DEMO",
        "hook_red": "आज भी हर काम खुद ?!",
        "hook_gold": "5 फायदे + 1 AI Team!",
        "hook_sub": "प्लान • खर्च • क्लाइंट रिप्लाई • रील्स • ऐप",
        "typed_cmd": "Aaj ka plan, client reply draft aur Reel ready karo!",
        "biz_title": "दैनिक जीवन + बिज़नेस के 5 फायदे",
        "biz_cards": [
            ("सुबह प्लान + INR खर्च हिसाब", "Time-table, reminders & budget", (255, 122, 54)),
            ("Client Message Smart Draft", "Enquiry replies & follow-up notes", (58, 214, 220)),
            ("1-Cmd Reels + Custom App", "Business assistant & APK setup", (112, 236, 148)),
        ],
        "cover_l1": "DAILY AI",
        "cover_l2": "ASSISTANT!",
        "cover_sub": "5 Fayde • 1.45x Hindi Voice",
        "tags": ["AI CreatorX", "AI Agent", "AI Assistant", "Daily Life AI", "Business Automation", "Hindi Tech", "Shorts"],
        "caption": (
            "दैनिक जीवन में AI Agent के 5 बड़े फायदे + अपना Personal AI Business Assistant सेटअप! 🚀\n\n"
            "✅ सुबह का Time-Table & Reminders\n"
            "✅ दिनभर का INR खर्च और बजट हिसाब\n"
            "✅ Client Messages के स्मार्ट रिप्लाई ड्राफ्ट\n"
            "✅ पढ़ाई / रिसर्च के तुरंत नोट्स और जवाब\n"
            "✅ बिज़नेस के लिए 1-Command Reels, Auto-Captions, Thumbnails & Custom Apps!\n\n"
            "अपना खुद का Personal AI Assistant सेटअप चाहिए?\n"
            "अभी कमेंट में \"ASSISTANT\" लिखिए और AI CreatorX (@aicreaterxofficial) को फ़ॉलो कीजिए! 📩\n\n"
            "#AICreatorX #AIAgents #PersonalAIAssistant #HindiTech #BusinessAutomation #Shorts"
        ),
        "script": (
            "रुकिए! क्या आप आज भी अपने रोज़ के काम और बिज़नेस मैसेज अकेले संभाल रहे हैं? "
            "एक पर्सनल ए-आई एजेंट के पाँच सीधे फायदे देखिए! "
            "पहला, सुबह का टाइम-टेबल और रिमाइंडर सेट करना। दूसरा, दिनभर का खर्च और बजट हिसाब। "
            "तीसरा, पढ़ाई और रिसर्च के तुरंत नोट्स। चौथा, क्लाइंट के मैसेज के स्मार्ट रिप्लाई ड्राफ्ट। "
            "और पाँचवा, आपके बिज़नेस के लिए रील्स, कैप्शन, थंबनेल और कस्टम ऐप सेटअप! "
            "दुकान हो, कोचिंग हो या क्रिएटर चैनल, हमारी टीम आपका पर्सनल ए-आई असिस्टेंट बनाकर देती है। "
            "अभी कमेंट में लिखिए असिस्टेंट, और ए-आई क्रिएटर एक्स को फ़ॉलो ज़रूर कीजिए!"
        ),
    },
    "v8_morning_3hrs": {
        "slug": "ai-creatorx-v8-save-3hrs-agent",
        "title": "हर सुबह 3 घंटे बचाओ! Personal AI Agent for Business, Shops & Creators #Shorts",
        "cta_word": "AGENT",
        "badge_text": "BUSINESS GROWTH AI DEMO",
        "cover_badge": "CREATOR + BUSINESS AI",
        "hook_red": "रोज़ 3 घंटे बर्बाद ?!",
        "hook_gold": "AI Agent से Business बढ़ाओ!",
        "hook_sub": "स्टूडेंट • दुकानदार • क्रिएटर • क्लाइंट डील",
        "typed_cmd": "Client replies draft karo, budget aur aaj ki Reel banao!",
        "biz_title": "रोज़ 3 घंटे बचाओ + बिज़नेस बढ़ाओ",
        "biz_cards": [
            ("Client Enquiry Reply Draft", "Fast polite WhatsApp & DM replies", (255, 122, 54)),
            ("दुकान / बिज़नेस + INR हिसाब", "Daily sales, expense & study notes", (58, 214, 220)),
            ("Reels + Custom AI App Setup", "Script, captions, covers & Android app", (112, 236, 148)),
        ],
        "cover_l1": "3 GHANTE",
        "cover_l2": "ROZ BACHAO!",
        "cover_sub": "Students • Shops • Creators",
        "tags": ["AI CreatorX", "AI Agent", "AI Assistant", "Business Growth", "Daily Productivity", "Hindi Tech", "Shorts"],
        "caption": (
            "सुबह-सुबह अगर आपका टाइम छोटे कामों और रिप्लाई में चला जाता है, तो एक Personal AI Agent हर दिन आपके 2–3 घंटे बचाकर बिज़नेस ग्रो करने में मदद करेगा! 🚀\n\n"
            "✅ Students — Instant Quiz, Revision Notes & Study Plan\n"
            "✅ दुकान / Business — Smart Client Reply Drafts & INR खर्च हिसाब\n"
            "✅ Creators — Script, Auto-Captions, Thumbnails & Posting Queue\n\n"
            "अपने बिज़नेस के लिए Custom AI Agent, Android App या Video Editing सेटअप चाहिए?\n"
            "अभी कमेंट में \"AGENT\" लिखिए और AI CreatorX (@aicreaterxofficial) को फ़ॉलो / सब्सक्राइब कीजिए! 📩\n\n"
            "#AICreatorX #AIAgents #BusinessGrowth #PersonalAIAssistant #HindiTech #Shorts"
        ),
        "script": (
            "सुबह-सुबह अगर आपका टाइम छोटे कामों और क्लाइंट के रिप्लाई में ही निकल जाता है, तो आज का यह डेमो ध्यान से देखिए! "
            "एक पर्सनल ए-आई एजेंट रोज़ आपके कम से कम दो से तीन घंटे बचा सकता है और आपके बिज़नेस की ग्रोथ तेज़ कर सकता है। "
            "देखिए हमारी टीम कैसे काम करती है — कथा वायरल हुक और स्क्रिप्ट लिखती है, सिंको कैप्शन तैयार करता है, "
            "रंगो थंबनेल बनाता है, और ज़िंको व नीति क्लाइंट के मैसेज का स्मार्ट रिप्लाई ड्राफ्ट रेडी रखते हैं! "
            "स्टूडेंट हों, दुकानदार हों या क्रिएटर, हम आपके काम के हिसाब से कस्टम ए-आई असिस्टेंट, एंड्रॉइड ऐप और वीडियो एडिटिंग सेटअप देते हैं। "
            "अपना बिज़नेस बढ़ाना है? अभी कमेंट में लिखिए एजेंट, और ए-आई क्रिएटर एक्स को फ़ॉलो कीजिए!"
        ),
    },
    "v9_focus_ebook": {
        "slug": "ai-creatorx-v9-phone-se-focus-tak",
        "title": "Phone Se Focus Tak E-Book + Custom App & FREE Auto-DM Agent! #Shorts",
        "cta_word": "FOCUS",
        "badge_text": "E-BOOK + APP + FREE AGENT",
        "cover_badge": "E-BOOK + FREE OFFER",
        "hook_red": "फोन ने फोकस छीन लिया ?!",
        "hook_gold": "Phone Se Focus Tak!",
        "hook_sub": "E-Book • Custom E-Book • App • FREE Agent",
        "typed_cmd": "Phone Se Focus Tak e-book + FREE Auto-DM Agent chahiye!",
        "cmd_label": "Viewer / Buyer Message:",
        "cmd_reply_title": "AI CreatorX Team:",
        "cmd_reply_text": "Focus E-Book + FREE Auto-DM offer ready!",
        "cmd_foot": "Like + Comment 'FOCUS' • 1.45x Hindi Voice",
        "stage_title": "AI CREATORX OFFER & SERVICES",
        "stage_agents": [
            ("1. E-Book (Ready)", "Phone Se Focus Tak — Daily Focus Guide", (255, 110, 68), 0.00, 0.22),
            ("2. Custom E-Book", "Aapke topic par bhi bana kar denge", (58, 216, 210), 0.20, 0.44),
            ("3. App + Business", "AI CreatorX Studio • Apps • Editing", (255, 206, 72), 0.42, 0.68),
            ("4. FREE Bonus", "Personal Auto-DM Agent Guide/Setup", (78, 236, 138), 0.64, 0.90),
        ],
        "biz_title": "Aaj Aapko Kya Milega?",
        "biz_cards": [
            ("Phone Se Focus Tak", "Mobile distraction kam, deep focus!", (255, 122, 54)),
            ("Custom E-Book & App", "Apna topic E-Book, AI App & Editing", (58, 214, 220)),
            ("FREE Auto-DM Agent", "Like + Comment 'FOCUS' par setup free!", (112, 236, 148)),
        ],
        "cta_heading": "E-Book + FREE Agent chahiye?",
        "cta_sub": "Video LIKE karo aur Comment likho:",
        "cta_note": "Custom E-Book • AI CreatorX App • Business Setup",
        "cover_l1": "PHONE SE",
        "cover_l2": "FOCUS TAK!",
        "cover_sub": "E-Book • App • FREE Agent",
        "tags": ["AI CreatorX", "Phone Se Focus Tak", "Ebook Hindi", "Auto DM Agent", "Digital Product", "Hindi Tech", "Shorts"],
        "caption": (
            "क्या आपका फोन भी बार-बार आपका फोकस तोड़ देता है? 📱➡️🎯\n\n"
            "पेश है हमारी नई E-Book — \"Phone Se Focus Tak\"! (डिटेल्स और लिंक के लिए कमेंट / DM करें!)\n\n"
            "✅ Phone Se Focus Tak E-Book — रोज़ का फोकस वापस लाने की प्रैक्टिकल गाइड\n"
            "✅ Custom E-Book Service — अगर आपको किसी और टॉपिक पर अपनी E-Book बनवानी है, तो वह भी हम बना कर देते हैं!\n"
            "✅ AI CreatorX Studio App & Business — 1-Tap Social Share, Personal AI Agents, Custom Android Apps & Video Editing\n\n"
            "🎁 SPECIAL FREE OFFER:\n"
            "इस वीडियो को LIKE कीजिए और कमेंट में \"FOCUS\" लिखिए — हम आपको एक Personal Auto-DM Agent Setup/Guide बिल्कुल FREE भेजेंगे! 📩\n\n"
            "Follow @aicreaterxofficial — और अपना Custom Setup / E-Book बनवाने के लिए DM करें!\n\n"
            "#AICreatorX #PhoneSeFocusTak #HindiEbook #DigitalProduct #AutoDMAgent #ProductivityHindi #Shorts"
        ),
        "script": (
            "रुकिए! क्या आपका फोन भी दिनभर आपका ध्यान भटकाता है और काम पूरा नहीं हो पाता? "
            "इसीलिए हमने बनाई है अपनी नई ई-बुक, फोन से फोकस तक! "
            "इसमें आसान तरीके हैं जिससे आप मोबाइल की आदत कम करके रोज़ अपने ज़रूरी काम और पढ़ाई पर पूरा फोकस कर सकते हैं। "
            "और अगर आपको किसी और टॉपिक पर अपनी खुद की कस्टम ई-बुक बनवानी है, तो वह भी हमारी टीम पूरा तैयार करके देती है! "
            "साथ ही हमारा ए-आई क्रिएटर एक्स स्टूडियो ऐप, पर्सनल ए-आई एजेंट्स, कस्टम एंड्रॉइड ऐप और वीडियो एडिटिंग सर्विस भी आपके बिज़नेस के लिए तैयार हैं। "
            "और आज का ख़ास फ्री ऑफ़र — इस वीडियो को लाइक कीजिए और कमेंट में लिखिए फोकस! "
            "आपको एक पर्सनल ऑटो डी-एम एजेंट का सेटअप गाइड बिल्कुल फ्री मिलेगा! "
            "अभी लाइक कीजिए, कमेंट में फोकस लिखिए, और ए-आई क्रिएटर एक्स को फ़ॉलो ज़रूर कीजिए!"
        ),
    },
}


def fnt(path: str, size: int):
    return ImageFont.truetype(path, size, layout_engine=ImageFont.Layout.RAQM)


def call_llm_json(prompt: str):
    if GEMINI_KEY:
        try:
            r = requests.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={GEMINI_KEY}",
                json={
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {"responseMimeType": "application/json"},
                },
                timeout=60,
            )
            if r.ok:
                txt = r.json()["candidates"][0]["content"]["parts"][0]["text"]
                return json.loads(txt.replace("```json", "").replace("```", "").strip())
        except Exception as e:
            print(f"[warn] Gemini fallback: {e}")
    if OPENAI_KEY:
        try:
            r = requests.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {OPENAI_KEY}"},
                json={
                    "model": "gpt-4o-mini",
                    "response_format": {"type": "json_object"},
                    "messages": [{"role": "user", "content": prompt}],
                },
                timeout=60,
            )
            if r.ok:
                return json.loads(r.json()["choices"][0]["message"]["content"])
        except Exception as e:
            print(f"[warn] OpenAI fallback: {e}")
    return None


def make_metadata(topic_or_transcript: str) -> dict:
    prompt = f"""You are AI CreatorX's collaborative squad (Katha script/hook, Rango thumbnail, Synco captions, Aaroh YouTube SEO).
Input topic/transcript:
\"\"\"{topic_or_transcript[:3500]}\"\"\"
CTA keyword: {CTA_KW}
Return ONLY valid JSON:
{{
  "title": "punchy Hindi/Hinglish title <=90 chars",
  "hook": "scroll-stopping 1-sentence Hindi Devanagari hook",
  "script": "natural conversational Hindi Devanagari narration (~60-105 words) ending with CTA keyword {CTA_KW}",
  "caption": "engaging Hindi/Hinglish social caption with 6 relevant hashtags including #AICreatorX",
  "tags": ["AI CreatorX", "tag2", "tag3", "tag4", "tag5"],
  "thumb_badge": "SHORT BADGE",
  "thumb_line1": "2-3 WORDS",
  "thumb_line2": "2-3 WORDS"
}}"""
    data = call_llm_json(prompt)
    if isinstance(data, dict) and data.get("script"):
        return data
    return {
        "title": f"{TOPIC[:62]} | Hindi Guide #Shorts",
        "hook": f"रुकिए! {TOPIC} का सबसे आसान तरीका!",
        "script": (
            f"रुकिए! क्या आप भी {TOPIC} को मुश्किल तरीके से कर रहे हैं? "
            f"आज मैं आपको सीधा और आसान रास्ता बताता हूँ। "
            f"पहले सही AI एजेंट से स्क्रिप्ट, कैप्शन और थंबनेल तैयार कीजिए, "
            f"क्लाइंट के सवालों के स्मार्ट रिप्लाई ड्राफ्ट रखिए, "
            f"और एक ही जगह से सभी प्लेटफ़ॉर्म पर शेयर कीजिए। "
            f"पूरा कस्टम सेटअप चाहिए? कमेंट में {CTA_KW} लिखिए और AI CreatorX को फ़ॉलो कीजिए!"
        ),
        "caption": (
            f"{TOPIC} — पूरा आसान हिंदी गाइड! 🚀\n\n"
            f"कमेंट में \"{CTA_KW}\" लिखिए और AI CreatorX (@aicreaterxofficial) को फ़ॉलो कीजिए! 📩\n\n"
            f"#AICreatorX #AIAgents #HindiTech #BusinessAutomation #AITools #Shorts"
        ),
        "tags": ["AI CreatorX", "Hindi Tech", "AI Tools", "Business Automation", "Shorts"],
        "thumb_badge": "AI CREATORX GUIDE",
        "thumb_line1": "AI AGENT",
        "thumb_line2": "BUSINESS!",
    }


def fmt_srt_time(sec: float) -> str:
    ms = int(round(max(0.0, sec) * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def write_srt(segments: list[tuple[float, float, str]], path: Path):
    lines = []
    for idx, (s, e, txt) in enumerate(segments, 1):
        lines.append(f"{idx}\n{fmt_srt_time(s)} --> {fmt_srt_time(e)}\n{txt.strip()}\n")
    path.write_text("\n".join(lines), encoding="utf-8")


def ffprobe_dur(path: Path) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=noprint_wrappers=1:nokey=1", str(path)],
        text=True,
    ).strip()
    return max(0.5, float(out))


async def run_edge_tts(text: str, out_mp3: Path):
    import edge_tts
    for attempt in range(1, 6):
        try:
            comm = edge_tts.Communicate(text, "hi-IN-MadhurNeural", rate="+0%", pitch="+0Hz")
            await comm.save(str(out_mp3))
            if out_mp3.exists() and out_mp3.stat().st_size > 4000:
                return
        except Exception as e:
            print(f"[tts retry {attempt}] {e}")
            await asyncio.sleep(2 * attempt)
    raise RuntimeError("edge-tts failed after retries")


def wrap_text(draw, text: str, font_obj, max_w: int) -> list[str]:
    words = text.split()
    lines, cur = [], ""
    for w in words:
        cand = (cur + " " + w).strip()
        if draw.textbbox((0, 0), cand, font=font_obj)[2] <= max_w or not cur:
            cur = cand
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def ease_out_cubic(x: float) -> float:
    x = max(0.0, min(1.0, x))
    return 1.0 - (1.0 - x) ** 3


def ease_out_back(x: float) -> float:
    x = max(0.0, min(1.0, x))
    c1 = 1.70158
    return 1 + (c1 + 1) * ((x - 1) ** 3) + c1 * ((x - 1) ** 2)


def sample_avg_rgb(img: Image.Image, x0: int, y0: int, x1: int, y1: int):
    px = list(img.crop((x0, y0, x1, y1)).convert("RGB").getdata())
    n = max(1, len(px))
    return tuple(sum(p[i] for p in px) // n for i in range(3))


def build_talking_variants(neutral_img: Image.Image) -> dict[str, Image.Image]:
    base = neutral_img.convert("RGBA")
    skin = sample_avg_rgb(neutral_img, 490, 540, 535, 558)
    chin = sample_avg_rgb(neutral_img, 488, 600, 536, 616)
    lid = sample_avg_rgb(neutral_img, 405, 396, 440, 410)
    skin_mid = tuple((skin[i] + chin[i]) // 2 for i in range(3))

    def erase_mouth(im: Image.Image) -> Image.Image:
        mask = Image.new("L", im.size, 0)
        ImageDraw.Draw(mask).ellipse([434, 558, 588, 598], fill=255)
        mask = mask.filter(ImageFilter.GaussianBlur(radius=8))
        return Image.composite(Image.new("RGBA", im.size, (*skin_mid, 255)), im.copy(), mask)

    def mouth_frame(st: str) -> Image.Image:
        if st == "closed":
            return base.copy()
        im = erase_mouth(base)
        d = ImageDraw.Draw(im, "RGBA")
        cx, cy = 511, 576
        ink, cav, tongue, teeth = (38, 22, 22, 245), (94, 24, 34, 255), (228, 102, 114, 255), (252, 250, 246, 255)
        if st == "half":
            d.chord([cx - 46, cy - 18, cx + 46, cy + 20], start=0, end=180, fill=cav, outline=ink, width=4)
            d.rectangle([cx - 32, cy - 1, cx + 32, cy + 6], fill=teeth)
            d.ellipse([cx - 22, cy + 8, cx + 22, cy + 17], fill=tongue)
            d.line([(cx - 44, cy), (cx + 44, cy)], fill=ink, width=3)
        elif st == "wide":
            d.chord([cx - 50, cy - 28, cx + 50, cy + 32], start=0, end=180, fill=cav, outline=ink, width=4)
            d.rectangle([cx - 36, cy + 1, cx + 36, cy + 9], fill=teeth)
            d.ellipse([cx - 26, cy + 13, cx + 26, cy + 29], fill=tongue)
            d.line([(cx - 48, cy + 2), (cx + 48, cy + 2)], fill=ink, width=4)
        elif st == "o":
            d.ellipse([cx - 24, cy - 15, cx + 24, cy + 26], fill=cav, outline=ink, width=4)
            d.ellipse([cx - 15, cy + 10, cx + 15, cy + 22], fill=tongue)
            d.arc([cx - 14, cy - 12, cx + 14, cy - 1], start=190, end=350, fill=teeth, width=5)
        return im

    def blink(im: Image.Image) -> Image.Image:
        mask = Image.new("L", im.size, 0)
        md = ImageDraw.Draw(mask)
        md.ellipse([378, 405, 466, 456], fill=255)
        md.ellipse([558, 405, 646, 456], fill=255)
        mask = mask.filter(ImageFilter.GaussianBlur(radius=4))
        out = Image.composite(Image.new("RGBA", im.size, (*lid, 255)), im.copy(), mask)
        d = ImageDraw.Draw(out, "RGBA")
        ink = (30, 20, 20, 245)
        d.arc([384, 420, 458, 444], start=10, end=170, fill=ink, width=6)
        d.arc([564, 420, 638, 444], start=10, end=170, fill=ink, width=6)
        return out

    res = {}
    for st in ("closed", "half", "wide", "o"):
        m = mouth_frame(st)
        res[st] = m
        res[st + "_blink"] = blink(m)
    return res


def load_host_images():
    hook_p = BRAND_DIR / "anime_ro_hook.jpg"
    exp_p = BRAND_DIR / "anime_ro_explaining.jpg"
    neu_p = BRAND_DIR / "anime_ro_neutral.jpg"
    if not (hook_p.exists() and exp_p.exists() and neu_p.exists()):
        raise FileNotFoundError(f"Missing Red/Orange host images in {BRAND_DIR}")
    return (
        Image.open(hook_p).convert("RGBA"),
        Image.open(exp_p).convert("RGBA"),
        Image.open(neu_p).convert("RGBA"),
    )


def build_host_covers(hook_im: Image.Image, badge: str, l1: str, l2: str, sub: str, cta_word: str):
    for w, h, fname in [(1080, 1920, "cover_9x16.png"), (1280, 720, "thumbnail_16x9.png"), (1000, 1500, "pin_2x3.png")]:
        im = Image.new("RGBA", (w, h), (14, 16, 26, 255))
        glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        gd = ImageDraw.Draw(glow, "RGBA")
        gd.ellipse([int(w * 0.40), int(-h * 0.12), int(w * 1.18), int(h * 0.56)], fill=(255, 102, 32, 118))
        gd.ellipse([int(-w * 0.22), int(h * 0.48), int(w * 0.48), int(h * 1.16)], fill=(42, 196, 214, 88))
        im = Image.alpha_composite(im, glow.filter(ImageFilter.GaussianBlur(85)))
        d = ImageDraw.Draw(im, "RGBA")

        if h > w:
            fb = fnt(FONT_BOLD, 34 if w >= 1050 else 30)
            f1 = fnt(FONT_BOLD, 106 if w >= 1050 else 92)
            f2 = fnt(FONT_BOLD, 98 if w >= 1050 else 86)
            fs = fnt(FONT_BOLD, 40 if w >= 1050 else 34)
            fc = fnt(FONT_BOLD, 44 if w >= 1050 else 38)
            bb = d.textbbox((0, 0), badge, font=fb)
            bw = (bb[2] - bb[0]) + 60
            bx, by = (w - bw) // 2, int(h * 0.12)
            d.rounded_rectangle([bx, by, bx + bw, by + 68], radius=34, fill=(255, 92, 34, 255), outline=(255, 224, 102, 255), width=3)
            d.text(((w - (bb[2] - bb[0])) // 2, by + 13), badge, font=fb, fill=(255, 255, 255, 255))
            for txt, y, fn, col in [(l1, by + 118, f1, (255, 255, 255, 255)), (l2, by + 242, f2, (255, 216, 68, 255))]:
                tb = d.textbbox((0, 0), txt, font=fn)
                tx = (w - (tb[2] - tb[0])) // 2
                d.text((tx + 5, y + 5), txt, font=fn, fill=(0, 0, 0, 210))
                d.text((tx, y), txt, font=fn, fill=col)
            hs = int(w * 0.64)
            hi = hook_im.resize((hs, hs), Image.Resampling.LANCZOS)
            mask = Image.new("L", (hs, hs), 0)
            ImageDraw.Draw(mask).rounded_rectangle([0, 0, hs, hs], radius=int(hs * 0.15), fill=255)
            ax, ay = (w - hs) // 2, int(h * 0.40)
            d.rounded_rectangle([ax - 6, ay - 6, ax + hs + 6, ay + hs + 6], radius=int(hs * 0.16), outline=(255, 138, 48, 215), width=5)
            im.paste(hi, (ax, ay), mask)
            sb = d.textbbox((0, 0), sub, font=fs)
            d.text(((w - (sb[2] - sb[0])) // 2, int(h * 0.78)), sub, font=fs, fill=(178, 232, 245, 255))
            ct = f'Comment "{cta_word}"'
            cb = d.textbbox((0, 0), ct, font=fc)
            cw = (cb[2] - cb[0]) + 72
            cx, cy = (w - cw) // 2, int(h * 0.84)
            d.rounded_rectangle([cx, cy, cx + cw, cy + 88], radius=44, fill=(28, 36, 56, 235), outline=(255, 214, 72, 255), width=3)
            d.text(((w - (cb[2] - cb[0])) // 2, cy + 17), ct, font=fc, fill=(255, 224, 108, 255))
        else:
            pad = 60
            fb = fnt(FONT_BOLD, 28)
            f1 = fnt(FONT_BOLD, 86)
            f2 = fnt(FONT_BOLD, 80)
            fs = fnt(FONT_BOLD, 32)
            fc = fnt(FONT_BOLD, 36)
            bb = d.textbbox((0, 0), badge, font=fb)
            bw = (bb[2] - bb[0]) + 48
            d.rounded_rectangle([pad, 108, pad + bw, 168], radius=30, fill=(255, 92, 34, 255), outline=(255, 224, 102, 255), width=3)
            d.text((pad + 24, 121), badge, font=fb, fill=(255, 255, 255, 255))
            d.text((pad + 4, 214), l1, font=f1, fill=(0, 0, 0, 220))
            d.text((pad, 210), l1, font=f1, fill=(255, 255, 255, 255))
            d.text((pad + 4, 316), l2, font=f2, fill=(0, 0, 0, 220))
            d.text((pad, 312), l2, font=f2, fill=(255, 216, 68, 255))
            d.text((pad, 438), sub, font=fs, fill=(178, 232, 245, 255))
            d.text((pad, 502), f'Comment "{cta_word}"', font=fc, fill=(255, 224, 108, 255))
            hs = 560
            hi = hook_im.resize((hs, hs), Image.Resampling.LANCZOS)
            mask = Image.new("L", (hs, hs), 0)
            ImageDraw.Draw(mask).rounded_rectangle([0, 0, hs, hs], radius=78, fill=255)
            ax, ay = w - hs - 54, (h - hs) // 2
            d.rounded_rectangle([ax - 5, ay - 5, ax + hs + 5, ay + hs + 5], radius=82, outline=(255, 138, 48, 215), width=4)
            im.paste(hi, (ax, ay), mask)

        im.convert("RGB").save(OUT / fname, optimize=True)


def render_talking_video(preset: dict, vo_wav: Path, out_mp4: Path, save_qa: bool = True, custom_subs: list | None = None):
    W, H = 1080, 1920
    vo_dur = ffprobe_dur(vo_wav)
    total_dur = vo_dur + 1.0
    n_frames = int(round(total_dur * FPS))

    # Frame-by-frame RMS amplitude directly from real Hindi audio
    with wave.open(str(vo_wav), "rb") as wf:
        sr, nf = wf.getframerate(), wf.getnframes()
        samp = struct.unpack(f"<{nf}h", wf.readframes(nf))
    hop = max(1, sr // FPS)
    raw_rms = []
    for fi in range(n_frames + 10):
        s0, s1 = fi * hop, min(nf, (fi + 1) * hop)
        if s0 >= nf:
            raw_rms.append(0.0)
        else:
            seg = samp[s0:s1]
            raw_rms.append(math.sqrt(sum((x / 32768.0) ** 2 for x in seg) / max(1, len(seg))))
    mx = max(raw_rms) or 1.0
    rms_arr, prev = [], 0.0
    for r in raw_rms:
        prev = prev * 0.28 + min(1.0, r / (mx * 0.65)) * 0.72
        rms_arr.append(prev)

    hook_im, exp_im, neu_im = load_host_images()
    talk = build_talking_variants(neu_im)
    build_host_covers(hook_im, preset["cover_badge"], preset["cover_l1"], preset["cover_l2"], preset["cover_sub"], preset["cta_word"])

    F_H1 = fnt(FONT_BOLD, 62)
    F_H2 = fnt(FONT_BOLD, 44)
    F_H3 = fnt(FONT_BOLD, 34)
    F_BODY = fnt(FONT_BOLD, 29)
    F_SMALL = fnt(FONT_REG, 24)
    F_BADGE = fnt(FONT_BOLD, 23)
    F_SUB = fnt(FONT_BOLD, 32)
    F_CTA = fnt(FONT_BOLD, 74)
    F_SPK = fnt(FONT_BOLD, 20)

    if custom_subs:
        # Split long Whisper segments cleanly into <= 8-word cards for crisp readability
        subs = []
        for s0, s1, txt in custom_subs:
            wds = txt.split()
            if not wds:
                continue
            if len(wds) <= 8:
                subs.append((float(s0), float(s1), txt.strip()))
            else:
                chunks = [" ".join(wds[i:i + 7]) for i in range(0, len(wds), 7)]
                tc = max(1, sum(len(c) for c in chunks))
                ct = float(s0)
                span = max(0.3, float(s1) - float(s0))
                for c in chunks:
                    cd = span * (len(c) / tc)
                    subs.append((ct, ct + cd, c))
                    ct += cd
        if not subs:
            subs = [(0.0, vo_dur, preset["hook_gold"])]
    else:
        words = preset["script"].split()
        chunks = [" ".join(words[i:i + 7]) for i in range(0, len(words), 7)]
        tot_chars = max(1, sum(len(c) for c in chunks))
        subs, cur_t = [], 0.0
        for c in chunks:
            cd = vo_dur * (len(c) / tot_chars)
            subs.append((cur_t, cur_t + cd, c))
            cur_t += cd
    write_srt(subs, OUT / "captions.srt")

    rng = random.Random(2027)
    particles = [
        {"x": rng.uniform(0, W), "y": rng.uniform(0, H), "vy": rng.uniform(32, 78),
         "r": rng.uniform(4, 13), "a": rng.randint(28, 70), "ph": rng.uniform(0, math.tau), "c": rng.randint(0, 1)}
        for _ in range(30)
    ]

    # Pre-capture 6 QA frames evenly across the reel so we can inspect them visually
    qa_indices = {
        int(n_frames * 0.06): "01_hook",
        int(n_frames * 0.22): "02_command",
        int(n_frames * 0.44): "03_team_live",
        int(n_frames * 0.59): "04_client_reply",
        int(n_frames * 0.74): "05_business_3cards",
        int(n_frames * 0.91): "06_cta",
    }
    qa_frames = {}

    cmd = [
        "ffmpeg", "-y", "-v", "error",
        "-f", "rawvideo", "-vcodec", "rawvideo", "-pix_fmt", "rgb24",
        "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
        "-i", str(vo_wav),
        "-filter_complex", f"[1:a]apad=whole_dur={total_dur:.2f},loudnorm=I=-16:TP=-1.5:LRA=8,pan=stereo|c0=c0|c1=c0[aout]",
        "-map", "0:v", "-map", "[aout]",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "160k", "-ar", "44100", "-ac", "2",
        "-shortest", "-movflags", "+faststart", str(out_mp4),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)

    for fi in range(n_frames):
        t = fi / FPS
        u = t / total_dur
        rms = rms_arr[fi] if fi < len(rms_arr) else 0.0

        # Dynamic animated grid + rising orange/cyan glow particles
        canvas = Image.new("RGBA", (W, H), (14, 10, 20, 255))
        d = ImageDraw.Draw(canvas, "RGBA")
        step = 72
        for y in range(int((t * 32) % step), H, step):
            d.line([(0, y), (W, y)], fill=(255, 118, 52, 20), width=1)
        for x in range(0, W, step):
            d.line([(x, 0), (x, H)], fill=(255, 118, 52, 16), width=1)
        for p in particles:
            px = (p["x"] + math.sin(t * 0.9 + p["ph"]) * 40) % W
            py = (p["y"] - t * p["vy"]) % H
            r = p["r"]
            col = (255, 92, 38, p["a"]) if p["c"] == 0 else (56, 206, 224, p["a"])
            d.ellipse([px - r, py - r, px + r, py + r], fill=col)

        # Ambient soft flare
        fl = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        fd = ImageDraw.Draw(fl, "RGBA")
        fd.ellipse([-120, -80, 680, 620], fill=(255, 86, 36, 48))
        fd.ellipse([440, 1220, 1240, 2040], fill=(255, 142, 42, 54))
        canvas = Image.alpha_composite(canvas, fl.filter(ImageFilter.GaussianBlur(72)))
        d = ImageDraw.Draw(canvas, "RGBA")

        # Top pill + progress bar
        d.rounded_rectangle([54, 96, 460, 152], radius=28, fill=(255, 92, 36, 244), outline=(255, 224, 112, 255), width=2)
        d.text((82, 111), "AI CREATORX  •  LIVE DEMO", font=F_BADGE, fill=(255, 255, 255, 255))
        d.rounded_rectangle([488, 118, W - 54, 132], radius=7, fill=(40, 32, 52, 220))
        d.rounded_rectangle([488, 118, 488 + max(12, int((W - 542) * u)), 132], radius=7, fill=(255, 198, 72, 255))

        # Main animated UI stage (above talking creator)
        sx0, sy0, sx1, sy1 = 54, 176, W - 54, 908
        cx = W // 2
        d.rounded_rectangle([sx0, sy0, sx1, sy1], radius=34, fill=(18, 16, 28, 236), outline=(255, 138, 56, 210), width=3)
        for i, c in enumerate([(255, 95, 86), (255, 189, 46), (40, 205, 65)]):
            d.ellipse([sx0 + 30 + i * 28, sy0 + 24, sx0 + 48 + i * 28, sy0 + 42], fill=(*c, 255))
        d.text((sx0 + 126, sy0 + 19), f"AI CreatorX  •  {preset['badge_text']}", font=F_BADGE, fill=(255, 224, 152, 245))
        d.line([(sx0, sy0 + 64), (sx1, sy0 + 64)], fill=(255, 255, 255, 34), width=2)

        if u < 0.16:
            p = ease_out_back(min(1.0, u / 0.06))
            ty = int(sy0 + 104 + (1 - p) * 85)
            d.rounded_rectangle([sx0 + 46, ty, sx1 - 46, ty + 116], radius=24, fill=(224, 52, 46, 242), outline=(255, 224, 120, 255), width=3)
            tw = d.textbbox((0, 0), preset["hook_red"], font=F_H1)[2]
            d.text((cx - tw // 2, ty + 22), preset["hook_red"], font=F_H1, fill=(255, 255, 255, 255))
            p2 = ease_out_cubic(max(0.0, (u - 0.04) / 0.07))
            if p2 > 0:
                y2, a2 = int(sy0 + 258 + (1 - p2) * 58), int(255 * p2)
                d.rounded_rectangle([sx0 + 54, y2, sx1 - 54, y2 + 190], radius=26, fill=(28, 24, 42, int(245 * p2)), outline=(255, 198, 72, a2), width=3)
                w2 = d.textbbox((0, 0), preset["hook_gold"], font=F_H2)[2]
                d.text((cx - w2 // 2, y2 + 34), preset["hook_gold"], font=F_H2, fill=(255, 218, 86, a2))
                w3 = d.textbbox((0, 0), preset["hook_sub"], font=F_BODY)[2]
                d.text((cx - w3 // 2, y2 + 114), preset["hook_sub"], font=F_BODY, fill=(175, 232, 255, a2))
            pulse = 1.0 + 0.05 * math.sin(t * 9.0)
            pw, ph = int(520 * pulse), int(90 * pulse)
            d.rounded_rectangle([cx - pw // 2, sy0 + 566 - ph // 2, cx + pw // 2, sy0 + 566 + ph // 2], radius=44,
                                fill=(255, 118, 36, 250), outline=(255, 240, 160, 255), width=4)
            kw = d.textbbox((0, 0), "WATCH LIVE DEMO", font=F_H3)[2]
            d.text((cx - kw // 2, sy0 + 546), "WATCH LIVE DEMO", font=F_H3, fill=(255, 255, 255, 255))

        elif u < 0.31:
            su = (u - 0.16) / 0.15
            d.text((sx0 + 48, sy0 + 90), preset.get("cmd_label", "Business Owner Command:"), font=F_SMALL, fill=(185, 195, 215, 255))
            cmd_txt = preset["typed_cmd"]
            shown = cmd_txt[:int(len(cmd_txt) * min(1.0, su * 1.4))]
            cur = "|" if int(t * 4) % 2 == 0 else ""
            d.rounded_rectangle([sx0 + 42, sy0 + 130, sx1 - 42, sy0 + 286], radius=24, fill=(38, 28, 48, 250), outline=(255, 184, 72, 235), width=3)
            ty = sy0 + 158
            for ln in wrap_text(d, shown + cur, F_H3, 820)[:3]:
                d.text((sx0 + 68, ty), ln, font=F_H3, fill=(255, 255, 255, 255))
                ty += 46
            if su > 0.36:
                rp = ease_out_back(min(1.0, (su - 0.36) / 0.25))
                ry = int(sy0 + 324 + (1 - rp) * 55)
                d.rounded_rectangle([sx0 + 42, ry, sx1 - 42, ry + 148], radius=24, fill=(24, 52, 46, 245), outline=(58, 224, 152, 255), width=3)
                d.text((sx0 + 68, ry + 22), preset.get("cmd_reply_title", "AI CreatorX Head:"), font=F_SMALL, fill=(112, 248, 178, 255))
                d.text((sx0 + 68, ry + 62), preset.get("cmd_reply_text", "Command mili! Squad live kaam par hai..."), font=F_H3, fill=(255, 255, 255, 255))
                spw = int((sx1 - sx0 - 140) * min(1.0, (su - 0.36) / 0.55))
                d.rounded_rectangle([sx0 + 68, ry + 116, sx1 - 68, ry + 130], radius=7, fill=(40, 70, 62, 255))
                d.rounded_rectangle([sx0 + 68, ry + 116, sx0 + 68 + max(18, spw), ry + 130], radius=7, fill=(58, 238, 156, 255))
            # Live voice waveform inside stage
            n_bars, w_bar = 28, 680
            sxw = cx - w_bar // 2
            for i in range(n_bars):
                env = math.sin(math.pi * (i + 0.5) / n_bars)
                osc = 0.45 + 0.55 * abs(math.sin(t * 14.0 + i * 0.72))
                bh = int(10 + (18 + rms * 58) * env * osc)
                bx = int(sxw + i * (w_bar / n_bars))
                d.rounded_rectangle([bx, sy0 + 595 - bh // 2, bx + 10, sy0 + 595 + bh // 2], radius=5,
                                    fill=(255, int(115 + 115 * (i / n_bars)), 52, 235))
            cfoot = preset.get("cmd_foot", "1.45x Hindi Voice • Direct Workflow")
            lw = d.textbbox((0, 0), cfoot, font=F_SMALL)[2]
            d.text((cx - lw // 2, sy0 + 650), cfoot, font=F_SMALL, fill=(255, 212, 138, 235))

        elif u < 0.65:
            su = (u - 0.31) / 0.34
            agents = preset.get("stage_agents") or [
                ("1. Katha", "Viral Hook & Hindi Script Ready", (255, 110, 68), 0.00, 0.22),
                ("2. Synco", f"Auto-Captions .SRT (00:{int(min(40, su * 44)):02d})", (58, 216, 210), 0.20, 0.44),
                ("3. Rango", "9:16 Cover + 16:9 YT Thumb Ready", (255, 206, 72), 0.42, 0.68),
                ("4. Zinko / Niti", "Client Message -> Smart Reply Draft", (78, 236, 138), 0.64, 0.90),
            ]
            d.text((sx0 + 46, sy0 + 88), preset.get("stage_title", "AI SQUAD LIVE EXECUTION"), font=F_BADGE, fill=(255, 210, 112, 255))
            yy = sy0 + 134
            for name, desc, col, t0, t1 in agents:
                ap = ease_out_cubic(max(0.0, min(1.0, (su - t0 + 0.06) / 0.12)))
                if ap <= 0.01:
                    yy += 136
                    continue
                prog = max(0.0, min(1.0, (su - t0) / max(0.01, (t1 - t0))))
                dx, ca = int((1.0 - ap) * 76), int(244 * ap)
                d.rounded_rectangle([sx0 + 40 + dx, yy, sx1 - 40 + dx, yy + 116], radius=22,
                                    fill=(26, 24, 38, ca), outline=(78, 236, 138, ca) if prog >= 1.0 else (*col, ca), width=3)
                d.text((sx0 + 66 + dx, yy + 16), name, font=F_H3, fill=(*col, ca))
                status = "READY" if prog >= 1.0 else f"{int(prog * 100)}%"
                sw = d.textbbox((0, 0), status, font=F_BADGE)[2]
                pc = (52, 204, 128, ca) if prog >= 1.0 else (255, 132, 42, ca)
                d.rounded_rectangle([sx1 - 68 - sw - 34 + dx, yy + 18, sx1 - 64 + dx, yy + 54], radius=18, fill=pc)
                d.text((sx1 - 68 - sw - 17 + dx, yy + 24), status, font=F_BADGE, fill=(255, 255, 255, ca))
                d.text((sx0 + 66 + dx, yy + 62), desc, font=F_SMALL, fill=(228, 232, 242, ca))
                bx0, bx1 = sx0 + 66 + dx, sx1 - 66 + dx
                d.rounded_rectangle([bx0, yy + 96, bx1, yy + 106], radius=5, fill=(44, 42, 60, ca))
                d.rounded_rectangle([bx0, yy + 96, bx0 + max(10, int((bx1 - bx0) * prog)), yy + 106], radius=5,
                                    fill=(78, 236, 138, ca) if prog >= 1.0 else (*col, ca))
                yy += 136

        elif u < 0.83:
            su = (u - 0.65) / 0.18
            hw = d.textbbox((0, 0), preset["biz_title"], font=F_H2)[2]
            d.text((cx - hw // 2, sy0 + 96), preset["biz_title"], font=F_H2, fill=(255, 224, 86, 255))
            yy = sy0 + 186
            for idx, (tit, sub, col) in enumerate(preset["biz_cards"]):
                p = ease_out_back(max(0.0, min(1.0, (su - idx * 0.16) / 0.25)))
                if p <= 0:
                    yy += 160
                    continue
                yo = int((1 - p) * 58)
                d.rounded_rectangle([sx0 + 48, yy + yo, sx1 - 48, yy + yo + 132], radius=24, fill=(28, 24, 42, 245), outline=(*col, 240), width=3)
                d.ellipse([sx0 + 78, yy + yo + 40, sx0 + 130, yy + yo + 92], fill=(*col, 235))
                d.text((sx0 + 94, yy + yo + 47), str(idx + 1), font=F_H3, fill=(18, 14, 22, 255))
                d.text((sx0 + 154, yy + yo + 24), tit, font=F_H3, fill=(255, 255, 255, 255))
                d.text((sx0 + 154, yy + yo + 74), sub, font=F_BODY, fill=(*col, 255))
                yy += 160

        else:
            su = (u - 0.83) / 0.17
            ht = preset.get("cta_heading", "अपना Business AI Setup चाहिए?")
            d.text((cx - d.textbbox((0, 0), ht, font=F_H2)[2] // 2, sy0 + 108), ht, font=F_H2, fill=(255, 255, 255, 255))
            st = preset.get("cta_sub", "अभी नीचे Comment में लिखिए:")
            d.text((cx - d.textbbox((0, 0), st, font=F_H3)[2] // 2, sy0 + 196), st, font=F_H3, fill=(185, 232, 255, 255))
            word = preset["cta_word"]
            typed = word[:int(len(word) * min(1.0, su * 3.8))] or word[0]
            cur = "|" if int(t * 5) % 2 == 0 else ""
            pulse = 1.0 + 0.03 * math.sin(t * 10.0)
            bw, bh = int(760 * pulse), int(154 * pulse)
            by0 = sy0 + 362 - bh // 2
            d.rounded_rectangle([cx - bw // 2, by0, cx + bw // 2, by0 + bh], radius=38,
                                fill=(255, 108, 34, 250), outline=(255, 236, 132, 255), width=6)
            txt = typed + cur
            d.text((cx - d.textbbox((0, 0), txt, font=F_CTA)[2] // 2, by0 + 32), txt, font=F_CTA, fill=(255, 255, 255, 255))
            ft = "Follow  @aicreaterxofficial"
            fw = d.textbbox((0, 0), ft, font=F_H2)[2]
            d.rounded_rectangle([cx - fw // 2 - 44, sy0 + 506, cx + fw // 2 + 44, sy0 + 598], radius=32,
                                fill=(18, 22, 34, 240), outline=(255, 212, 86, 235), width=3)
            d.text((cx - fw // 2, sy0 + 523), ft, font=F_H2, fill=(255, 224, 96, 255))
            note = preset.get("cta_note", "AI Agents • Custom Apps • Video Editing")
            d.text((cx - d.textbbox((0, 0), note, font=F_SMALL)[2] // 2, sy0 + 634), note, font=F_SMALL, fill=(215, 220, 235, 235))

        # Subtitle strip between stage and talking creator
        active_sub = next((txt for s, e, txt in subs if s <= t <= e), subs[-1][2])
        slines = wrap_text(d, active_sub, F_SUB, 900)[:2]
        lh = 44
        sbw = min(980, max(520, max(d.textbbox((0, 0), ln, font=F_SUB)[2] for ln in slines) + 60))
        sbh = 22 + lh * len(slines)
        sbx0, sby0 = (W - sbw) // 2, 938
        d.rounded_rectangle([sbx0, sby0, sbx0 + sbw, sby0 + sbh], radius=22, fill=(10, 10, 18, 228), outline=(255, 198, 72, 230), width=3)
        ty = sby0 + 11
        for ln in slines:
            tx = (W - d.textbbox((0, 0), ln, font=F_SUB)[2]) // 2
            d.text((tx + 2, ty + 2), ln, font=F_SUB, fill=(0, 0, 0, 225))
            d.text((tx, ty), ln, font=F_SUB, fill=(255, 255, 255, 255))
            ty += lh

        # BIG, CLEAR, TALKING RED & ORANGE ANIME CREATOR (audio-reactive mouth + blink + bob + tilt)
        blink = (t % 3.4) < 0.14
        if u < 0.08 or u > 0.89:
            him = hook_im
            mouth_lbl = "HOOK"
        elif 0.42 < u < 0.54:
            him = exp_im
            mouth_lbl = "EXPLAIN"
        else:
            mk = "closed" if rms < 0.14 else ("half" if rms < 0.36 else ("wide" if rms < 0.68 else "o"))
            him = talk[mk + ("_blink" if blink else "")]
            mouth_lbl = "LIVE"
        y_bob = math.sin(t * 2.4) * 5.0 - rms * 11.0
        tilt = math.sin(t * 1.9) * 1.6 + (rms * 1.3 if fi % 12 < 6 else -rms * 1.1)
        hs = int(565 * (1.0 + rms * 0.025))
        hi = him.resize((hs, hs), Image.Resampling.BILINEAR)
        if abs(tilt) > 0.05:
            hi = hi.rotate(tilt, resample=Image.Resampling.BICUBIC, expand=False)
        hmask = Image.new("L", (hs, hs), 0)
        ImageDraw.Draw(hmask).rounded_rectangle([0, 0, hs, hs], radius=int(hs * 0.19), fill=255)
        hx0, hy0 = cx - hs // 2, int(1432 - hs // 2 + y_bob)

        ring = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        rpad = int(12 + rms * 16)
        ImageDraw.Draw(ring, "RGBA").rounded_rectangle(
            [hx0 - rpad, hy0 - rpad, hx0 + hs + rpad, hy0 + hs + rpad],
            radius=int(hs * 0.21), fill=(255, 102, 36, int(62 + rms * 82))
        )
        canvas.alpha_composite(ring.filter(ImageFilter.GaussianBlur(18)))
        bd = ImageDraw.Draw(canvas, "RGBA")
        bd.rounded_rectangle([hx0 - 6, hy0 - 6, hx0 + hs + 6, hy0 + hs + 6], radius=int(hs * 0.20),
                             fill=(24, 16, 28, 255), outline=(255, int(115 + rms * 90), int(48 + rms * 65), 245), width=6)
        canvas.paste(hi, (hx0, hy0), hmask)

        # Speaking indicator badge
        bd.rounded_rectangle([hx0 + hs - 170, hy0 + 18, hx0 + hs - 16, hy0 + 56], radius=18,
                             fill=(14, 10, 20, 224), outline=(255, 118, 42, 235), width=2)
        dr = int(5 + rms * 3)
        bd.ellipse([hx0 + hs - 155, hy0 + 37 - dr, hx0 + hs - 155 + dr * 2, hy0 + 37 + dr], fill=(64, 240, 145, 255))
        bd.text((hx0 + hs - 134, hy0 + 23), "SPEAKING" if mouth_lbl == "LIVE" else mouth_lbl, font=F_SPK, fill=(255, 245, 235, 255))

        ft = f"AI CreatorX  •  Comment: {preset['cta_word']}"
        bd.text((cx - bd.textbbox((0, 0), ft, font=F_BADGE)[2] // 2, 1756), ft, font=F_BADGE, fill=(255, 224, 152, 235))

        rgb = canvas.convert("RGB")
        if save_qa and fi in qa_indices:
            qa_frames[qa_indices[fi]] = rgb.resize((360, 640), Image.Resampling.LANCZOS)
        proc.stdin.write(rgb.tobytes())

    proc.stdin.close()
    if proc.wait() != 0:
        raise RuntimeError("FFmpeg encode failed")

    if save_qa and qa_frames:
        sheet = Image.new("RGB", (360 * 3, 640 * 2), (10, 10, 16))
        for idx, (_, fr) in enumerate(sorted(qa_frames.items())):
            sheet.paste(fr, ((idx % 3) * 360, (idx // 3) * 640))
        sheet.save(OUT / "qa_contact_sheet.jpg", quality=88)
        print(f"[qa] Saved qa_contact_sheet.jpg ({len(qa_frames)} frames)")

    print(f"[done] Talking-host MP4: {out_mp4} ({out_mp4.stat().st_size / (1024*1024):.2f} MB, {total_dur:.2f}s, {n_frames} frames @ {FPS}fps)")


def make_preset_from_meta(meta: dict) -> dict:
    hook = meta.get("hook", f"रुकिए! {TOPIC}")
    return {
        "slug": "aicreatorx-custom-talking",
        "title": meta["title"],
        "cta_word": CTA_KW,
        "badge_text": "AI CREATORX DEMO",
        "cover_badge": meta.get("thumb_badge", "AI CREATORX"),
        "hook_red": hook[:28],
        "hook_gold": meta.get("thumb_line2", "LIVE AI GUIDE!"),
        "hook_sub": "AI Agents • Daily Life • Business Growth",
        "typed_cmd": f"{TOPIC[:48]} ready karo!",
        "biz_title": "AI CreatorX Live Benefits",
        "biz_cards": [
            ("Daily Time Saving", "Plan, reminders & smart notes", (255, 122, 54)),
            ("Client Enquiry Drafts", "Fast WhatsApp & DM reply prep", (58, 214, 220)),
            ("1-Cmd Reels + App Setup", "Captions, covers & Android app", (112, 236, 148)),
        ],
        "cover_l1": meta.get("thumb_line1", "AI AGENT"),
        "cover_l2": meta.get("thumb_line2", "BUSINESS!"),
        "cover_sub": f'Hindi Guide • Comment "{CTA_KW}"',
        "tags": meta.get("tags", ["AI CreatorX", "Hindi Tech", "Shorts"]),
        "caption": meta.get("caption", ""),
        "script": meta["script"],
    }


def mode_topic_to_video():
    preset_key = TOPIC.split(":", 1)[1].strip() if TOPIC.startswith("PRESET:") else ""
    if preset_key in PRESETS:
        preset = PRESETS[preset_key]
        meta = {
            "title": preset["title"],
            "hook": preset["hook_red"],
            "script": preset["script"],
            "caption": preset["caption"],
            "tags": preset["tags"],
            "thumb_badge": preset["cover_badge"],
            "thumb_line1": preset["cover_l1"],
            "thumb_line2": preset["cover_l2"],
            "mode": f"talking_preset:{preset_key}",
        }
        print(f"[cloud] TALKING PRESET -> {preset_key} ({SPEED}x)")
    else:
        print(f"[cloud] Topic -> Talking Creator Video: {TOPIC} ({SPEED}x)")
        meta = make_metadata(TOPIC)
        preset = make_preset_from_meta(meta)
        meta["mode"] = "talking_custom"

    raw_mp3 = WORK / "vo_raw.mp3"
    vo_wav = WORK / "vo_final.wav"
    custom_subs = None

    if SRC_URL and SRC_URL.startswith("https://"):
        import sys
        print(f"[cloud] Downloading custom user voiceover...")
        sess = requests.Session()
        r = sess.get(SRC_URL, stream=True, allow_redirects=True, timeout=120)
        r.raise_for_status()
        ct = r.headers.get("Content-Type", "").lower()
        if "text/html" in ct:
            # Handle Google Drive virus-scan warning page if ever returned
            import re as _re
            html = r.text
            m = _re.search(r'confirm=([0-9A-Za-z_\\-]+)', html)
            if m and "id=" in SRC_URL:
                r = sess.get(f"{SRC_URL}&confirm={m.group(1)}", stream=True, allow_redirects=True, timeout=120)
                r.raise_for_status()
        with open(raw_mp3, "wb") as f:
            for chunk in r.iter_content(chunk_size=1 << 16):
                if chunk:
                    f.write(chunk)
        sz = raw_mp3.stat().st_size
        print(f"[cloud] Custom audio saved: {sz} bytes")
        if sz < 8000:
            raise RuntimeError(f"Custom audio download too small ({sz} bytes) — check Drive sharing link!")
        dur_raw = ffprobe_dur(raw_mp3)
        print(f"[cloud] Custom audio raw duration: {dur_raw:.2f}s")
        # Gentle loudness norm; keep natural speed when SPEED is ~1.0
        af = "loudnorm=I=-16:TP=-1.5:LRA=8"
        if abs(SPEED - 1.0) > 0.03:
            clamped = max(0.85, min(1.85, SPEED))
            af += f",atempo={clamped}"
        subprocess.check_call([
            "ffmpeg", "-y", "-v", "error", "-i", str(raw_mp3),
            "-af", af, "-ar", "44100", "-ac", "1", "-c:a", "pcm_s16le", str(vo_wav),
        ])
        meta["audio_source"] = "custom_user_voice"
        meta["audio_duration_sec"] = round(ffprobe_dur(vo_wav), 2)
        try:
            print("[cloud] Installing faster-whisper for exact Hindi subtitle timestamps...")
            subprocess.check_call([sys.executable, "-m", "pip", "install", "--quiet", "faster-whisper"])
            from faster_whisper import WhisperModel
            wm = WhisperModel("small", device="cpu", compute_type="int8")
            segs_it, info = wm.transcribe(
                str(vo_wav), language="hi", vad_filter=True,
                initial_prompt="Phone Se Focus Tak, AI CreatorX, e-book, Auto-DM Agent, FOCUS, app, business, comment, like, follow"
            )
            custom_subs = [(s.start, s.end, s.text.strip()) for s in segs_it if s.text.strip()]
            meta["detected_lang"] = info.language
            meta["transcript"] = " ".join(x[2] for x in custom_subs)
            print(f"[cloud] Transcribed {len(custom_subs)} segments ({info.language}): {meta['transcript'][:240]}")
        except Exception as e:
            print(f"[warn] faster-whisper fallback ({e}) — keeping user voice with preset subtitles")
            custom_subs = None
    else:
        asyncio.run(run_edge_tts(preset["script"], raw_mp3))
        clamped = max(0.85, min(1.85, SPEED))
        subprocess.check_call([
            "ffmpeg", "-y", "-v", "error", "-i", str(raw_mp3),
            "-af", f"silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.05,"
                   f"areverse,silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.08,areverse,"
                   f"loudnorm=I=-16:TP=-1.5:LRA=8,atempo={clamped}",
            "-ar", "44100", "-ac", "1", "-c:a", "pcm_s16le", str(vo_wav),
        ])
        meta["audio_source"] = "edge-tts"

    out_mp4 = OUT / "aicreatorx_rendered.mp4"
    render_talking_video(preset, vo_wav, out_mp4, save_qa=True, custom_subs=custom_subs)
    return meta


def render_with_subtitles(meta: dict, src_mp4: Path, segments: list[tuple[float, float, str]], out_mp4: Path, w: int, h: int):
    f_sub = fnt(FONT_BOLD, 34 if h > w else 30)
    f_hook = fnt(FONT_BOLD, 30 if h > w else 26)
    dec = subprocess.Popen(["ffmpeg", "-v", "error", "-i", str(src_mp4), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    enc = subprocess.Popen(
        ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", "24", "-i", "-",
         "-i", str(src_mp4), "-map", "0:v", "-map", "1:a?", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
         "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", str(out_mp4)],
        stdin=subprocess.PIPE,
    )
    frame_bytes = w * h * 3
    idx, seg_i = 0, 0
    while True:
        raw = dec.stdout.read(frame_bytes)
        if len(raw) < frame_bytes:
            break
        t = idx / 24.0
        while seg_i < len(segments) and segments[seg_i][1] < t:
            seg_i += 1
        im = Image.frombytes("RGB", (w, h), raw).convert("RGBA")
        d = ImageDraw.Draw(im, "RGBA")
        if t < 4.5 and meta.get("hook"):
            hl = wrap_text(d, meta["hook"], f_hook, int(w * 0.86))[:2]
            bh = 24 + len(hl) * 40
            d.rounded_rectangle([int(w * 0.06), 72, int(w * 0.94), 72 + bh], radius=22, fill=(224, 58, 38, 228), outline=(255, 224, 118, 255), width=3)
            yy = 84
            for ln in hl:
                tw = d.textbbox((0, 0), ln, font=f_hook)[2]
                d.text(((w - tw) // 2, yy), ln, font=f_hook, fill=(255, 255, 255, 255))
                yy += 40
        if seg_i < len(segments) and segments[seg_i][0] <= t <= segments[seg_i][1]:
            sl = wrap_text(d, segments[seg_i][2], f_sub, int(w * 0.86))[:2]
            bh = 26 + len(sl) * 46
            yb = h - bh - (260 if h > w else 70)
            d.rounded_rectangle([int(w * 0.05), yb, int(w * 0.95), yb + bh], radius=22, fill=(10, 12, 22, 215), outline=(255, 200, 72, 220), width=3)
            yy = yb + 12
            for ln in sl:
                tw = d.textbbox((0, 0), ln, font=f_sub)[2]
                d.text(((w - tw) // 2 + 2, yy + 2), ln, font=f_sub, fill=(0, 0, 0, 220))
                d.text(((w - tw) // 2, yy), ln, font=f_sub, fill=(255, 255, 255, 255))
                yy += 46
        enc.stdin.write(im.convert("RGB").tobytes())
        idx += 1
    enc.stdin.close()
    dec.wait()
    if enc.wait() != 0:
        raise RuntimeError("FFmpeg encode failed")


def mode_caption_existing():
    if not SRC_URL:
        raise ValueError("source_video_url is required for caption_existing mode")
    raw_vid = WORK / "input.mp4"
    with requests.get(SRC_URL, stream=True, timeout=180) as r:
        r.raise_for_status()
        with open(raw_vid, "wb") as f:
            for chunk in r.iter_content(chunk_size=1 << 20):
                if chunk:
                    f.write(chunk)
    from faster_whisper import WhisperModel
    model = WhisperModel("small", device="cpu", compute_type="int8")
    segs_iter, info = model.transcribe(str(raw_vid), vad_filter=True)
    segs = [(s.start, s.end, s.text.strip()) for s in segs_iter if s.text.strip()]
    transcript = " ".join(x[2] for x in segs)
    meta = make_metadata(transcript or TOPIC)
    meta["detected_lang"] = info.language
    meta["transcript"] = transcript
    hook_im, _, _ = load_host_images()
    build_host_covers(hook_im, meta.get("thumb_badge", "AI CREATORX"), meta.get("thumb_line1", "AUTO"), meta.get("thumb_line2", "CAPTION!"), "Auto-Captioned Video", CTA_KW)
    write_srt(segs, OUT / "captions.srt")
    w, h = (1080, 1920) if ASPECT == "9x16" else (1280, 720)
    norm_mp4 = WORK / "norm.mp4"
    subprocess.check_call([
        "ffmpeg", "-y", "-v", "error", "-i", str(raw_vid),
        "-vf", f"scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2:color=#0f1526,fps=24",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "160k", str(norm_mp4),
    ])
    render_with_subtitles(meta, norm_mp4, segs, OUT / "aicreatorx_rendered.mp4", w, h)
    return meta


def main():
    meta = mode_caption_existing() if MODE == "caption_existing" else mode_topic_to_video()
    (OUT / "metadata.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    mp4 = OUT / "aicreatorx_rendered.mp4"
    size_mb = mp4.stat().st_size / (1024 * 1024) if mp4.exists() else 0.0
    extra = ""
    if meta.get("audio_source"):
        extra += f"- **Audio Source:** `{meta['audio_source']}` ({meta.get('audio_duration_sec', '?')}s)\n"
    if meta.get("transcript"):
        extra += f"\n## Exact Transcript (`{meta.get('detected_lang', 'hi')}`)\n{meta['transcript']}\n"
    (OUT / "SUMMARY.md").write_text(
        f"# {meta.get('title', 'AI CreatorX Video Ready')}\n\n"
        f"- **Mode:** `{meta.get('mode', MODE)}` (`{ASPECT}`, `{SPEED}x` speed)\n"
        f"{extra}"
        f"- **MP4 Size:** `{size_mb:.2f} MB` (30fps Talking Red & Orange Anime Creator)\n"
        f"- **Hook:** {meta.get('hook', '-')}\n\n"
        f"## Social Caption\n```\n{meta.get('caption', '')}\n```\n\n"
        f"Assets: `aicreatorx_rendered.mp4`, `captions.srt`, `cover_9x16.png`, `thumbnail_16x9.png`, `pin_2x3.png`, `qa_contact_sheet.jpg`, `metadata.json`.\n",
        encoding="utf-8",
    )
    print(f"[ok] Finished cloud render bundle ({size_mb:.2f} MB)")


if __name__ == "__main__":
    main()
