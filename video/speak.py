"""Says lines and notes when each word is spoken. Used by build.ts.

Reads [{"text", "before", "after", "file"}] from stdin, and writes file.mp3 and file.json next to each other.
It sends the text to Microsoft's online Read Aloud voices, which are free, or to ElevenLabs.
"""
import asyncio, json, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import elevenlabs

VOICE = sys.argv[1]
if VOICE == "--name":  # What to call the voice in the names of the recordings.
    print(elevenlabs.identity())
    sys.exit()
if VOICE.startswith("elevenlabs"):
    elevenlabs.record_all(json.load(sys.stdin))
    sys.exit()

import edge_tts


async def say(line, limit):
    path = Path(line["file"])
    async with limit:
        for attempt in range(4):
            try:
                sound, words = b"", []
                speech = edge_tts.Communicate(line["text"], VOICE, boundary="WordBoundary")
                async for part in speech.stream():
                    if part["type"] == "audio":
                        sound += part["data"]
                    elif part["type"] == "WordBoundary":
                        start = part["offset"] / 10000
                        words.append({"text": part["text"], "start": round(start), "end": round(start + part["duration"] / 10000)})
                if not sound or not words:
                    raise RuntimeError("no sound")
                path.with_suffix(".mp3").write_bytes(sound)
                path.with_suffix(".json").write_text(json.dumps(words))
                return
            except Exception:
                if attempt == 3:
                    raise
                await asyncio.sleep(2 + attempt * 2)


async def main():
    limit = asyncio.Semaphore(4)
    await asyncio.gather(*(say(line, limit) for line in json.load(sys.stdin)))


asyncio.run(main())
