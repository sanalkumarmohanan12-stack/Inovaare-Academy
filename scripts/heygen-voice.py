"""Cuts recordings made with HeyGen into the spoken lines that video/build.ts uses (VOICE=heygen).

HeyGen charges at least one credit for each recording, so several lines are recorded in one go, with an
empty line between them. This keeps HeyGen's answer and its sound in storage/heygen, and cuts them here.

  cd video && npx tsx lines.ts "<course folder>" > lines.json
  storage/voice/bin/python scripts/heygen-voice.py lines.json <answer.json> ...

The answers are from create_speech with with_timestamps, as JSON.
"""
import array, hashlib, json, os, platform, re, subprocess, sys, tempfile, urllib.request, wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
KEEP = ROOT / "storage/heygen"
CACHE = ROOT / "video/cache"
QUIET = 150  # Sound below this is silence. Speech is in the thousands.


def letters(text):
    return re.sub(r"[^a-z0-9]", "", text.lower())


def ffmpeg(*args):
    system = {"Darwin": "darwin", "Linux": "linux"}[platform.system()]
    machine = "arm64" if platform.machine() in ("arm64", "aarch64") else "x64"
    tools = next((ROOT / "video/node_modules/@remotion").glob(f"compositor-{system}-{machine}*"))
    env = {**os.environ, "DYLD_LIBRARY_PATH": str(tools), "LD_LIBRARY_PATH": str(tools)}
    subprocess.run([str(tools / "ffmpeg"), "-v", "error", "-y", *args], cwd=tools, env=env, check=True)


def keep(answer):
    """The answer and its sound. HeyGen's link may stop working, so both are kept."""
    KEEP.mkdir(parents=True, exist_ok=True)
    name = hashlib.sha1(answer["audio_url"].encode()).hexdigest()[:12]
    sound = KEEP / f"{name}.wav"
    (KEEP / f"{name}.json").write_text(json.dumps(answer))
    if not sound.exists():
        with urllib.request.urlopen(answer["audio_url"]) as reply:
            sound.write_bytes(reply.read())
    with wave.open(str(sound)) as wav:
        if wav.getsampwidth() != 2 or wav.getnchannels() != 1:
            raise SystemExit(f"{sound} isn't 16-bit mono")
        return wav.getframerate(), array.array("h", wav.readframes(wav.getnframes()))


def silence(samples, rate, start, end):
    """The middle of the longest silence between two moments, so that a cut never touches a word."""
    size = rate // 100
    best, run = (0, 0), 0
    for i in range(int(start * rate), int(end * rate) - size, size):
        loud = sum(abs(v) for v in samples[i : i + size]) / size > QUIET
        run = 0 if loud else run + 1
        best = max(best, (run, i + size))
    if best[0] < 5:
        raise SystemExit(f"There is no silence between {start:.2f} and {end:.2f} seconds")
    return (best[1] - best[0] * size / 2) / rate


def find(line, words):
    """The first and last word of a line in a recording."""
    want = letters(line)
    for first in range(len(words)):
        said = ""
        for last in range(first, len(words)):
            said += letters(words[last]["text"])
            if said == want:
                return first, last
            if not want.startswith(said):
                break
    return None


def cut(line, words, span, rate, samples):
    first, last = span
    own = words[first : last + 1]
    start, end = own[0]["start_time"], own[-1]["end_time"]
    before = words[first - 1]["end_time"] if first else 0
    after = words[last + 1]["start_time"] if last + 1 < len(words) else len(samples) / rate
    begin = silence(samples, rate, before, start) if first else 0
    stop = silence(samples, rate, end, after) if last + 1 < len(words) else after
    piece = samples[int(begin * rate) : int(stop * rate)]
    fade = rate // 100
    for i in range(fade):  # So that a cut never clicks.
        piece[i] = piece[i] * i // fade
        piece[-1 - i] = piece[-1 - i] * i // fade
    name = hashlib.sha1(f"heygen|{line}".encode()).hexdigest()[:12]
    with tempfile.TemporaryDirectory() as folder:
        part = Path(folder) / "line.wav"
        with wave.open(str(part), "wb") as wav:
            wav.setnchannels(1), wav.setsampwidth(2), wav.setframerate(rate)
            wav.writeframes(piece.tobytes())
        ffmpeg("-i", str(part), "-c:a", "libmp3lame", "-b:a", "128k", str(CACHE / f"{name}.mp3"))
    at = lambda seconds: round((seconds - begin) * 1000)
    times = [{"text": w["text"], "start": max(0, at(w["start_time"])), "end": at(w["end_time"])} for w in own]
    (CACHE / f"{name}.json").write_text(json.dumps(times))
    print(f"{begin:7.2f}-{stop:6.2f}  silence {start - begin:.2f} and {stop - end:.2f}  {line[:60]}")


def main():
    lines = [line for lesson in json.loads(Path(sys.argv[1]).read_text()) for line in lesson["lines"]]
    CACHE.mkdir(parents=True, exist_ok=True)
    for file in sys.argv[2:]:
        answer = json.loads(Path(file).read_text())
        rate, samples = keep(answer)
        words, done = answer["original_words"], 0
        for line in dict.fromkeys(lines):
            span = find(line, words)
            if span:
                cut(line, words, span, rate, samples)
                done += span[1] - span[0] + 1
        print(f"{file}: {done} of {len(words)} words used")


main()
