# Inovaare Elevate

Instructor-led compliance and product training. Each lesson walks through the real screens of an Inovaare product: in
**Watch** an AI instructor explains every step, and in **Try it** learners make each click themselves.
With a HeyGen LiveAvatar key, the instructor also joins on video and answers questions.

**Stack:** Next.js 16 (App Router), PostgreSQL, Prisma 7, Better Auth, Tailwind CSS 4, LiveAvatar Web SDK.

## Set up

Needs Node 22.12 or later and PostgreSQL.

```bash
cp .env.example .env          # then fill in the values
createdb inovaare_academy_base
npm install
npm run db:deploy             # create the tables
npm run course:import -- "Product/Instructors"                     # add the instructors (see below)
npm run course:import -- "Product/Delegation Oversight/Training"   # add the courses
npm run dev                   # http://localhost:3000
```

To put it online, see [docs/hosting.md](docs/hosting.md): Vercel for the pilot, then the company's Azure.

## Turn on the live instructor

1. Get an API key from https://app.liveavatar.com and set `LIVEAVATAR_API_KEY` in `.env`.
2. Restart the app. It starts in sandbox mode: free, about one minute per session, and always the "Wayne" avatar.
3. To go live, set `LIVEAVATAR_SANDBOX="false"` and `LIVEAVATAR_AVATAR_ID`. Sessions then use credits.

Without a key, everything else works. Lessons play with their recordings, or the browser's own voice.

## The library

After sign-in, people see the library. It has two sections: Compliance, with the trainings employees need, such as
HIPAA, and Product, with the Inovaare products. Choosing one opens its training: all topics on the left, and
the chosen topic's video on the right. The topics start with the instructor, then the subject and the product in
brief, then the product walkthrough. People come back to the first topic they haven't completed. Both
kinds are rows of the `product` table, and `section` says which kind. The migrations `add_products` and
`add_library_sections` add them. To rename, reorder or add one, edit the table (`npm run db:studio`).
Every course belongs to one of them. A new one shows a
book until you choose its icon in `src/components/subject-icon.tsx`.

## Training content

A course has modules, a module has lessons, and a lesson has steps. A step is a card with words, a screenshot to
look at, or a screenshot with a place to click. Every product uses this format. A course is either the product's
introduction or part of its walkthrough, and cards can show their points as a chain, a cycle or a grid.

Courses are loaded from folders with a `course.json`, screenshots and recordings. `npm run course:import -- "<folder>"`
adds the ones that aren't there yet. `--replace` overwrites a course but keeps learners' progress.
`scripts/record-narration.py` records steps without a recording in the voice of the other courses (Microsoft's
"Ava"). It sends their text to Microsoft, so get approval for each new course first. With `--elevenlabs --again`
it records the course in the instructor's own voice instead, with the key in `.env`. `scripts/elevenlabs.py check` shows
the voice and the credits, and `sample` makes a short sample to listen to.
`src/lib/course-package.ts` has the rules. Admins can also make trainings inside the app, see
[docs/admin-tool.md](docs/admin-tool.md).

A card can have a `video` of the instructor, such as a HeyGen clip, instead of `audio`. Make the
file small first (macOS): `swift scripts/compress-video.swift in.mp4 out.mp4`.

The animated lessons (layout `SCENE`) are made in [`video/`](video/README.md), with Remotion and the free voice. It has
two styles: panels, as in Delegation Oversight, and cartoons, as in the HIPAA training.

A step can also be a question (`QUIZ`): choose answers, sort cards into two groups, or find places in a picture.
`src/lib/quiz.ts` has the format. The server keeps the answers until the learner has answered, and NOVI doesn't
read the questions. A lesson with a `passMark` is an assessment. Only the first answer to each question counts, every try
is a row in `quiz_attempt`, and the lesson is complete when the learner has passed. People can try again at any time.

An instructor is a folder with an `instructor.json` (slug, name, title, persona and photo). Import it the same way,
before the courses that name it. The instructor teaches the lessons. NOVI is only the robot helper in the corner.

**The content is confidential.** Manuals, screenshots and course folders live in `Product/`, and the app's copies of
the files in `storage/media` (or `MEDIA_DIR`, or a private Vercel Blob store). Git ignores both, so back them up and copy them to a new computer
yourself. Only signed-in people can open the files.

## Turn on NOVI's answers

NOVI, the robot in the library, greets people after sign-in, listens, and answers aloud. It is also in each
product's training, where it only talks about that product. `src/lib/novi-scope.ts` sets that limit. There, NOVI
and the lesson never talk at the same time: one stops when the other starts.
When people go quiet it waits for "Hey NOVI" (or a sound-alike, such as "hey movie"), then answers.
This keeps the microphone on while the page is open and visible. People can turn it off in NOVI's
panel, and it starts off on phones.

Everyday talk, such as greetings, thanks and the time, comes from the conversation library in
`src/lib/novi-chat.ts`. Add a rule there to teach NOVI a new reply.

Set `ANTHROPIC_API_KEY` (from https://platform.claude.com) in `.env` and restart. NOVI then answers
questions using only the published courses and a short guide to the app. Without a key it still talks,
opens courses, and reads out the part of a lesson that matches, but it can't explain things in its own words.

**NOVI's voice.** The lessons are recordings, so they sound the same everywhere. What NOVI says as a robot is made
while people wait. Create a Speech service in https://portal.azure.com, set `AZURE_SPEECH_KEY` and
`AZURE_SPEECH_REGION` in `.env` and restart. NOVI then has the same voice as the recordings. Everything NOVI says,
including first names, is sent to Microsoft. Without a key, or if the service fails, the browser's voice speaks.

Listening uses the browser's own speech features. Listening needs Chrome, Edge or Safari, and
HTTPS once the app is deployed. The browser's provider may process the audio. The app stores no audio or questions.

## Connect the company IDP

Set the four `SSO_` values described in `.env.example` and restart. "Sign in with your
company" then opens the IDP, and the server refuses passwords for those email domains. Keep one
administrator on a different email domain in case the IDP is unavailable.

## How a live lesson works

1. The browser calls `POST /api/avatar/session` with a lesson id.
2. The server checks sign-in and the daily limit. It then turns the lesson into a LiveAvatar
   *context* (the avatar's instructions and knowledge), reusing the saved one unless the text changed.
3. The server returns a short-lived session token. The API key never reaches the browser.
4. The browser joins the video session. Each step's words are spoken as written; questions are answered
   by LiveAvatar's LLM using the context.

## Where things are

| Path | What it does |
| --- | --- |
| `prisma/schema.prisma` | Database tables |
| `prisma/seed.ts` | Sample course on appeals and grievances, only for trying the app without content |
| `src/lib/liveavatar.ts` | LiveAvatar API calls and the instructor's prompt |
| `src/lib/courses.ts` | Course queries, the topics of a product, and progress |
| `src/lib/auth.ts`, `src/lib/session.ts` | Sign-in and the current user |
| `src/lib/company-sso.ts` | Company IDP settings and email domains |
| `src/app/(auth)/` | Sign-in and sign-up pages |
| `src/app/(app)/welcome/` | The library (the first page after sign-in) |
| `src/app/(app)/products/[slug]/` | One product's training: topics on the left, the chosen topic on the right |
| `src/components/topics.tsx` | The topics panel |
| `src/lib/products.ts` | Product queries, and how NOVI recognises a product's name |
| `src/lib/novi.ts`, `src/lib/novi-knowledge.ts` | NOVI's instructions, and the content it answers from |
| `src/lib/novi-chat.ts`, `src/lib/novi-commands.ts` | NOVI's conversation library, and how it opens pages |
| `src/lib/novi-name.ts` | The ways speech recognition mishears "NOVI" |
| `src/components/novi/` | The robot and its conversation |
| `src/lib/speech.ts` | NOVI's ears, and the browser's voice |
| `src/lib/voice.ts`, `src/lib/natural-voice.ts` | NOVI's own voice: making it on the server, and playing it |
| `src/lib/novi-scope.ts` | What keeps NOVI to one product in its training |
| `src/lib/search.ts` | Course search, used by NOVI when there is no Claude key |
| `src/app/actions.ts` | Complete a topic and go to the next |
| `src/components/use-live-avatar.ts` | Live session in the browser |
| `src/components/lesson-player/` | Lesson screen: Watch, Try it, and the live instructor |
| `src/lib/course-package.ts`, `src/lib/import-course.ts` | The course format, and loading courses |
| `src/lib/media.ts`, `src/app/api/media/` | Storing and showing screenshots and recordings |
| `src/app/(app)/admin/`, `src/components/admin/` | The admin page, where trainings are made |
| `src/lib/studio/` | Its drafts, jobs and worker, and the connections to Claude and HeyGen |
| `docs/admin-tool.md` | How the admin page works |
| `src/lib/brand.ts` | Product name and logo shape |
| `src/app/(auth)/brand-panel.tsx` | Animated panel on the sign-in page |
| `src/app/globals.css` | Theme colours |

## Commands

`npm run dev`, `build`, `start`, `lint`, `typecheck`, `db:migrate` (after changing the schema),
`db:deploy`, `db:seed`, `db:studio`, `course:import`, `media:upload`, `admin:add`, `studio:worker`.
