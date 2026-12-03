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
| `src/app/actions.ts` | Enroll and complete a lesson |
| `src/components/use-live-avatar.ts` | Live session in the browser |
| `src/components/classroom.tsx` | Lesson screen |
| `src/lib/brand.ts` | Product name |
| `src/app/(auth)/brand-panel.tsx` | Animated panel on the sign-in page |
| `src/app/globals.css` | Brand colours |

## Commands

`npm run dev`, `build`, `start`, `lint`, `typecheck`, `db:migrate` (after changing the schema),
`db:deploy`, `db:seed`, `db:studio`.
