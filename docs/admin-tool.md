# Admin tool: what to build

The admin tool lets Inovaare's training team design courses inside the app: upload screenshots, write
what the instructor says, mark where learners click, and publish. This document is the plan for it.
Nothing described under "Screens" exists yet. Everything under "What is already there" does.

**Goal:** someone who has never written code can turn a folder of screenshots into a published lesson
that looks and works like the Delegation Oversight lessons.

**Not in the first version:** quizzes, certificates, approval steps, different content for customers,
employees and prospects, and several languages. "Later" says how each would fit.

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

`SCENE` is different: it has no bullets, and its video fills the card. These are the animated lessons made in `video/`.
The admin tool can show them, move them and replace the file, but the drawing itself is changed in the plan there.

In `CHAIN`, `CYCLE` and `GRID`, write each bullet as `Name – description`. Each box appears when the
narration says its name, so use the same names, in the same order, in the narration.

A lesson usually opens with a `CARD` that says what the learner will do. Narration is spoken, so it
should be one to three short sentences. A `CLICK` step should end by saying what to click.

## What is already there

| Part | Where | Use it for |
| --- | --- | --- |
| Tables | `prisma/schema.prisma`: `Product`, `Course`, `Module`, `Lesson`, `LessonSection` (the steps) | Storing content |
| Rules for content | `src/lib/course-package.ts`: `stepSchema`, `targetSchema`, `coursePackageSchema` | Checking forms, in the browser and again on the server |
| Files | `src/lib/media.ts`: `saveScreenshot`, `saveRecording`, `findMedia` | Uploads. It converts pictures to WebP and names each file after its content |
| File address | `GET /api/media/<name>`, signed-in people only | Showing screenshots and playing recordings |
| Import | `src/lib/import-course.ts`, `npm run course:import` | Loading a whole course, and as the pattern for saving a lesson |
| Player | `src/components/lesson-player/player.tsx` | Preview. Give it steps and it plays them |
| Diagrams | `src/components/lesson-player/diagram.tsx` | Showing a card's layout in the editor |
| Topics panel | `src/components/topics.tsx`, and `getOutline` in `src/lib/courses.ts` | The order learners see |
| Target geometry | `src/components/lesson-player/geometry.ts` | Drawing the target at any size |
| Sign-in and role | `src/lib/session.ts`: `requireUser`, and `User.role` | Base for `requireAdmin` |

Things to know before changing content:

- **Steps have no learner records.** Deleting and creating a lesson's steps again is safe.
- **Lessons do.** `LessonProgress` points at the lesson's id. Deleting a lesson deletes the record that
  people completed it. Renaming or moving a lesson keeps it.
- **Order is unique** within a course (modules) and within a module (lessons). To reorder, first give
  the rows temporary negative numbers, in one transaction, as `importCourse` does.
- **A target is four fractions** of the screenshot, `[left, top, right, bottom]`, from 0 to 1. An empty
  list means no target.
- **NOVI, search and the live instructor** read the same steps, so published changes reach them
  without extra work.

## Who can use it

`User.role` already exists, and `src/lib/auth.ts` already stops people from setting it themselves
(`input: false`). Nothing uses it yet. Admins are the people whose role is `ADMIN`.

- Add `requireAdmin()` beside `requireUser()`. Call it in every admin page, server action and route.
  Checking only in a layout isn't enough, because actions and routes don't go through layouts.
- For anyone else, admin pages answer "not found".
- Make the first admin with a script: `npm run admin:add -- name@example.com`. Later admins are added on
  the People screen. Nobody can remove the last admin.
- Show an **Admin** link in the top bar only to admins.

## Screens

### 1. Products: `/admin`

A list of the products. For each one: number of courses, how many are published, and how many lessons
have unpublished changes. Choosing a product opens its courses.

### 2. Product: `/admin/products/[slug]`

- The introduction first, then the walkthrough courses in order, each marked **Draft** or **Published**. Drag to reorder, with Move up and Move down
  buttons for the keyboard.
- **New course** asks for a kind (Introduction or Walkthrough), a title and a summary. The address (slug) comes from the title and can be
  changed until the course is first published.

### 3. Course: `/admin/courses/[id]`

- Title, summary, instructor, and Publish or Unpublish. The instructor is a person with a name and a photo
  (`Instructor`). NOVI is only the robot helper, so don't offer it as an instructor.
- The outline: modules with their lessons. Add, rename, reorder and delete both. Lessons can move between
  modules.
- For each lesson: job role, number of steps, length, and warnings ("2 steps need a target").
- **Publish** is available when every lesson passes `stepSchema` and the course has at least one lesson.
  The screen lists what is missing, with a link to each step.
- **Export** downloads the course as a ZIP in the import format.

### 4. Lesson editor: `/admin/lessons/[id]`

This is the heart of the tool. Three columns on a desktop:

```
┌───────────────┬─────────────────────────────────────┬──────────────────────┐
│ Steps         │ Screenshot                          │ This step            │
│ 1 Intro card  │  ┌───────────────────────────────┐  │ Kind  Card Look Click│
│ 2 ▣ Create    │  │                     ┌───────┐ │  │ Title                │
│ 3 ▣ Existing  │  │                     │target │ │  │ Narration            │
│ 4 ▣ Basic     │  │                     └───────┘ │  │ Points               │
│               │  └───────────────────────────────┘  │ Note                 │
│ + Add step    │  Replace picture   Clear target     │ Recording            │
│ + Screenshots │                                     │                      │
├───────────────┴─────────────────────────────────────┴──────────────────────┤
│ Saved 10:42        Preview        Discard changes        Publish changes   │
└────────────────────────────────────────────────────────────────────────────┘
```

**Steps column.** Small pictures with titles. Drag to reorder (and Move up and Move down). Duplicate and
delete. A step that breaks a rule shows a warning.

**Screenshot column.**
- Drop a picture, choose a file, or paste from the clipboard.
- Drag on the picture to draw the target. Then move it, or resize it by its corners. Arrow keys move it a
  little, and Shift with an arrow key resizes it.
- Zoom in for small buttons. A target smaller than 1% of the width or height gets a warning, because it is
  hard to hit on a phone.
- If the picture is replaced, keep the target but mark it **Check the target** until the author moves or
  confirms it. The new screen may have a different layout. Publishing waits for this.

**This step column.**
- Fields with the limits from `stepSchema`, and a counter for the narration with its spoken length.
- **Layout**, for cards: Points, Chain, Cycle or Grid, with a small picture of each. In the last three, each
  point has two fields, Name and Description, and the editor joins them. Warn when the narration never
  says a name, because that box then has nothing to appear with.
- Changing from Click to Look or Card keeps the picture and target until publishing, so switching back
  loses nothing.
- **Recording:** upload an MP3, listen to it, or remove it. Without one, the learner's browser reads the
  narration. If the narration changes after a recording was added, mark the recording **Out of date**, and
  offer to keep it (a spelling fix) or remove it.

**Adding many screenshots at once.** This is the fastest way to start a lesson, and it matches how the
team already works. Drop a folder of files such as:

```
1. Log In as Network Manager.png
3.Click on +Create Intake button from the Intake Queue tile.png
10.The entity got assigned to Oversight Manager Successfully,and click on ''Ok''.png
```

- Sort by the number at the start, as a number (so 10 comes after 9). Files without a number go last, by name.
- Each file becomes a `CLICK` step. The rest of the file name, without the extension, becomes the first draft of the
  narration. The title starts as its first few words.
- Show the list before adding it, so the author can change the order or leave files out.
- The author then goes through the new steps, drawing each target and improving the words.

**Preview** opens the real `LessonPlayer` with the unsaved steps, in Watch and in Try it. It must not
record progress, so the player needs a way to hide or replace its "Complete" buttons.

### 5. People: `/admin/people`

Find a person by name or email, and make them an admin or a learner again. Nothing else for now.

## Saving and publishing

Learners must never see half-finished work, so edits to a lesson don't go straight into its steps.

1. Add `draft Json?`, `draftUpdatedAt` and `draftUpdatedBy` to `Lesson`. The draft holds the lesson's title,
   summary, role and steps in the shape of the package format, but with stored file names, picture sizes
   and the two "needs checking" marks. While editing, steps can break the rules, so check only the types.
2. The editor saves the draft one second after the last change and shows when it did.
3. **Publish changes** checks the draft against the full rules. In one transaction it replaces the steps,
   updates the lesson and clears the draft. Use the same function as the importer for this. Split it out
   of `importCourse`.
4. **Discard changes** clears the draft after asking.
5. Learners see a course when `Course.published` is true. A new lesson in a published course has no steps
   until it is published. Hide lessons without steps from learners, from the lesson counts and from progress.

**Two people in one lesson.** Send the draft's last `draftUpdatedAt` with each save. If it has changed on the server,
don't overwrite. Say who saved and when, and offer to load their version.

**Course, module and order changes** apply at once, because they are small and easy to undo.

**Deleting** asks first, and says how many people have completed the lesson or course. Suggest unpublishing
instead if anyone has.

**History.** Add a `ContentChange` table: who, when, which course or lesson, what (created, published,
unpublished, deleted, imported), and the content that was published. This is a compliance product, so people will ask
which version someone was trained on. It also makes "go back to this version" easy to add.

## Uploading files

- Use a route, `POST /api/admin/media`, not a server action. Server actions accept only 1 MB by default and
  screenshots are often larger.
- Accept PNG, JPEG and WebP up to 15 MB, and MP3 up to 10 MB. Decide from the content, not the file name: `saveScreenshot`
  and `saveRecording` throw if it isn't what it should be. Never store SVG or HTML.
- Reply with `{ image, imageWidth, imageHeight }` or `{ audio, audioMs }`. The browser can measure a
  recording's length (`audio.duration`) and send it along.
- Send up to three files at a time, show progress for each, and let a failed one be tried again.
- Files are named after their content, so uploading the same picture twice stores it once, and replacing a
  picture never changes what another step shows.
- Unused files stay on disk. Add `npm run media:clean` to delete files that no step, draft or history entry uses and
  that are more than a week old.

**Confidential content.** Manuals and screenshots are marked as proprietary. They stay out of the
repository (`/Product/` and `/storage/` are in `.gitignore`) and out of `public`. Show this reminder beside the
upload button: "Use test data only. Don't upload screens with real members, patients or staff."

**When the app is deployed,** `MEDIA_DIR` must be a folder that survives updates and is backed up together
with the database. With more than one server, or on a host without a disk, change `src/lib/media.ts` to
use file storage such as S3. No other file needs to change except the media route.

## Import and export format

A course is a folder with a `course.json` and its files. `npm run course:import` reads it now. The admin
tool's Export should write the same thing, and an Import button can come later.

```json
{
  "product": "delegation-oversight",
  "instructor": "first-name",
  "kind": "WALKTHROUGH",
  "slug": "attestation",
  "title": "Attestation",
  "summary": "Plan attestations, track vendor responses, and close each attestation.",
  "order": 6,
  "published": true,
  "modules": [
    {
      "title": "Plan an attestation",
      "lessons": [
        {
          "slug": "plan-an-attestation",
          "title": "Plan an Attestation",
          "summary": "Choose the vendors, the dates and the auditor, then submit.",
          "role": "Oversight Manager",
          "steps": [
            {
              "kind": "CLICK",
              "title": "Plan a new audit",
              "narration": "On the right side of the page, click Plan New Audit.",
              "image": "media/attestation-10.png",
              "target": [0.901, 0.226, 0.996, 0.325]
            }
          ]
        }
      ]
    }
  ]
}
```

`kind` on the course can be left out for a walkthrough. Optional on a step: `layout` (cards only), `bullets`, `note`, `audio` (an MP3) and `audioMs`. `role` is left out when the lesson is for
everyone. Importing with `--replace` overwrites what was changed in the app, so once the team works in the
admin tool, the app is the master copy and the folders are only backups. `--replace` should then also refuse if
a lesson has a draft.

## Design

- Use the app's theme (`src/app/globals.css`): light pages, dark top bar, the same buttons and fields.
- Build for a desktop of 1280 pixels or wider. On a phone, show the outline and Preview, and say that editing
  needs a larger screen.
- Everything that can be dragged also works with buttons or keys.
- Say what happened in plain words: "Published. Learners see this now."

## Build order

Each stage is useful by itself.

1. **Access:** `requireAdmin`, the first-admin script, the Admin link, and a list of products and courses.
2. **Lesson editor:** drafts, uploads, drawing the target, words, preview and publishing. Try it on an existing lesson.
3. **Outline:** create, rename, reorder and delete courses, modules and lessons. Publish courses.
4. **Many screenshots at once.**
5. **History, export, People, and cleaning up files.**

## It is finished when

- [ ] A learner who opens an admin page, action or route gets nothing, also when calling it directly.
- [ ] An author makes a new course for a product without any: one module and one lesson, from the 19 files in
      `Product/Delegation Oversight/Screenshots/Intake`, in the right order.
- [ ] Nothing of it shows to learners until it is published. Then it shows in the product's topics panel, NOVI finds it, and
      Watch and Try it work on a desktop and a phone.
- [ ] An author makes an introduction with a cycle diagram, and its boxes appear as the narration names them.
- [ ] A target drawn at any zoom, in any window size, is in the same place in the player.
- [ ] Editing a published lesson changes nothing for learners until Publish changes, and their progress stays.
- [ ] Replacing a picture asks for the target to be checked. Changing the narration marks the recording.
- [ ] A renamed text file, an SVG and a 20 MB picture are refused with a clear message.
- [ ] Two people editing the same lesson can't silently overwrite each other.
- [ ] Closing the browser loses at most the last second of work.
- [ ] Exporting a course and importing it into an empty database gives the same course.

## Later

- **Who sees what.** Customers train, employees get certified, and prospects see a walkthrough. Add audiences to
  courses or lessons and to people, and filter in `src/lib/courses.ts`, `products.ts`, `search.ts` and `novi-knowledge.ts`.
- **Quizzes and certificates.** Add questions to a lesson: choose an answer, click the right place, or put steps
  in order. The second can reuse targets. A course then has a pass mark, and passing it gives a certificate.
- **Recorded narration.** A button that turns narration into a recording with a voice service. This sends the text
  to that service, so Inovaare has to approve it first.
- **Help with writing.** Claude could improve rough narration from file names, using the `ANTHROPIC_API_KEY` NOVI uses.

## Questions for Inovaare

The plan assumes the answer in brackets, so building can start without them.

1. Who are the first admins? (One, named when stage 1 is finished.)
2. Does anyone have to approve a lesson before it is published? (No, every admin can publish.)
3. Should authors be limited to certain products? (No.)
4. Can authors send narration to an outside voice service from the app? (No. Upload MP3s. The Delegation
   Oversight narration was approved and recorded with `scripts/record-narration.py`, voice `en-US-AvaNeural`. Use
   the same voice for other courses, so the instructor always sounds the same.)
5. Who may sign up? Today anyone who can reach the app can create an account and then see every published
   course. (Decide this before the app is on the internet.)
