// Makes the videos and recordings of the admin page. The app starts it when there is something to make, and it stops
// by itself. `npm run studio:worker` starts one that stays, for a host where the app can't start processes.
import "dotenv/config";
import { db } from "../src/lib/db";
import { runWorker } from "../src/lib/studio/worker";

runWorker({ stay: process.argv.includes("--stay") })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
