// Adds courses and instructors to the database. Usage:
//   npm run course:import -- "Product/Instructors"
//   npm run course:import -- "Product/Delegation Oversight/Training"
//   npm run course:import -- --replace "Product/Delegation Oversight/Training/6-attestation"
// The folder is one course (it has a course.json) or holds several. --replace overwrites a course
// that is already there, including anything changed in the app since. Instructors (folders with an
// instructor.json) are always updated.

import "dotenv/config";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { db } from "../src/lib/db";
import { importCourse, importInstructor } from "../src/lib/import-course";

async function main() {
  const args = process.argv.slice(2);
  const replace = args.includes("--replace");
  const [folder] = args.filter((a) => a !== "--replace");
  if (!folder || !existsSync(folder)) throw new Error("Give the folder of a course.");

  const has = (file: string) => (dir: string) => existsSync(path.join(dir, file));
  const isInstructor = has("instructor.json");
  const isPackage = (dir: string) => has("course.json")(dir) || isInstructor(dir);
  const packages = isPackage(folder)
    ? [folder]
    : readdirSync(folder)
        .sort()
        .map((name) => path.join(folder, name))
        .filter(isPackage);
  if (packages.length === 0) {
    throw new Error(`There is no course.json or instructor.json in ${folder}.`);
  }

  for (const dir of packages) {
    if (isInstructor(dir)) {
      console.log(`Instructor: ${await importInstructor(dir)}`);
      continue;
    }
    const result = await importCourse(dir, { replace });
    if (!result) {
      console.log(`Skipped ${dir}: the course exists. Use --replace to overwrite it.`);
      continue;
    }
    console.log(`${result.title}: ${result.lessons} lessons, ${result.steps} steps`);
    if (result.removed.length) console.log(`  Removed lessons: ${result.removed.join(", ")}`);
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
