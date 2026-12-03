#!/usr/bin/env python3
"""The voice from ElevenLabs. Used by record-narration.py and video/speak.py.

    storage/voice/bin/python scripts/elevenlabs.py check              # the key, the voice and the credits. Free
    storage/voice/bin/python scripts/elevenlabs.py sample             # a short sample in storage/voice-samples
    storage/voice/bin/python scripts/elevenlabs.py sample "My text"

Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID in .env. What is recorded is sent to ElevenLabs.
"""
import base64, hashlib, json, os, re, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AT_ONCE = 3
SAMPLE = (
    "Hi, I'm Sanal. Welcome to Inovaare Delegation Oversight. A health plan can delegate the work, but not its "
    "accountability. So we evaluate, approve, monitor and correct. In FDR Audit you'll request a universe, choose a "
    "sample, and record each finding. And if something isn't right, you'll open a CAP, and follow it until it's fixed."
)


def setting(name, default=""):
    if os.environ.get(name):
        return os.environ[name]
    file = ROOT / ".env"
    for line in file.read_text("utf8").splitlines() if file.exists() else []:
        match = re.match(rf"\s*{name}\s*=\s*(\"[^\"]*\"|'[^']*'|[^#]*)", line)
        if match and match[1].strip().strip("\"'"):
            return match[1].strip().strip("\"'")
    return default


def config():
    key, voice = setting("ELEVENLABS_API_KEY"), setting("ELEVENLABS_VOICE_ID")
    if not key or not voice:
        sys.exit("Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID in .env first.")
    settings = {
        "stability": float(setting("ELEVENLABS_STABILITY", "0.5")),
        "similarity_boost": float(setting("ELEVENLABS_SIMILARITY", "0.75")),
        "style": float(setting("ELEVENLABS_STYLE", "0")),
        "speed": float(setting("ELEVENLABS_SPEED", "1")),
        "use_speaker_boost": True,
    }
    return key, voice, setting("ELEVENLABS_MODEL", "eleven_multilingual_v2"), settings


def call(path, key, body=None):
    request = urllib.request.Request(
        setting("ELEVENLABS_URL", "https://api.elevenlabs.io") + path,
        data=None if body is None else json.dumps(body).encode(),
        headers={"xi-api-key": key, "content-type": "application/json"},
    )
    for attempt in range(5):
        try:
            with urllib.request.urlopen(request, timeout=180) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            # Busy, or a fault on their side. Nothing was made, so it's safe to ask again.
            if attempt < 4 and error.code in (429, 500, 502, 503):
                time.sleep(3 * (attempt + 1))
                continue
            said = error.read().decode(errors="replace")[:300]
            raise SystemExit(f"ElevenLabs refused {path.split('?')[0]} ({error.code}): {said}")


def identity():
    """Changes when another voice, model or setting would sound different."""
    _, voice, model, settings = config()
    return "elevenlabs|" + hashlib.sha1(json.dumps([voice, model, settings], sort_keys=True).encode()).hexdigest()[:12]


def credits_left(key):
    plan = call("/v1/user/subscription", key)
    return plan["character_limit"] - plan["character_count"], plan["tier"]


def words_of(alignment):
    """[{"text", "start", "end"}] in milliseconds, from the time of every letter."""
    words, word = [], None
    for letter, start, end in zip(
        alignment["characters"], alignment["character_start_times_seconds"], alignment["character_end_times_seconds"]
    ):
        if letter.isspace():
            word = None
            continue
        if word is None:
            word = {"text": "", "start": round(start * 1000), "end": 0}
            words.append(word)
        word["text"] += letter
        word["end"] = round(end * 1000)
    return words


def say(text, before="", after=""):
    """The recording (MP3) and its words. The text before and after only helps the voice to find the right tone."""
    key, voice, model, settings = config()
    body = {"text": text, "model_id": model, "voice_settings": settings}
    if before:
        body["previous_text"] = before
    if after:
        body["next_text"] = after
    answer = call(f"/v1/text-to-speech/{voice}/with-timestamps?output_format=mp3_44100_128", key, body)
    words = words_of(answer.get("alignment") or {"characters": [], "character_start_times_seconds": [], "character_end_times_seconds": []})
    sound = base64.b64decode(answer["audio_base64"])
    if not sound or not words:
        raise SystemExit("ElevenLabs sent no sound")
    return sound, words


def record_all(lines):
    """Records [{"text", "before", "after", "file"}] as file.mp3 and file.json, if there are enough credits."""
    key = config()[0]
    need = sum(len(line["text"]) for line in lines)
    left, _ = credits_left(key)
    print(f"ElevenLabs: {len(lines)} recordings, {need:,} characters. {left:,} credits left.", flush=True)
    if need > left:
        raise SystemExit("There aren't enough credits. Nothing was recorded.")

    def one(line):
        sound, words = say(line["text"], line.get("before", ""), line.get("after", ""))
        path = Path(line["file"])
        path.with_suffix(".mp3").write_bytes(sound)
        # Written last: a recording counts as finished when this file is there.
        path.with_suffix(".json").write_text(json.dumps(words))

    with ThreadPoolExecutor(AT_ONCE) as pool:
        list(pool.map(one, lines))


def check():
    key, voice, model, _ = config()
    found = call(f"/v1/voices/{voice}", key)
    print(f"Voice: {found['name']} ({found['category']})")
    if found["category"] == "professional":
        state = ((found.get("fine_tuning") or {}).get("state") or {}).get(model)
        print(f"Ready for {model}: {state or 'not stated'}")
    left, tier = credits_left(key)
    print(f"Plan: {tier}, {left:,} credits left")


if __name__ == "__main__":
    command = sys.argv[1] if len(sys.argv) > 1 else ""
    if command == "check":
        check()
    elif command == "sample":
        sys.path.insert(0, str(Path(__file__).parent))
        from narration_words import spoken

        folder = ROOT / "storage/voice-samples"
        folder.mkdir(parents=True, exist_ok=True)
        text = spoken(sys.argv[2] if len(sys.argv) > 2 else SAMPLE)
        name = hashlib.sha1(f"{identity()}|{text}".encode()).hexdigest()[:8]
        record_all([{"text": text, "file": str(folder / name)}])
        print(folder / f"{name}.mp3")
    else:
        sys.exit(__doc__)
