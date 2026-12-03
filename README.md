# Inovaare Elavate

Instructor-led training where the instructor is a live AI avatar (HeyGen LiveAvatar).
Learners enroll in a course, the avatar teaches each lesson section on video, and they can
interrupt with spoken or typed questions.

**Stack:** Next.js 16 (App Router), PostgreSQL, Prisma 7, Better Auth, Tailwind CSS 4, LiveAvatar Web SDK.

## Set up

Needs Node 22.12 or later and PostgreSQL.

```bash
cp .env.example .env          # then fill in the values
createdb inovaare_academy_base
npm install
npm run db:deploy             # create the tables
npm run db:seed               # add a sample course
npm run dev                   # http://localhost:3000
```

## Turn on the live instructor

1. Get an API key from https://app.liveavatar.com and set `LIVEAVATAR_API_KEY` in `.env`.
2. Restart the app. It starts in sandbox mode: free, about one minute per session, and always the "Wayne" avatar.
3. To go live, set `LIVEAVATAR_SANDBOX="false"` and `LIVEAVATAR_AVATAR_ID`. Sessions then use credits.

Without a key, the app still works and shows lessons as text.

## Products and courses

After sign-in, people see the Inovaare products and choose one to see its courses. The `add_products`
migration adds the products. To rename, reorder or add one, edit the `product` table (`npm run db:studio`).
Every course belongs to a product. For a new product's picture, add a
256 by 256 PNG named after its slug to `public/product-icons`, and list the slug in
`src/components/product-icon.tsx`. The current pictures are Microsoft Fluent Emoji (MIT licence).

## Turn on NOVI's answers

NOVI, the robot on the products page, greets people after sign-in, listens, and answers aloud.
When people go quiet it waits for "Hey NOVI" (or a sound-alike, such as "hey movie"), then answers.
This keeps the microphone on while the products page is open and visible. People can turn it off in NOVI's
panel, and it starts off on phones.

Everyday talk, such as greetings, thanks and the time, comes from the conversation library in
`src/lib/novi-chat.ts`. Add a rule there to teach NOVI a new reply.

Set `ANTHROPIC_API_KEY` (from https://platform.claude.com) in `.env` and restart. NOVI then answers
questions using only the published courses and a short guide to the app. Without a key it still talks,
opens courses, and reads out the part of a lesson that matches, but it can't explain things in its own words.

Listening and speaking use the browser's own speech features. Listening needs Chrome, Edge or Safari, and
HTTPS once the app is deployed. The browser's provider may process the audio. The app stores no audio or questions.

## Connect the company IDP

Set the four `SSO_` values described in `.env.example` and restart. "Sign in with your
company" then opens the IDP, and the server refuses passwords for those email domains. Keep one
administrator on a different email domain in case the IDP is unavailable.

## How a live lesson works

1. The browser calls `POST /api/avatar/session` with a lesson id.
2. The server checks sign-in, enrollment and the daily limit. It then turns the lesson into a LiveAvatar
   *context* (the avatar's instructions and knowledge), reusing the saved one unless the text changed.
3. The server returns a short-lived session token. The API key never reaches the browser.
4. The browser joins the video session. Lesson sections are spoken word for word; questions are answered
   by LiveAvatar's LLM using the context.

## Where things are

| Path | What it does |
| --- | --- |
| `prisma/schema.prisma` | Database tables |
| `prisma/seed.ts` | Sample course |
| `src/lib/liveavatar.ts` | LiveAvatar API calls and the instructor's prompt |
| `src/lib/courses.ts` | Course queries and enrollment checks |
| `src/lib/auth.ts`, `src/lib/session.ts` | Sign-in and the current user |
| `src/lib/company-sso.ts` | Company IDP settings and email domains |
| `src/app/(auth)/` | Sign-in and sign-up pages |
| `src/app/(app)/welcome/` | Products page (the first page after sign-in) and NOVI, the robot guide |
| `src/app/(app)/products/[slug]/` | One product and its courses |
| `src/lib/products.ts` | Product queries, and how NOVI recognises a product's name |
| `src/lib/novi.ts`, `src/lib/novi-knowledge.ts` | NOVI's instructions, and the content it answers from |
| `src/lib/novi-chat.ts`, `src/lib/novi-commands.ts` | NOVI's conversation library, and how it opens pages |
| `src/lib/novi-name.ts` | The ways speech recognition mishears "NOVI" |
| `src/lib/speech.ts` | NOVI's ears and voice. Replace this file to use a paid voice service |
| `src/lib/search.ts` | Course search, used by NOVI when there is no Claude key |
| `src/app/actions.ts` | Enroll and complete a lesson |
| `src/components/use-live-avatar.ts` | Live session in the browser |
| `src/components/classroom.tsx` | Lesson screen |
| `src/lib/brand.ts` | Product name and logo shape |
| `src/app/(auth)/brand-panel.tsx` | Animated panel on the sign-in page |
| `src/app/globals.css` | Theme colours |

## Commands

`npm run dev`, `build`, `start`, `lint`, `typecheck`, `db:migrate` (after changing the schema),
`db:deploy`, `db:seed`, `db:studio`.
