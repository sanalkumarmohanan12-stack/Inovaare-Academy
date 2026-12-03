import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

// Sample content so the app has something to teach. Have a subject expert review it, or replace it.
const modules = [
  {
    title: "Foundations",
    lessons: [
      {
        slug: "grievance-or-appeal",
        title: "Is it a grievance or an appeal?",
        summary: "Tell the two apart from what the member is asking for.",
        sections: [
          {
            title: "Why the difference matters",
            narration:
              "When a member contacts their health plan unhappy about something, the first decision you make is how to classify it. That decision sets the process, the deadline, and the rights the member has. Classify it wrongly, and everything after it can go wrong too.",
          },
          {
            title: "What a grievance is",
            narration:
              "A grievance is a complaint about the plan or a provider that is not about a coverage decision. Think of long hold times, a rude staff member, or a clinic that was not clean. The member is telling you about an experience they want put right.",
          },
          {
            title: "What an appeal is",
            narration:
              "An appeal asks the plan to look again at a coverage or payment decision. For example, the plan denied a scan, and the member believes it should be covered. The member is asking you to change a decision.",
          },
          {
            title: "One call can be both",
            narration:
              "Sometimes a single call contains both. A member might dispute a denied claim and also complain about how they were treated on the phone. Treat each issue on its own path, so that neither one gets lost.",
          },
        ],
      },
      {
        slug: "listening-for-the-request",
        title: "Listening for the real request",
        summary: "Find the issue when members don't use the official words.",
        sections: [
          {
            title: "Members use everyday words",
            narration:
              "Members rarely say the word appeal or grievance. They say, this isn't fair, or, I can't believe you won't pay for this. Your job is to listen for what they want to happen, not for a particular word.",
          },
          {
            title: "Ask one clarifying question",
            narration:
              "If you are unsure, ask what outcome the member is hoping for. If they want a decision changed, you are probably hearing an appeal. If they want you to know about a bad experience, you are probably hearing a grievance.",
          },
          {
            title: "Write down their words",
            narration:
              "Record the issue in the member's own words, along with the date and time you received it. The person who picks up the case next should understand the request without calling the member again.",
          },
        ],
      },
    ],
  },
  {
    title: "Working the case",
    lessons: [
      {
        slug: "standard-and-expedited",
        title: "Standard and expedited requests",
        summary: "Recognise when waiting could put a member's health at risk.",
        sections: [
          {
            title: "Two speeds",
            narration:
              "Cases move at one of two speeds. Most follow the standard timeframe. An expedited case moves much faster, because waiting could seriously harm the member's life, health, or ability to regain maximum function.",
          },
          {
            title: "Spotting urgency",
            narration:
              "Listen for signs of urgency. The member may describe worsening symptoms, a treatment that is about to stop, or a doctor who says the care cannot wait. When you hear these, follow your expedited process straight away.",
          },
          {
            title: "The clock starts early",
            narration:
              "Deadlines generally run from when the plan receives the request, not from when someone opens the case. The exact timeframes depend on the line of business and the type of request, so always check your current policy instead of relying on memory.",
          },
        ],
      },
    ],
  },
];

async function main() {
  const instructor = await db.instructor.upsert({
    where: { slug: "wayne" },
    update: {},
    create: {
      slug: "wayne",
      name: "Wayne",
      title: "Compliance Instructor",
      persona:
        "You are warm, patient and practical. You explain ideas with short, everyday examples from a health plan's member services team.",
    },
  });

  const slug = "appeals-and-grievances-essentials";
  if (await db.course.findUnique({ where: { slug } })) {
    console.log("Sample course already exists; nothing to do.");
    return;
  }

  await db.course.create({
    data: {
      slug,
      title: "Appeals and Grievances Essentials",
      summary:
        "Learn to recognise, classify and record member complaints and coverage disputes correctly from the first call.",
      published: true,
      product: { connect: { slug: "appeals-and-grievances" } },
      instructor: { connect: { id: instructor.id } },
      modules: {
        create: modules.map((m, i) => ({
          title: m.title,
          order: i + 1,
          lessons: {
            create: m.lessons.map(({ sections, ...lesson }, j) => ({
              ...lesson,
              order: j + 1,
              sections: {
                create: sections.map((s, k) => ({ ...s, order: k + 1 })),
              },
            })),
          },
        })),
      },
    },
  });
  console.log("Created the sample course.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
