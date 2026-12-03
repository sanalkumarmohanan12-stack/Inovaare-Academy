#!/usr/bin/env python3
"""Records the steps of a course that have no recording, in the voice the other courses use.

    python3 -m venv storage/voice && storage/voice/bin/pip install edge-tts==7.3.1 mutagen   # once
    storage/voice/bin/python scripts/record-narration.py "Product/<product>/Training/<course>"
    npm run course:import -- --replace "Product/<product>/Training/<course>"

It sends the narration to Microsoft's online Read Aloud voices, so get approval for confidential text
first. --list shows what would be sent, and sends nothing. --again also records the steps that have a
recording, to change the voice. Steps with a video keep it.

--elevenlabs uses the voice from ElevenLabs (see elevenlabs.py). This uses credits and sends them the text.
Recordings that were made before aren't paid for again.
"""
import asyncio, hashlib, json, sys
from pathlib import Path

import elevenlabs
from narration_words import spoken

VOICE = "en-US-AvaNeural"


async def record(text, path):
    import edge_tts

    for attempt in range(4):
        try:
            part = path.with_suffix(".part")
            await asyncio.wait_for(edge_tts.Communicate(spoken(text), VOICE).save(str(part)), 90)
            part.replace(path)
            return
        except Exception:
            if attempt == 3:
                raise
            await asyncio.sleep(2 + attempt * 2)


async def main():
    folders = [Path(a) for a in sys.argv[1:] if not a.startswith("--")]
    if not folders:
        sys.exit(__doc__)
    for folder in folders:
        file = folder / "course.json"
        course = json.loads(file.read_text("utf8"))
        lessons = [l["steps"] for m in course["modules"] for l in m["lessons"]]
        again = "--again" in sys.argv
        steps = [s for l in lessons for s in l if not s.get("video") and (again or not s.get("audio"))]
        length = sum(len(spoken(s["narration"])) for s in steps)
        print(f"{folder.name}: {len(steps)} steps to record, {length:,} characters")
        if "--list" in sys.argv:
            print(*(f"  {spoken(s['narration'])}" for s in steps), sep="\n")
            continue
        from mutagen.mp3 import MP3

        (folder / "media").mkdir(exist_ok=True)
        if "--elevenlabs" in sys.argv:
            voice, lines = elevenlabs.identity(), {}
            for lesson in lessons:
                for i, step in enumerate(lesson):
                    if not any(step is s for s in steps):
                        continue
                    text = spoken(step["narration"])
                    path = folder / "media" / hashlib.sha1(f"{voice}|{text}".encode()).hexdigest()[:12]
                    near = lambda k: spoken(lesson[k]["narration"]) if 0 <= k < len(lesson) else ""
                    lines[path] = {"text": text, "before": near(i - 1), "after": near(i + 1), "file": str(path)}
                    step["audio"] = f"media/{path.name}.mp3"
            new = [line for path, line in lines.items() if not path.with_suffix(".json").exists()]
            if new:
                elevenlabs.record_all(new)
            for step in steps:
                step["audioMs"] = round(MP3(folder / step["audio"]).info.length * 1000)
            file.write_text(json.dumps(course, ensure_ascii=False, indent=2) + "\n", "utf8")
            continue

        limit = asyncio.Semaphore(4)

        async def one(step):
            name = hashlib.sha1(f"{VOICE}|{spoken(step['narration'])}".encode()).hexdigest()[:12] + ".mp3"
            path = folder / "media" / name
            async with limit:
                if not path.exists():
                    await record(step["narration"], path)
            step["audio"], step["audioMs"] = f"media/{name}", round(MP3(path).info.length * 1000)

        await asyncio.gather(*(one(s) for s in steps))
        file.write_text(json.dumps(course, ensure_ascii=False, indent=2) + "\n", "utf8")


asyncio.run(main())
