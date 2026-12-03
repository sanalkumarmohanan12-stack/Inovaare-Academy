# Animated lessons

Turns a lesson plan into videos with [Remotion](https://remotion.dev), and puts them in the course. This folder has
no content: the plans are in the course folders, which aren't in Git.

```bash
cd video
npm install
python3 -m venv ../storage/voice && ../storage/voice/bin/pip install edge-tts mutagen   # the voice, only once

C="../Product/Delegation Oversight/Training/0-introduction"
npx tsx build.ts "$C" --check                        # only checks the plan, and says how long it is
npx tsx build.ts "$C" --stills=/tmp/stills --at=1    # a picture of every scene, to look at first
npx tsx build.ts "$C"                                # the videos, and course.json
cd .. && npm run course:import -- --replace "Product/Delegation Oversight/Training/0-introduction"
```

`--only=slug,slug` takes only some lessons. Scenes that haven't changed aren't rendered again, but a change in `src/`
renders all of them.

## The plan

`scenes.ts` exports `module`, the part of the course whose lessons are replaced, and `lessons`. A step has a title,
the words (`say`) and a scene. `src/scene.ts` has the kinds of scenes.

- Everything appears when the voice says its cue: `at: "the next words"`. The words have to be in `say`. The build
  stops if they aren't.
- A question or a match has one `|` in `say`. The learner gets 4.5 seconds there to think.
- The build also stops if words don't fit into their box, or if a video flickers.

The first build downloads the browser that Remotion renders with (140 MB). Don't use the normal Chrome instead: when the
computer is busy, it garbles single pictures, and the videos flicker.

## The voice

The free voice is Microsoft's Ava, through `edge-tts`. This sends the words to Microsoft. The recordings are in
`cache/`, each with the time of every word. The pictures follow the voice, so another one
needs no other change.

For the instructor's own voice, the lines are recorded with HeyGen and then cut:

1. `npx tsx lines.ts "$C" > /tmp/lines.json` lists the lines of every lesson.
2. Create speech with HeyGen, with word timings (`with_timestamps`) and an empty line between the lines. Record
   one lesson at a time, up to about 3,000 characters: one credit or more each. Recordings of 8,000 characters timed
   out, and may still have been charged. Save the answer as JSON.
3. `../storage/voice/bin/python ../scripts/heygen-voice.py /tmp/lines.json answer.json` cuts it into `cache/`. The whole
   recording stays in `storage/heygen`.
4. Put `VOICE=heygen` before the build. It stops and shows the lines that aren't recorded yet. Without `VOICE=heygen`,
   the lessons get the free voice again.

ElevenLabs works too, with a key and voice in `.env` and `VOICE=elevenlabs`. It uses one credit for each character, and
adding `--words` says how many first.

## Licence

Remotion is free for individuals, for companies with up to three employees, for non-profits, and for trying it out. Other
companies need a company licence: https://remotion.dev/docs/license.
