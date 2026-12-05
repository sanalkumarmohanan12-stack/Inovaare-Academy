// Lets someone who already has an account use the admin page. Usage:
//   npm run admin:add -- name@example.com
//   npm run admin:add -- --remove name@example.com
import "dotenv/config";
import { db } from "../src/lib/db";

async function main() {
  const args = process.argv.slice(2);
  const remove = args.includes("--remove");
  const email = args.find((a) => !a.startsWith("--"))?.toLowerCase();
  if (!email) throw new Error("Give the email address of an account.");
  const { count } = await db.user.updateMany({
    where: { email },
    data: { role: remove ? "LEARNER" : "ADMIN" },
  });
  if (!count) throw new Error("Nobody has signed up with this address.");
  console.log(remove ? "No longer an admin." : "Now an admin. The Admin link is at the top.");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
