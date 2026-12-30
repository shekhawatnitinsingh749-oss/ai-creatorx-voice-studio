#!/usr/bin/env python3
"""Zero-Zapier Cloud Auto-Caption, Script, Hook, Voiceover, Render & Thumbnail Pipeline.

Triggered directly by AI CreatorX Studio v5.0 APK via GitHub workflow_dispatch.
Supports:
  1. topic_to_video   — 1-command prompt -> Hindi script + Hook + edge-tts 1.45x + subtitles + MP4 + 9:16 & 16:9 covers
  2. caption_existing — Public MP4 URL -> faster-whisper auto-transcript + .srt + burnt-in subtitles + Hook/Title/SEO + covers
"""
import asyncio
import json
import math
import os
import subprocess
import sys
import textwrap
from pathlib import Path

import requests
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

OUT = Path("cloud_out")
OUT.mkdir(parents=True, exist_ok=True)
WORK = Path("cloud_work")
WORK.mkdir(parents=True, exist_ok=True)

FONT_BOLD = "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf"
FONT_REG = "/usr/share/fonts/truetype/freefont/FreeSans.ttf"

MODE = os.environ.get("MODE", "topic_to_video").strip()
TOPIC = os.environ.get("TOPIC", "AI CreatorX automation tips").strip()
SRC_URL = os.environ.get("SOURCE_VIDEO_URL", "").strip()
ASPECT = os.environ.get("ASPECT", "9x16").strip()
SPEED = float(os.environ.get("SPEED", "1.45") or "1.45")
CTA_KW = (os.environ.get("CTA_KEYWORD", "AI").strip() or "AI").upper()
GEMINI_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
OPENAI_KEY = os.environ.get("OPENAI_API_KEY", "").strip()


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
            r.raise_for_status()
            txt = r.json()["candidates"][0]["content"]["parts"][0]["text"]
            return json.loads(txt.replace("```json", "").replace("```", "").strip())
        except Exception as e:
            print(f"[warn] Gemini fallback: {e}")
    if OPENAI_KEY:
        try:
            r = requests.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {OPENAI_KEY}"},
                json={"model": "gpt-4o-mini", "messages": [{"role": "user", "content": prompt}]},
                timeout=60,
            )
            r.raise_for_status()
            txt = r.json()["choices"][0]["message"]["content"]
            return json.loads(txt.replace("```json", "").replace("```", "").strip())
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
  "script": "natural conversational Hindi Devanagari narration (~60-110 words) ending with CTA keyword {CTA_KW}",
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
        "hook": f"रुकिए! {TOPIC} का सबसे आसान तरीका अभी देखिए!",
        "script": (
            f"रुकिए! क्या आप भी {TOPIC} को मुश्किल तरीके से कर रहे हैं? "
            f"आज मैं आपको सीधा और आसान रास्ता बताता हूँ। "
            f"सबसे पहले अपना आइडिया साफ़ रखिए, फिर सही AI टूल से स्क्रिप्ट, कैप्शन और थंबनेल तैयार कीजिए, "
            f"और एक ही जगह से सभी प्लेटफ़ॉर्म पर शेयर कीजिए। "
            f"अगर पूरा गाइड चाहिए, तो कमेंट में {CTA_KW} लिखिए और AI CreatorX को फ़ॉलो कीजिए!"
        ),
        "caption": (
            f"{TOPIC} — पूरा आसान हिंदी गाइड! 🚀\n\n"
            f"कमेंट में \"{CTA_KW}\" लिखिए और AI CreatorX को फ़ॉलो कीजिए! 📩\n\n"
            f"#AICreatorX #AIAgents #HindiTech #AITools #ContentCreator #Shorts"
        ),
        "tags": ["AI CreatorX", "Hindi Tech", "AI Tools", "Automation", "Shorts"],
        "thumb_badge": "STOP & WATCH",
        "thumb_line1": "1 COMMAND",
        "thumb_line2": "FULL VIDEO!",
    }


def make_covers(meta: dict):
    def render_card(w: int, h: int, fname: str):
        img = Image.new("RGB", (w, h), (14, 18, 30))
        d = ImageDraw.Draw(img, "RGBA")
        # Diagonal glowing gradient bars
        for i in range(0, h, 4):
            t = i / h
            col = (int(14 + 34 * t), int(18 + 20 * t), int(34 + 36 * (1 - t)), 255)
            d.line([(0, i), (w, i)], fill=col, width=4)
        # Accent amber flare
        glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        gd = ImageDraw.Draw(glow, "RGBA")
        gd.ellipse([int(w * 0.52), int(h * 0.10), int(w * 1.18), int(h * 0.78)], fill=(255, 118, 36, 72))
        gd.ellipse([int(-w * 0.18), int(h * 0.55), int(w * 0.45), int(h * 1.12)], fill=(56, 204, 212, 58))
        img = Image.alpha_composite(img.convert("RGBA"), glow.filter(ImageFilter.GaussianBlur(80)))
        d = ImageDraw.Draw(img, "RGBA")
        is_vert = h > w
        pad = int(w * 0.08)
        f_badge = fnt(FONT_BOLD, 34 if is_vert else 28)
        f_l1 = fnt(FONT_BOLD, 108 if is_vert else 88)
        f_l2 = fnt(FONT_BOLD, 116 if is_vert else 96)
        f_sub = fnt(FONT_REG, 36 if is_vert else 30)

        badge = str(meta.get("thumb_badge", "AI CREATORX")).upper()[:22]
        by = int(h * 0.24) if is_vert else int(h * 0.16)
        bb = d.textbbox((0, 0), badge, font=f_badge)
        d.rounded_rectangle([pad, by, pad + (bb[2] - bb[0]) + 46, by + 64], radius=30,
                            fill=(255, 92, 38, 245), outline=(255, 224, 102, 255), width=3)
        d.text((pad + 23, by + 13), badge, font=f_badge, fill=(255, 255, 255, 255))

        y1 = by + (120 if is_vert else 98)
        d.text((pad + 4, y1 + 4), str(meta.get("thumb_line1", "1 COMMAND")).upper()[:16], font=f_l1, fill=(0, 0, 0, 220))
        d.text((pad, y1), str(meta.get("thumb_line1", "1 COMMAND")).upper()[:16], font=f_l1, fill=(255, 255, 255, 255))

        y2 = y1 + (135 if is_vert else 108)
        d.text((pad + 4, y2 + 4), str(meta.get("thumb_line2", "FULL VIDEO!")).upper()[:16], font=f_l2, fill=(0, 0, 0, 220))
        d.text((pad, y2), str(meta.get("thumb_line2", "FULL VIDEO!")).upper()[:16], font=f_l2, fill=(255, 214, 72, 255))

        brand = "AI CreatorX  •  Auto-Rendered in Cloud"
        d.text((pad, h - int(h * 0.12)), brand, font=f_sub, fill=(185, 224, 255, 235))
        img.convert("RGB").save(OUT / fname, optimize=True)

    render_card(1280, 720, "thumbnail_16x9.png")
    render_card(1080, 1920, "cover_9x16.png")


def fmt_srt_time(sec: float) -> str:
    ms = int(round(sec * 1000))
    hh = ms // 3600000
    mm = (ms % 3600000) // 60000
    ss = (ms % 60000) // 1000
    rem = ms % 1000
    return f"{hh:02d}:{mm:02d}:{ss:02d},{rem:03d}"


def write_srt(segments: list[tuple[float, float, str]], path: Path):
    blocks = []
    for idx, (s, e, txt) in enumerate(segments, 1):
        blocks.append(f"{idx}\n{fmt_srt_time(s)} --> {fmt_srt_time(e)}\n{txt.strip()}\n")
    path.write_text("\n".join(blocks), encoding="utf-8")


def ffprobe_dur(path: Path) -> float:
    out = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", str(path)
    ]).decode().strip()
    return float(out)


async def run_edge_tts(text: str, out_mp3: Path):
    import edge_tts
    comm = edge_tts.Communicate(text, "hi-IN-MadhurNeural", rate="+0%", pitch="+0Hz")
    await comm.save(str(out_mp3))


def wrap_text(draw, text, font_obj, max_w):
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


def render_with_subtitles(meta: dict, src_mp4: Path, segments: list[tuple[float, float, str]], out_mp4: Path, w: int, h: int, hook_banner: bool = True):
    """Frame-accurate PIL subtitle burn-in via FFmpeg rawvideo pipe (Devanagari + Latin safe via raqm)."""
    dur = ffprobe_dur(src_mp4)
    fps = 24
    # Extract frames via ffmpeg rawvideo pipe to avoid slow disk I/O
    dec = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-i", str(src_mp4),
         "-vf", f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},fps={fps}",
         "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        stdout=subprocess.PIPE,
    )
    enc = subprocess.Popen(
        ["ffmpeg", "-y", "-v", "error",
         "-f", "rawvideo", "-vcodec", "rawvideo", "-pix_fmt", "rgb24",
         "-s", f"{w}x{h}", "-r", str(fps), "-i", "-",
         "-i", str(src_mp4),
         "-map", "0:v", "-map", "1:a?",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p",
         "-c:a", "aac", "-b:a", "160k", "-ar", "44100", "-ac", "2",
         "-shortest", "-movflags", "+faststart", str(out_mp4)],
        stdin=subprocess.PIPE,
    )
    f_sub = fnt(FONT_BOLD, 42 if h > w else 30)
    f_hook = fnt(FONT_BOLD, 34 if h > w else 26)
    frame_bytes = w * h * 3
    idx = 0
    while True:
        raw = dec.stdout.read(frame_bytes)
        if len(raw) < frame_bytes:
            break
        t = idx / fps
        im = Image.frombytes("RGB", (w, h), raw).convert("RGBA")
        d = ImageDraw.Draw(im, "RGBA")
        if hook_banner and t < 3.6:
            hk = str(meta.get("thumb_badge", "AI CREATORX")).upper()[:22]
            bb = d.textbbox((0, 0), hk, font=f_hook)
            tw = bb[2] - bb[0]
            bx0 = (w - tw) // 2 - 28
            by0 = int(h * 0.08)
            d.rounded_rectangle([bx0, by0, bx0 + tw + 56, by0 + 58], radius=28,
                                fill=(255, 92, 38, 235), outline=(255, 224, 102, 255), width=3)
            d.text((bx0 + 28, by0 + 11), hk, font=f_hook, fill=(255, 255, 255, 255))
        active = next((txt for s, e, txt in segments if s <= t <= e), "")
        if active:
            lines = wrap_text(d, active, f_sub, int(w * 0.86))
            lh = 52 if h > w else 38
            bh = 28 + lh * len(lines)
            bw = min(int(w * 0.92), max(d.textbbox((0, 0), ln, font=f_sub)[2] for ln in lines) + 60)
            bx0 = (w - bw) // 2
            by1 = h - (int(h * 0.17) if h > w else 44)
            by0 = by1 - bh
            d.rounded_rectangle([bx0, by0, bx0 + bw, by1], radius=20,
                                fill=(10, 14, 28, 205), outline=(255, 212, 86, 225), width=3)
            ty = by0 + 14
            for ln in lines:
                lw = d.textbbox((0, 0), ln, font=f_sub)[2]
                tx = (w - lw) // 2
                d.text((tx + 2, ty + 2), ln, font=f_sub, fill=(0, 0, 0, 220))
                d.text((tx, ty), ln, font=f_sub, fill=(255, 255, 255, 255))
                ty += lh
        enc.stdin.write(im.convert("RGB").tobytes())
        idx += 1
    dec.stdout.close()
    enc.stdin.close()
    dec.wait()
    if enc.wait() != 0:
        raise RuntimeError("FFmpeg encode failed")


def mode_topic_to_video():
    print(f"[cloud] Topic -> Video: {TOPIC} ({ASPECT}, {SPEED}x)")
    meta = make_metadata(TOPIC)
    make_covers(meta)
    raw_mp3 = WORK / "vo_raw.mp3"
    vo_wav = WORK / "vo_final.wav"
    asyncio.run(run_edge_tts(meta["script"], raw_mp3))
    clamped = max(0.85, min(1.85, SPEED))
    subprocess.check_call([
        "ffmpeg", "-y", "-v", "error", "-i", str(raw_mp3),
        "-af", f"silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.08,areverse,atempo={clamped},loudnorm=I=-16:TP=-1.5:LRA=8",
        "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", str(vo_wav)
    ])
    dur = ffprobe_dur(vo_wav)
    # Word-proportional Devanagari caption chunks (6-8 words per card)
    words = meta["script"].split()
    chunk_sz = 7
    chunks = [" ".join(words[i:i + chunk_sz]) for i in range(0, len(words), chunk_sz)]
    total_chars = max(1, sum(len(c) for c in chunks))
    t = 0.0
    segs = []
    for c in chunks:
        cdur = dur * (len(c) / total_chars)
        segs.append((t, min(dur, t + cdur), c))
        t += cdur
    write_srt(segs, OUT / "captions.srt")

    w, h = (1080, 1920) if ASPECT == "9x16" else (1280, 720)
    base_mp4 = WORK / "base.mp4"
    # Rich animated gradient background canvas + voiceover (handles arbitrary video duration cleanly)
    subprocess.check_call([
        "ffmpeg", "-y", "-v", "error",
        "-f", "lavfi", "-i", f"color=c=#0f1526:s={w}x{h}:r=24:d={dur:.2f}",
        "-i", str(vo_wav),
        "-vf", "drawbox=x=0:y=ih*0.35:w=iw:h=ih*0.30:color=#1f2b4d@0.45:t=fill",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "160k", "-shortest", str(base_mp4)
    ])
    out_mp4 = OUT / "aicreatorx_rendered.mp4"
    render_with_subtitles(meta, base_mp4, segs, out_mp4, w, h, hook_banner=True)
    return meta


def mode_caption_existing():
    if not SRC_URL:
        raise ValueError("SOURCE_VIDEO_URL is required for caption_existing mode.")
    print(f"[cloud] Downloading source video: {SRC_URL}")
    src_mp4 = WORK / "source.mp4"
    with requests.get(SRC_URL, stream=True, timeout=180) as r:
        r.raise_for_status()
        with open(src_mp4, "wb") as f:
            for chunk in r.iter_content(chunk_size=1024 * 1024):
                if chunk:
                    f.write(chunk)

    print("[cloud] Transcribing audio with faster-whisper...")
    from faster_whisper import WhisperModel
    model = WhisperModel("small", device="cpu", compute_type="int8")
    segments_gen, info = model.transcribe(str(src_mp4), beam_size=3)
    segs = []
    full_text = []
    for seg in segments_gen:
        txt = seg.text.strip()
        if txt:
            segs.append((float(seg.start), float(seg.end), txt))
            full_text.append(txt)
    transcript = " ".join(full_text)
    print(f"[cloud] Detected language={info.language}, segments={len(segs)}")
    write_srt(segs, OUT / "captions.srt")
    meta = make_metadata(f"{TOPIC}\n\nTranscript:\n{transcript}")
    meta["detected_language"] = info.language
    meta["transcript"] = transcript
    make_covers(meta)
    w, h = (1080, 1920) if ASPECT == "9x16" else (1280, 720)
    out_mp4 = OUT / "aicreatorx_rendered.mp4"
    render_with_subtitles(meta, src_mp4, segs, out_mp4, w, h, hook_banner=True)
    return meta


def main():
    meta = mode_caption_existing() if MODE == "caption_existing" else mode_topic_to_video()
    (OUT / "metadata.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    summary = (
        f"# AI CreatorX Cloud Render Ready\n\n"
        f"- **Mode:** `{MODE}` | **Aspect:** `{ASPECT}`\n"
        f"- **Title:** {meta.get('title', '')}\n"
        f"- **Hook:** {meta.get('hook', '')}\n"
        f"- **Tags:** {', '.join(meta.get('tags', []))}\n\n"
        f"## Caption\n\n{meta.get('caption', '')}\n\n"
        f"Assets attached: `aicreatorx_rendered.mp4`, `captions.srt`, `thumbnail_16x9.png`, `cover_9x16.png`, `metadata.json`.\n"
    )
    (OUT / "SUMMARY.md").write_text(summary, encoding="utf-8")
    print("[cloud] COMPLETE ->", list(p.name for p in OUT.iterdir()))


if __name__ == "__main__":
    main()
