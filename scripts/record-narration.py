#!/usr/bin/env python3
"""Records the steps of a course that have no recording, in the voice the other courses use.

    python3 -m venv storage/voice && storage/voice/bin/pip install edge-tts==7.3.1 mutagen   # once
    storage/voice/bin/python scripts/record-narration.py "Product/<product>/Training/<course>"
    npm run course:import -- --replace "Product/<product>/Training/<course>"

It sends the narration to Microsoft's online Read Aloud voices, so get approval for confidential text
first. --list shows what would be sent, and sends nothing. To record a step again, remove its "audio"
and "audioMs" from course.json.
"""
import asyncio, hashlib, json, re, sys
from pathlib import Path

VOICE = "en-US-AvaNeural"


def spoken(text):
    """Spellings that make the voice say our words correctly. The first is the same as in src/lib/speech.ts."""
    for pattern, say in [
        (r"Inovaare", "Innov air"), (r"Elavate", "Elevate"), (r"\bNOVI\b", "Novee"),
        (r"\bPre-Del\b", "Pre-Dell"), (r"\bDO Task\b", "D.O. Task"),
        (r"\bCAPs\b", "caps"), (r"\bCAP\b", "cap"), (r" – ", ", "),
    ]:
        text = re.sub(pattern, say, text)
    return text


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
    folders = [Path(a) for a in sys.argv[1:] if a != "--list"]
    if not folders:
        sys.exit(__doc__)
    for folder in folders:
        file = folder / "course.json"
        course = json.loads(file.read_text("utf8"))
        steps = [s for m in course["modules"] for l in m["lessons"] for s in l["steps"] if not s.get("audio")]
        print(f"{folder.name}: {len(steps)} steps without a recording")
        if "--list" in sys.argv:
            print(*(f"  {spoken(s['narration'])}" for s in steps), sep="\n")
            continue
        from mutagen.mp3 import MP3

        (folder / "media").mkdir(exist_ok=True)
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
