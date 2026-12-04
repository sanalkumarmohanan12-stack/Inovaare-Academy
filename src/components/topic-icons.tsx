import type { ReactNode } from "react";

const CLIPBOARD =
  "M9 4.5H6.5A1.5 1.5 0 0 0 5 6v14a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 20V6a1.5 1.5 0 0 0-1.5-1.5H15M9 2.5h6v4H9z";
const PAGE =
  "M14 2.5H6.5A1.5 1.5 0 0 0 5 4v16a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 20V7.5zM14 2.5v5h5";
const CIRCLE = "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0";
const PERSON = "M5.5 8a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0M2.5 20.5a6.5 6.5 0 0 1 13 0";

/** Line drawings, 24 by 24. */
export const DRAWINGS = {
  badge:
    "M5.5 9a6.5 6.5 0 1 0 13 0 6.5 6.5 0 1 0-13 0M8.5 14.8 7 21.5l5-2.7 5 2.7-1.5-6.7M9.3 9.2l1.9 1.9 3.5-3.7",
  bank: "M3 9.5 12 4l9 5.5zM5.5 9.5V18M10 9.5V18M14 9.5V18M18.5 9.5V18M3 21h18",
  blocks: "M3.5 3.5h7v7h-7zM13.5 3.5h7v7h-7zM3.5 13.5h7v7h-7zM13.5 13.5h7v7h-7z",
  bolt: "M13 2.5 4.5 13.5H11l-1 8 8.5-11H12z",
  book: "M12 6.5C10 4.8 7 4 3 4v14.5c4 0 7 .8 9 2.5 2-1.7 5-2.5 9-2.5V4c-4 0-7 .8-9 2.5zM12 6.5V21",
  box: "M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5zM3.5 7.5 12 12l8.5-4.5M12 12v9",
  building: "M5 21.5v-18h9v18M14 9h5v12.5M3 21.5h18M8 7.5h3M8 11.5h3M8 15.5h3",
  calendar: "M4 5.5h16V21H4zM4 10h16M8 3v4M16 3v4M9 15.3l2 2 4-4",
  card: "M3 5h18v14H3zM6.5 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0M5.8 15.8a2.8 2.8 0 0 1 5.4 0M14.5 9.5H18M14.5 13.5H18",
  chart: "M3.5 3.5v17h17M8 16.5v-5M12.5 16.5v-9M17 16.5v-7",
  checklist:
    "M11 6h9.5M11 12h9.5M11 18h9.5M3.5 6 5 7.5l2.8-3M3.5 12 5 13.5l2.8-3M3.5 18 5 19.5l2.8-3",
  clipboard: `${CLIPBOARD}M9 11h6M9 15.5h6`,
  clipboardCheck: `${CLIPBOARD}M8.8 13.8l2.2 2.2 4.2-4.5`,
  coin: `${CIRCLE}M15 9a2.5 2 0 0 0-2.5-1.500h-1a2.2 2.2 0 0 0 0 4.500h1a2.2 2.2 0 0 1 0 4.500h-1A2.5 2 0 0 1 9 15M12 5.800v1.700M12 16.500v1.7`,
  compass: `${CIRCLE}M15.8 8.2l-2.3 5.3-5.3 2.3 2.3-5.3z`,
  contract: `${PAGE}M8.3 17.3c1.5-4.3 2.6-4.5 2.8-2 .1 1.7 1 1.6 1.9.4.6-.9 1.3-.6 2.7.6`,
  database:
    "M4 5.5c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zv13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
  done: `${CIRCLE}M8 12.3l2.8 2.7L16 9.3`,
  firstAid: "M3 7.5h18v13H3zM8.5 7.5V4h7v3.5M12 11v6M9 14h6",
  flag: "M5 21.5v-18M5 4.5c4-2.5 7 2.5 14 0V14c-7 2.5-10-2.5-14 0",
  gauge: "M4.5 18.5a9 9 0 1 1 15 0M12 14.5l4-5M12 14.5v.01",
  gift: "M4 11h16v9.5H4zM2.5 7h19v4h-19zM12 7v13.500M12 7C9.5 7 7 6.5 7 4.500S10.5 2 12 7c1.5-5 5-4.5 5-2.500S14.5 7 12 7z",
  hand: "M8 12V5.500a1.5 1.5 0 0 1 3 0V11M11 10.500V4a1.5 1.5 0 0 1 3 0v6.500M14 11V5.500a1.5 1.5 0 0 1 3 0V12M17 9.500a1.5 1.5 0 0 1 3 0V15a6.5 6.5 0 0 1-6.5 6.500H13a6.5 6.5 0 0 1-5.3-2.700L4 13.700a1.5 1.5 0 0 1 2.4-1.800L8 13.800V12",
  handOver: `${PERSON}M15 11h7M19.2 8.2 22 11l-2.8 2.8`,
  hospital:
    "M5 21.5v-17A1.5 1.5 0 0 1 6.5 3h11A1.5 1.5 0 0 1 19 4.5v17M3 21.5h18M12 6.5v6M9 9.5h6M10 21.5v-5h4v5",
  house: "M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5M10 20v-6h4v6",
  inbox: "M3 13.5l3-9h12l3 9V20H3zM3 13.5h5.5L10 16h4l1.5-2.5H21",
  info: `${CIRCLE}M12 11v5.5M12 7.7v.01`,
  key: "M3 15.5a4.5 4.5 0 1 0 9 0 4.5 4.5 0 1 0-9 0M10.7 12.3 20 3M16 7l3 3",
  lock: "M5 10.500h14V21H5zM8 10.500V7a4 4 0 0 1 8 0v3.500M12 14.500v2.5",
  megaphone:
    "M3.5 9.500v5H7L17 19V5L7 9.500zM7.5 14.500l1.5 6h2.500l-1-4.500M20 9.500a3.5 3.5 0 0 1 0 5",
  network: "M9 3h6v5H9zM2.5 16h6v5h-6zM15.5 16h6v5h-6zM12 8v4M5.5 16v-4h13v4",
  page: `${PAGE}M9 12.5h6M9 16.5h6`,
  pageCheck: `${PAGE}M9 14.5l2 2 4-4`,
  pageIn: `${PAGE}M12 10.5V17M9.3 14.3 12 17l2.7-2.7`,
  pageQuestion: `${PAGE}M10 12.2a2 2 0 1 1 2.8 1.9c-.5.2-.8.6-.8 1.2M12 18v.01`,
  people: `${PERSON}M15.5 4.7a3.5 3.5 0 0 1 0 6.6M18 14.8a6.5 6.5 0 0 1 3.5 5.7`,
  person: "M8 7.5a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4.5 21a7.5 7.5 0 0 1 15 0",
  personPlus: `${PERSON}M19 8v6M16 11h6`,
  pulse: "M2.5 12H7l3-8 4.5 16 3-8h4",
  renew:
    "M20 11a8 8 0 0 0-14.5-3.500L3.5 10M3.5 4.500V10H9M4 13a8 8 0 0 0 14.5 3.500l2-2.500M20.5 19.500V14H15",
  reply: "M4 4h16v12.5h-9L6.5 21v-4.5H4zM12.5 7.5l-3 2.7 3 2.7M9.5 10.2H15",
  robot:
    "M5 8h14v12H5zM12 8V3.500M9 12.500v.01M15 12.500v.01M9.5 16.500h5M2.5 12.500v3.500M21.5 12.500v3.5",
  scale:
    "M12 3v18M7.5 21h9M4.5 6.5c3 0 5-.8 7.5-2 2.5 1.2 4.5 2 7.5 2M5.5 7l-3 7a3.2 3.2 0 0 0 6 0zM18.5 7l-3 7a3.2 3.2 0 0 0 6 0z",
  screen: "M3 4h18v12.5H3zM8.5 20.5h7M12 16.5v4",
  search: "M4 10.5a6.5 6.5 0 1 0 13 0 6.5 6.5 0 1 0-13 0M15.3 15.3 21 21",
  searchCheck: "M3 10.5a7.5 7.5 0 1 0 15 0 7.5 7.5 0 1 0-15 0M16 16l5 5M7.5 10.7l2.1 2.1 3.8-4.1",
  send: "M21 3 10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5z",
  shelf: "M3.5 4h4.5v16H3.5zM8 4h4.5v16H8zM14 5l3.5-1 4 15.2-3.5 1z",
  shield: "M12 2.5 4 5.500v6c0 5 3.4 8.5 8 10 4.6-1.5 8-5 8-10v-6zM8.5 11.800l2.5 2.5 4.5-5",
  split: "M12 21v-7L5 7M12 14l7-7M5 11.5V7h4.5M14.5 7H19v4.5",
  store:
    "M4.5 12v8.5h15V12M3 9l2-5.5h14L21 9a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM10 20.5v-5h4v5",
  target: `${CIRCLE}M7.5 12a4.5 4.5 0 1 0 9 0 4.5 4.5 0 1 0-9 0M12 12v.01`,
  warning: "M12 3.5 2.5 20h19zM12 10v4.5M12 17.2v.01",
  wrench:
    "M15 6.5v2.5h2.5l3.2-3.2a5.8 5.8 0 0 1-7.6 7.6L6.2 20.3a2.1 2.1 0 0 1-3-3l6.9-6.9a5.8 5.8 0 0 1 7.6-7.6z",
};

/** The first one that fits the title is used. */
const ICONS: [RegExp, keyof typeof DRAWINGS][] = [
  // Subsections
  [/^Pre-Delegation$/, "clipboard"],
  [/^Vendor Portal$/, "store"],
  [/^Delegation Repository$/, "database"],
  [/^FDR Audit$/, "searchCheck"],
  [/^FDR CAP$/, "wrench"],
  [/^Attestation$/, "badge"],
  [/^Dashboards and Reports$/, "chart"],

  // Topics
  [/^Welcome/, "flag"],
  [/^Getting started|Find Your Way/i, "compass"],
  [/^Meet /, "person"],
  [/^Why HIPAA/, "shield"],
  [/^Who Must Follow/, "people"],
  [/^What Is PHI/, "card"],
  [/^Only What You Need/, "searchCheck"],
  [/PHI Be Shared/, "send"],
  [/^What Patients/, "hand"],
  [/^Your Workspace/, "building"],
  [/^Working Anywhere/, "house"],
  [/Breach/, "warning"],
  [/^What Is at Stake/, "scale"],
  [/^A Day at Work/, "calendar"],
  [/^Final Assessment/, "badge"],
  [/You Will Learn/, "target"],
  [/Words You Will Hear/, "book"],
  [/Ecosystem/, "hospital"],
  [/What Is Delegation|^Assign an? /, "handOver"],
  [/Related Entities/, "network"],
  [/Functional Areas/, "blocks"],
  [/Regulatory/, "scale"],
  [/Problems/, "warning"],
  [/Case Study/, "building"],
  [/Governance/, "bank"],
  [/Delegation Oversight Does/, "screen"],
  [/Who Does What/, "people"],
  [/Risk/, "gauge"],
  [/Password/, "key"],
  [/Account Setup/, "personPlus"],
  [/Home Page/, "house"],
  [/Library/, "shelf"],
  [/Dashboards|Overview|Designer Studio/i, "chart"],
  [/Ad-Hoc Task/, "checklist"],
  [/Questionnaire/, "pageQuestion"],
  [/Contracts/, "contract"],
  [/Entity Details/, "card"],
  [/Information Details/, "info"],
  [/Onboarding/, "box"],
  [/^Plan /, "calendar"],
  [/^Monitoring/, "pulse"],
  [/^Close|^Review and Closure/, "done"],
  [/Accept or Cancel/, "split"],
  [/Response/, "reply"],
  [/Submissions|^Open the Attestation/, "inbox"],
  [/Intake/, "pageIn"],
  [/Attestation/, "badge"],
  [/(IDR|SDR) Task/, "send"],
  [/\bPAR\b/, "page"],
  [/Root Cause|Corrective Action (and|Task|Plans)|Ad-Hoc CAP/, "wrench"],
  [/Finding|Deficiency/, "search"],
  [/Audit Tool|Scoring/, "checklist"],
  [/Final Review/, "pageCheck"],
  [/Audit/, "clipboardCheck"],
];

export function LineIcon({ name, className }: { name: keyof typeof DRAWINGS; className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d={DRAWINGS[name]} />
    </svg>
  );
}

/** The icon of a subsection or a topic, in the color of its text. */
export function TopicIcon({ title }: { title: string }) {
  const name = ICONS.find(([words]) => words.test(title))?.[1] ?? "book";
  return <LineIcon name={name} className="mt-px size-4.5" />;
}

/** The colorful icons of the sections. */
const SECTIONS: [RegExp, ReactNode][] = [
  [
    /instructor/i, // A teacher in front of a board
    <>
      <rect x="2" y="2.5" width="20" height="14" rx="2" fill="#34c98e" />
      <path d="M14 6.5h5M15 10h4" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M2.5 22v-2.2a5 5 0 0 1 5-5h1a5 5 0 0 1 5 5V22z" fill="#ff8a3d" />
      <circle cx="8" cy="10" r="3.8" fill="#ffd9b0" />
    </>,
  ],
  [
    /understand/i, // A light bulb
    <>
      <path
        d="M12 1.5a7.5 7.5 0 0 0-4.4 13.6c.8.6 1.2 1.3 1.2 2.2h6.4c0-.9.4-1.6 1.2-2.2A7.5 7.5 0 0 0 12 1.5z"
        fill="#ffcb3d"
      />
      <path
        d="M8.2 8.8A3.9 3.9 0 0 1 11.6 5"
        stroke="#fff"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M8.8 18.3h6.4v1.6a2.6 2.6 0 0 1-2.6 2.6h-1.2a2.6 2.6 0 0 1-2.6-2.6z"
        fill="#ff7a59"
      />
    </>,
  ],
  [
    /product$/i, // A screen with a chart
    <>
      <path d="M9 17h6l1 4.5H8z" fill="#9fb4d8" />
      <rect x="1.5" y="2.5" width="21" height="15.5" rx="2.2" fill="#24457f" />
      <rect x="3.5" y="4.5" width="17" height="11.5" rx="0.8" fill="#fff" />
      <path d="M6.5 14.5v-4" stroke="#ff5d73" strokeWidth="3" />
      <path d="M12 14.5V6" stroke="#7a5cff" strokeWidth="3" />
      <path d="M17.5 14.5v-6" stroke="#16b5d8" strokeWidth="3" />
    </>,
  ],
  [
    /walkthrough/i, // A map with a pin
    <>
      <path d="m1.5 7 7-2.5v15l-7 2.5z" fill="#3ecf8e" />
      <path d="m8.5 4.5 7 2.5v15l-7-2.5z" fill="#a8ecc9" />
      <path d="m15.5 7 7-2.5v15l-7 2.5z" fill="#3ecf8e" />
      <path d="M15.5 1a5 5 0 0 0-5 5c0 3.6 5 8.6 5 8.6s5-5 5-8.6a5 5 0 0 0-5-5z" fill="#ff4d5e" />
      <circle cx="15.5" cy="6" r="1.9" fill="#fff" />
    </>,
  ],
  [
    /^start/i, // A flag
    <>
      <path d="M5 2v20" stroke="#8a5a34" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M6 3h14.5l-3.6 5 3.6 5H6z" fill="#34c98e" />
    </>,
  ],
  [
    /right way/i, // A folder with a tick
    <>
      <path
        d="M1.5 5.5a1.5 1.5 0 0 1 1.5-1.5h6l2.2 2.6H21a1.5 1.5 0 0 1 1.5 1.5V19a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 19z"
        fill="#f09a2e"
      />
      <path d="M1.5 9.5h21V19a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 19z" fill="#ffcb5c" />
      <path
        d="m8.2 14.8 2.7 2.7 5-5.2"
        stroke="#1f8a5b"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>,
  ],
  [
    /safe$/i, // A lock
    <>
      <path d="M7 11V7.5a5 5 0 0 1 10 0V11" stroke="#8ea3c9" strokeWidth="2.8" />
      <rect x="3.5" y="10" width="17" height="12" rx="2.6" fill="#2f7df0" />
      <path d="M12 14.5v3.4" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
    </>,
  ],
  [
    /goes wrong/i, // A warning sign
    <>
      <path
        d="M12 3.5 21.5 20h-19z"
        fill="#ffb52e"
        stroke="#ffb52e"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path d="M12 9.2v5M12 17.6v.1" stroke="#4a2f05" strokeWidth="2.4" strokeLinecap="round" />
    </>,
  ],
  [
    /you know$/i, // A medal
    <>
      <path d="m6.5 1.5 4 9h3l-4-9zM17.5 1.5l-4 9h-3l4-9z" fill="#4f7df3" />
      <circle cx="12" cy="15.5" r="7" fill="#ffb52e" />
      <path
        d="m12 11.4 1.2 2.6 2.8.3-2.1 1.9.6 2.8-2.5-1.5L9.5 19l.6-2.8-2.1-1.9 2.8-.3z"
        fill="#fff"
      />
    </>,
  ],
];

export function SectionIcon({ title }: { title: string }) {
  const drawing = SECTIONS.find(([words]) => words.test(title))?.[1];
  if (!drawing) return <TopicIcon title={title} />;
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="-my-px size-5.5 shrink-0">
      {drawing}
    </svg>
  );
}
