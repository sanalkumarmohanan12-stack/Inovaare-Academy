# Where Elevate runs

The app is the same everywhere. Only these three things change:

| | Your computer | Pilot: Vercel | Company: Azure |
| --- | --- | --- | --- |
| App | `npm run dev` | Vercel builds it from GitHub | Azure Container Apps (or App Service), from the `Dockerfile` |
| Database | PostgreSQL on the computer | Neon | Azure Database for PostgreSQL, Flexible Server |
| Screenshots, recordings, videos | `storage/media` | A **private** Vercel Blob store | An Azure Files share, mounted in the app |

The database is ordinary PostgreSQL, sign-in is part of the app, and Vercel's features are only used for the files.
The app chooses by its settings, so moving needs no change in the code.

## Settings

| Setting | Vercel | Azure |
| --- | --- | --- |
| `DATABASE_URL` | Neon's address, with connection pooling | The server's address, ending in `?sslmode=require` |
| `BETTER_AUTH_SECRET` | Its own random value (`openssl rand -base64 32`) | Another one, kept in Key Vault |
| `BETTER_AUTH_URL` | `https://….vercel.app` | The company address, such as `https://elevate.example.com` |
| Files | `BLOB_READ_WRITE_TOKEN`, set by Vercel | `MEDIA_DIR`, the mounted folder. Already `/data/media` in the container. Leave the Blob token out |

The optional settings (company sign-in, NOVI, live instructor) are in `.env.example` and are the same everywhere.

## Pilot on Vercel

1. Create the tables, with Neon's address **without** pooling: `DATABASE_URL="…" npm run db:deploy`
2. Upload the files: `BLOB_READ_WRITE_TOKEN="…" npm run media:upload`
3. Load the instructors and courses: `DATABASE_URL="…" BLOB_READ_WRITE_TOKEN="…" npm run course:import -- "<folder>"`.
   Run this again with `--replace` after a course changes. Learners keep their progress.
4. Set the settings above in Vercel and redeploy.

## Company Azure

What to ask IT for:

- A resource group in the company's region, with Azure Container Registry, Container Apps, PostgreSQL Flexible Server
  (a small one is enough to start), a storage account with a file share, and Key Vault
- An address with HTTPS. Microphone and full screen only work over HTTPS
- An app registration in Entra ID for company sign-in, with the redirect address
  `<BETTER_AUTH_URL>/api/auth/callback/company`. The four values go in the `SSO_` settings
- Daily database backups, and snapshots of the file share

Steps:

1. Build two images from the `Dockerfile`. `az acr build` does it in Azure, so nobody needs Docker:
   ```bash
   az acr build -r <registry> -t elevate:1 --target app .
   az acr build -r <registry> -t elevate-migrate:1 --target migrate .
   ```
2. Run `elevate-migrate` once as a Container Apps job with `DATABASE_URL`. It creates the tables. Do this before each
   new version of the app.
3. Copy `storage/media` to the file share, with Azure Storage Explorer or `azcopy`.
4. Load the courses, from a computer that has the whole project folder, including `Product`, and can reach the database.
   (Skip this if you copy the pilot's database, see below.)
   ```bash
   npm ci        # always install again: the installed parts of another computer don't work
   export DATABASE_URL="<azure address>"
   npm run course:import -- "Product/Instructors"
   npm run course:import -- "Product/Delegation Oversight/Training"
   ```
   This should end with 8 courses. It also fills `storage/media`, if that folder wasn't there for step 3.
5. Run `elevate` with the settings above, port 3000, the share mounted at `/data/media`, and at least one copy running.
   The app runs as a normal user (ID 1000), which needs to read the share.
6. Open the app, sign in, play one lesson with a video and one with a screenshot.

## The admin page when hosted

Learning works everywhere, but making videos needs a computer that can run for minutes: Chrome, Python and some
processor. Vercel's functions can't do that. Set `STUDIO_WORKER=external` there, and run `npm run studio:worker` in a container
with the same database and files (on Azure, a second Container App). That container isn't in the `Dockerfile` yet.

Remotion's company licence and Azure Speech instead of the free voice are needed before that. See
[admin-tool.md](admin-tool.md).

## Moving from the pilot, with its people

1. Tell people, and stop the pilot, so that nothing is added during the move.
2. Copy the whole database. It has the courses, accounts and progress. The new one has to be empty:
   ```bash
   pg_dump "<neon address without pooling>" --no-owner --no-acl -Fc -f elevate.dump
   pg_restore --no-owner --no-acl -d "<azure address>" elevate.dump
   ```
   Use a `pg_dump` that is at least as new as Neon's PostgreSQL, and an Azure server that is too.
3. Do the steps for Azure. The files are the same ones as in `storage/media` on the computer that imports the courses.
4. Everyone signs in again, with the same password.
5. After a few good weeks, delete the Vercel project, the Blob store, the Neon project and `elevate.dump`.

## Tested so far

The container's build and server, without Docker, on a Mac: an empty database, all courses, sign-up, sign-in, lessons, and
files from another folder. Also rebuilding all courses and files from the project folder alone. Not tested yet: the Docker images themselves, Azure, and Vercel Blob with a real store.
