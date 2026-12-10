# The admin page

On **Admin** (`/admin`), the training team makes trainings inside the app: it adds a tile to the library, writes sections
and topics, makes the videos, looks at a preview and publishes.

**Trainings that were imported from a folder, such as HIPAA and Delegation Oversight, are protected.** The page shows them,
but none of its functions can change them. `startTraining` refuses a tile that has courses, `getTraining` only finds
trainings that were made here, and a new course never takes the address of another one.

## Set up

1. `npm run admin:add -- name@example.com` lets someone with an account use the page. `--remove` takes it back.
   For everyone else, the page, its actions and its routes don't exist.
2. Animated videos need the two installs in [video/README.md](../video/README.md): Remotion's packages in `video/`, and
   the voice in `storage/voice`.
3. `ANTHROPIC_API_KEY` connects Claude. It suggests sections and topics, writes the steps of a topic and designs scenes.
   NOVI answers with Claude too then. Without it, authors write by hand, and the first pictures come from their words.
4. `HEYGEN_API_KEY` and the IDs below it in `.env.example` connect the instructor's videos and voice. HeyGen's API has its
   own balance, apart from the website's credits. `HEYGEN_MAX_MINUTES_PER_MONTH` limits the video.

## Steps that an author can add

| Step | Made by | Cost |
| --- | --- | --- |
| Animated video | Remotion on our own server, with Ava's or Sanal's voice | Ava: nothing. Sanal: HeyGen's voice |
| Product walkthrough | Uploaded screenshots or screen recordings, or a Guideflow walkthrough (its HTML file or its link) that Claude turns into steps with a box around the place to click | The voice, as above. Guideflow: one call to Claude |
| Instructor video | HeyGen | HeyGen's video. The page asks first |
| Your own video | An uploaded MP4 | Nothing |
| Question | Choose the answer, or sort cards | The voice, as above |

### Claude without a key

With `CLAUDE_SIGN_IN="on"`, the admin page reaches Claude through the sign-in of Anthropic's `ant` tool on the same
computer (`ant auth login`, once, in a terminal), instead of `ANTHROPIC_API_KEY`. It is billed to the Claude Console
organization chosen at the sign-in, which needs credit, as with a key. NOVI still needs a key, so learners' questions are
never paid through someone's sign-in.

### Paying with the HeyGen website plan

An API key spends the API's own balance, which is apart from the credits of the HeyGen website plan. HeyGen doesn't let
apps sign in to the website account (its MCP sign-in is only for AI tools such as Claude), but its own command-line tool
can. With `HEYGEN_CREDITS="plan"` the worker calls that tool instead of the API, and the plan pays:

1. `curl -fsSL https://static.heygen.ai/cli/install.sh | bash` installs `~/.local/bin/heygen` (`HEYGEN_CLI` points
   elsewhere).
2. `heygen auth login --oauth` signs in once in the browser. If the sign-in ends, the page says so; sign in again.
3. The admin page then shows the plan's credits.

It works only on the computer where the tool is signed in, so it suits a demo. A hosted site needs the API key.

### Using a video HeyGen already made

The app waits up to an hour for an instructor video. If HeyGen finishes later, or the connection drops, the video is
still in HeyGen. Under an instructor step without a video, "Already made in HeyGen? Use that video" takes the link
from HeyGen's video page (or just its ID). The app checks that the video is finished, downloads it and saves it as the
step's video for the words the step has now. Getting a finished video costs no credits.

## How it works

- A `Training` holds the whole draft as JSON (`src/lib/studio/draft.ts`). The page saves it a second after each change.
  `version` stops two people from overwriting each other.
- The side panel has three levels: Section › Subsection › Topic. "Add a subsection" in a section starts one; a topic's
  `module` names its subsection, and topics that follow each other with the same name make it up. A section without
  subsections keeps its topics directly under it. Publishing makes each subsection a module whose `part` is the section,
  so learners see the same three levels in their topic tree. The Product Walkthrough works as before: each of its
  subsections is a course of its own.
- Every video and recording is a `StudioJob`. Its ID is a hash of what it is made from. So a changed step needs a new
  one, going back finds the old one, and nothing is made or paid for twice.
- A worker makes them (`src/lib/studio/worker.ts`). The app starts it as a process of its own, and it stops after a minute
  without work. Its log is `storage/studio/worker.log`. On a host that can't start processes, set
  `STUDIO_WORKER=external` and run `npm run studio:worker` in a container with the same database and files.
- Animated video from a description: when Claude is connected, a new animated video step starts with one box, "What is
  the video about?". Claude writes the title, what the voice says and the picture (`writeVideo` in `writer.ts`), and the
  video is made with the voice right away. "Write it myself" shows the usual fields. Each description costs one call to
  Claude, a few cents.
- Guideflow walkthroughs: the attachment area under Product Walkthrough (and on the first screen of a new training)
  takes the HTML file that Guideflow downloads for a walkthrough, dropped on it or chosen, (`src/lib/studio/guideflow.ts`). That file holds only a picture per step, with Guideflow's
  blue bubble and a blue ring or dot drawn into it, and no text or positions. So the app cuts each picture out of
  Guideflow's player, finds the ring by its color, and leaves out a picture that repeats the one before. Claude then
  looks at all the screens in one call (`writeWalkthrough` in `writer.ts`) and writes a new subsection: a short animated
  overview ("Start here"), the screens as steps in topics of one task each ("Walkthrough"), with the place to click and
  2 to 4 sentences for the voice, and three questions as its knowledge check. A box that isn't near Guideflow's ring is
  replaced by one around the ring. The page puts the subsection in the draft when it is ready. With Ava's voice, the
  worker makes the recordings and the animated videos right away; with Sanal's, the author makes them as usual. The
  bubble stays in the screenshots, so check every step before publishing.
- The same area, and the "Product walkthrough" step in any topic, also take Guideflow's link to a walkthrough
  (`https://app.guideflow.com/player/...`). The server reads the walkthrough from Guideflow's player page: clean
  pictures without the bubble, the caption of each step and where its hotspot is (`screensOfLink`). It only fetches from
  guideflow.com and Guideflow's picture storage, and the walkthrough has to be shared publicly.
- The "Product walkthrough" step in a topic offers four ways: screenshots, screen recordings (each a "Your own video"
  step), a Guideflow HTML file, or a Guideflow link. The last two become steps of that topic, not a new subsection:
  Claude writes a step per screen, with the voice's words and the place to click, and the page adds them after the
  topic's steps (40 at most).
- Animated videos: an author or Claude fills a simple scene (`scene.ts`), and `video/studio.ts` turns it into the same
  cartoons as in the HIPAA training. Claude never writes code that runs.
- Publishing writes the course with `saveCourse`, as the importer does. Topics keep their learners' progress. Each published
  version is kept in `TrainingRelease`. If a deleted topic has progress, the page asks first.
- Each training is also kept in the Product folder, as the imported ones are (`src/lib/studio/folder.ts`):
  `Product/<tile>/Training/0-<slug>/` holds `course.json` (what is finished, ready for `npm run course:import`),
  `draft.json` (the whole draft) and `media/` (videos, recordings and screenshots with readable names, such as
  `01-02-open-a-new-intake.mp3`). It is written after each save and each finished video. The app lists its own files
  in `.elevate.json` and only ever deletes those, so files you put there stay. A folder with a `course.json` that the
  app didn't make is left alone, and deleting a training leaves its folder. `TRAINING_FOLDER` moves it or turns it off;
  with Vercel Blob it is off.
- Formatted text: a step's title and the words next to the instructor have a small toolbar (`rich-field.tsx`): bold,
  italic, underline, strikethrough, a font, a size, a text colour, a background, and clearing the formatting. Shift+Enter
  starts a new line; in the words, Enter starts a new point. They are kept as a small, safe part of HTML
  (`src/lib/rich-text.ts`): `cleanRich` rebuilds the text with only what is allowed, wherever it is shown (`Rich`), so it
  can't run a script. Lengths count the words, not the formatting. Where plain text is needed, such as file names, the
  label of an animated video and screen readers, `plainOf` takes the formatting away, so formatting a title never makes
  a video again.
- `src/components/admin/` has the screens.

## The training format

Every product uses the same format, and Delegation Oversight is the example to follow.

```
Product            Delegation Oversight
  Course           Pre-Delegation               one part of the product
    Module         Intake and assignment        a heading that groups lessons
      Lesson       Assign an Oversight Manager  one task, one to three minutes, often for one job role
        Step       Choose the Oversight Manager one thing to see, hear or click
```

A course is one of two kinds (`Course.kind`):

| Kind | What it holds | In the learner's topics panel |
| --- | --- | --- |
| `INTRODUCTION` | Meet the instructor, the subject itself (for Delegation Oversight: what delegation means, FDRs, who is responsible, the oversight cycle), then the product in brief | First. Its modules are the headings, with their lessons always showing |
| `WALKTHROUGH` | The real screens, task by task | Under "Product walkthrough". Each course is a part that opens and closes |

A product should have one introduction and as many walkthroughs as it needs. Learners see lessons as
"topics". They pick any topic on the left, and it plays on the right. Nobody has to enroll: completing
a topic enrolls the person in its course.

A step is one of four kinds:

| Kind | Learner sees | In Try it | Needs |
| --- | --- | --- | --- |
| `CARD` | Words on a dark background, with the instructor's photo | Continue | Title, narration |
| `LOOK` | A screenshot. If there is a target, the player moves in on it | Continue | Title, narration, screenshot. Target is optional |
| `CLICK` | A screenshot, with the pointer moving to the target | Has to click the target | Title, narration, screenshot, target |
| `QUIZ` | A question on a dark background, with the instructor's photo | Has to answer it | Title, narration (the question), answers and explanation. A picture is optional |

Questions are in `LessonSection.quiz`, in the format of `src/lib/quiz.ts`: `choice` (one or more right answers), `sort` (two
groups) or `spot` (places to find in a picture). A lesson with a `passMark` (a percentage) is an assessment, and can't have
a `spot` question. Learners' tries are in `QuizAttempt`.

Any step can also have **bullets** (up to 8 short points), a **note** (one thing to remember) and a
**recording**. On a card, the note is the line under the title.

A card can have a **video** of the instructor (MP4) instead of a recording. It has to say the narration,
word for word, because the narration is also the caption. The video is wide (16:9),
with the instructor in the middle. On a `POINTS` card they stand on the left, with the words on the right.

A card's bullets can be drawn as a picture (`LessonSection.layout`):

| Layout | Looks like | Good for |
| --- | --- | --- |
| `POINTS` | A list. This is the default | Short points |
| `CHAIN` | Boxes joined by arrows | Who passes work to whom |
| `CYCLE` | Boxes around a ring, with the title in the middle | Steps that repeat |
| `GRID` | Separate boxes | Terms, roles, parts of the product |

The learners' frame always has the shape 16:9 (`src/components/lesson-player/frame.ts`), and only its size follows the window.
Make every video 1920 × 1080, and it fills the frame. The admin page says so if an uploaded one has another shape.

`SCENE` is different: it has no bullets, and its video fills the card. These are the animated lessons made in `video/`.
The admin page makes them too.

In `CHAIN`, `CYCLE` and `GRID`, write each bullet as `Name – description`. Each box appears when the
narration says its name, so use the same names, in the same order, in the narration.

A lesson usually opens with a `CARD` that says what the learner will do. Narration is spoken, so it
should be one to three short sentences. A `CLICK` step should end by saying what to click.

## Later

- **Guideflow's API**, when the company's account is available, for walkthroughs that aren't shared publicly. The link
  reads the player page, which Guideflow can change.
- A screen for adding admins, and an approval step by an expert before publishing.
- Other questions (finding places in a picture), and bringing imported courses into the page, if that is wanted.
- The free Ava voice isn't meant for a hosted product. Before hosting, use Azure Speech, which has the same voice.
