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

## Cartoons

A plan with `export const style = "cartoon"` is drawn by `cartoon/` instead of `src/`. It exports `parts`, so that one plan can
fill several parts of a course. `cartoon/scene.ts` has the kinds of scenes, and the panels `tiles` and `layers` work too.

- `cartoon/people.tsx` draws the people, with poses and moods. `cartoon/things.tsx` has the things, and `cartoon/sets.tsx` the
  places. All of it is code, so there are no pictures to license.
- In a `story`, people, things, speech bubbles and notes come and go with the voice (`at`, `untilAt`), and `moves` tells
  people what to do. The picture is 1740 × 850, and people stand on y = 800.
- A step with a `quiz` is a question for the player. Its `say` is the question and `because` the explanation. Both are recorded.
  Its `scene` is a still picture, and can be left out.

A change in `cartoon/`, `src/kit.tsx`, `src/scene.ts` or `src/scenes.tsx` renders all cartoons again (about 20 minutes for
HIPAA). Old files stay in the course's `media` folder until you delete them.

## The Elevate look

A plan with `export const style = "elevate"` is drawn by `elevate/`: wide motion graphics of 2496 × 960 (2.6 : 1, the shape
of the lesson player's stage), so the video fills the frame on the page. Every edge ends in the stage colour, so in full
screen, where the stage is higher than the video, the room above and below doesn't show as bars. `elevate/scene.ts` has
the kinds of scenes (orbit, journey, chain, stack, stairs, split, venn, bars, grid100, sample, formula, heat, trend, table,
tree, timeline, decision, cards, profile, quad, lanes, stage, compare); cues work as above. Its plan for "Understand
Delegation Oversight" is in `Product/Delegation Oversight/Elevate/understand-delegation-oversight`.

Its pictures are 3D: Microsoft's Fluent Emoji (MIT licence, `pictures/LICENSE.md`). Give a card, hub or tile a `pic`
instead of an `icon`. `stage` places pictures anywhere, each coming in on its cue, with lines between them (`carry`
sends a coin or a paper along one), dashed areas such as "In network", badges such as a tick or a cross, and pictures
that grey out (`out`) or leave (`gone`). `compare` fills a table of products a column at a time, with 3D ticks and
crosses. People are never the yellow emoji colour. To add a picture, add a line to `pictures/fetch.ts` and run
`npx tsx pictures/fetch.ts`; it downloads what's missing and writes `elevate/pictures.ts`.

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

## The admin page

`make.ts` renders one scene at a time for the admin page ([docs/admin-tool.md](../docs/admin-tool.md)).

## Licence

Remotion is free for individuals, for companies with up to three employees, for non-profits, and for trying it out. Other
companies need a company licence: https://remotion.dev/docs/license.

## The leadership presentation

`presentation/` holds the animated clips of `presentation.html` (in the project folder): the twins Ally and Apex in 3D,
made with `@remotion/three`. The names are in `presentation/twins.tsx`.

```bash
cd video
npx tsx presentation/render.ts                 # every clip, into ../presentation-media
npx tsx presentation/render.ts --only=climb    # one clip
```
