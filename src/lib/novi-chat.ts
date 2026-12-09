import "server-only";
import { PRODUCT_NAME } from "./brand";
import { listCourses, listEnrolledCourses } from "./courses";
import { fixNames } from "./novi-name";
import type { NoviEvent, Turn } from "./novi-protocol";
import { outside, progressIn, type Scope } from "./novi-scope";
import { describeProduct, listProducts, type Product } from "./products";
import { topicOf } from "./search";

// The twins' conversation library: everyday talk that needs no AI. Ally answers, with twin Apex
// beside. To teach them something new, add a rule.
// A rule has to match everything the person said, so real questions pass through to the courses.

export type Person = { id: string; name: string; timeZone?: string; scope: Scope | null };
type Rule = {
  /** What people say, in lower case without the twins' names, "please" or punctuation. */
  says: RegExp;
  /** One of these is chosen at random. */
  reply: string[] | ((person: Person) => string | Promise<string>);
  /** Stop listening after this reply, until someone says "Hey Ally" again. */
  ends?: boolean;
  /** Nothing to do with a product's training, so the twins don't talk about it there. */
  general?: true;
};

const CALL_ME = 'Say "Hey Ally" whenever you need us.';

const RULES: Rule[] = [
  // Greetings
  {
    says: /(hey|hi|hello|yo|hiya|greetings|namaste)( there| again| buddy| friend)?/,
    reply: ({ name }) => `Hi ${name}, how may I help you?`,
  },
  {
    says: /(a )?(very )?good (morning|afternoon|evening|day)( to you)?/,
    reply: ({ name, timeZone }) => `Good ${partOfDay(timeZone)}, ${name}. How may I help you?`,
  },
  {
    says: /(how are you( doing| feeling)?( today)?|how do you do|how is it going|how are things|how is your day( going)?|are you (ok|okay|fine|good))/,
    reply: [
      "I'm doing great, thank you. How are you?",
      "I'm very well, thanks for asking. What would you like to learn today?",
    ],
  },
  {
    says: /((i am|am|doing|feeling) )*(very |really |pretty |all |also )*(good|fine|great|well|okay|ok|awesome|not bad)( too| also)?( thanks| thank you)?( and you| how about you| what about you)?/,
    reply: ["Glad to hear it. What would you like to learn?", "That's good. How may I help you?"],
  },
  {
    says: /(it is )?(nice|good|great|pleased|happy) to (meet|see|talk to) you( too)?/,
    reply: ({ name }) => `It's lovely to meet you too, ${name}. What would you like to learn?`,
  },
  {
    says: /(what is up|what is new|what are you doing|what are you up to)/,
    reply: ["I'm here and ready to help you learn. What topic is on your mind?"],
  },

  // About the twins
  {
    says: /((so )?who are you|what are you|introduce yourself|tell me (something )?about yourself|what is your name|your name|do you have a name|what should i call you)/,
    reply: [
      `I'm Ally, and this is my twin, Apex. We're the two peaks of the Inovaare logo, and your guides in ${PRODUCT_NAME}. I help you get it right: I find lessons, answer from them and open courses. Apex helps you prove it, with your progress and certificates.`,
    ],
  },
  {
    says: /((so )?what (can|do) you do( for me)?|what can i (ask|say)( you)?|how can you help( me)?|can you help( me)?|help( me)?|i need (some |your )?help|what are your (features|skills|abilities)|how do (i use you|you work))/,
    reply: [
      'You can ask me about a topic in your courses, say "open the course", or ask "how am I doing?" What would you like?',
    ],
  },
  {
    says: /(are you (a )?(real|human|person|robot|bot|ai|an ai|machine|computer)( person| human)?|is this (a )?(robot|real person|human))/,
    reply: [
      "We're not people. We're Ally and Apex, the twin peaks of the Inovaare logo, so no coffee breaks for us. We're always here to help you learn.",
    ],
  },
  {
    says: /(who (made|created|built|designed) you|who is your (maker|creator|owner|boss)|where (are|do) you (come )?from|who do you work for)/,
    reply: ["Apex and I were made for Inovaare's training app, to help people like you learn."],
  },
  {
    says: /(how old are you|when is your birthday|when were you (born|made))/,
    reply: ["Apex and I are brand new, and we're still learning. Just like our favourite people."],
  },
  {
    says: /(where (are|do) you( live)?|where are you (now|located))/,
    reply: ["Apex and I live right here, in the corner of your screen."],
  },
  {
    says: /(can|do|did) you (hear|listen to|understand) me( now| clearly)?|are you (there|listening|awake|here)|testing( testing)?|mic test|hello can you hear me/,
    reply: ({ name }) => `Yes ${name}, I can hear you. How may I help you?`,
  },
  {
    says: /(can|do) you (speak|talk|know|understand) (english|hindi|malayalam|tamil|spanish|french|other languages|any other languages?)|(what|which|how many) languages? (do|can) you (speak|know|understand)/,
    reply: ["I speak English for now."],
  },
  {
    says: /(do you|can you) (sleep|eat|dream|have feelings|feel|have (a )?(family|friends|girlfriend|boyfriend))/,
    reply: ["Not really. Apex and I run on good questions. Do you have one for us?"],
  },

  // About the person
  {
    says: /(what is my name|who am i|do you (know|remember) (me|my name|who i am))/,
    reply: ({ name }) => `You're ${name}. How may I help you?`,
  },
  {
    says: /(how am i doing|how (much|many lessons) have i (done|completed|finished)|what is my (progress|status)|(show|tell) me my progress|my progress|where (am i|did i (stop|leave off))|what (is|should i do|should i learn|do i do) next|what is my next lesson)/,
    reply: describeProgress,
  },
  {
    says: /(i am|i'm|i feel) (so |very |really |a (bit|little) |feeling )*(tired|bored|sleepy|stressed|exhausted|overwhelmed)/,
    reply: [
      "That happens. A short break can help. When you're ready, we can do just one small lesson.",
    ],
  },
  {
    says: /(i am|i'm|i feel) (so |very |really |a (bit|little) |feeling )*(confused|lost|stuck|nervous|worried)|i (do not|don't) (understand|get it)|this is (too )?(hard|difficult|confusing)/,
    reply: [
      "No problem, let's take it one step at a time. Which topic should we look at together?",
    ],
  },
  {
    says: /(i am|i'm|i feel) (so |very |really |feeling )*(happy|excited|ready|motivated)|(let us|let's) (go|learn|start learning)|i want to learn( something( new)?)?|teach me( something( new)?)?/,
    reply: inviteToLearn,
  },
  {
    says: /(i am|i'm|i feel) (so |very |really |feeling )*(sad|upset|angry|unhappy|sick|unwell|not (good|well|fine|okay|ok|feeling well))/,
    reply: [
      "I'm sorry to hear that. Please take care of yourself first. I'll be here when you're ready.",
    ],
  },

  // Courses and the app
  {
    says: /(what|which|how many|list|tell me)( all)?( of)?( about)?( the| your)? ?(inovaare )?products( (do you have|does inovaare have|are (there|available|offered|here)|can i (learn|choose)|i can learn|have courses))?( here| now)?|(what|which) (are|is) (the|your) products?/,
    reply: () => describeSection("PRODUCT"),
    general: true,
  },
  {
    says: /((what|which|how many|list|tell me)( all)?( of)?( about)?( the| your)? ?)?compliance ?(trainings?|courses?|topics?|subjects?)?( (do you have|are (there|available|offered|here|required|mandatory)|(do|must|should|can) i (need to |have to )?(take|do|learn|need|complete)|i (can|must|should|need to|have to) (take|do|learn|complete)))?( here| now)?/,
    reply: () => describeSection("COMPLIANCE"),
    general: true,
  },
  {
    says: /(what|which|how many|list|tell me)( all)?( of)?( the| your)? ?(courses|topics|subjects|lessons|trainings?)( (do you have|are (there|available|offered)|can i (take|learn|do|join)|i can (take|learn|do|join)|have you got|available))?( here| now)?|what can i learn( here)?|what do you (teach|have)|what (can|will) you teach me/,
    reply: describeCourses,
  },
  {
    says: /(what is|tell me about|explain)( this| the)? (app|application|website|site|platform|product|elevate|inovaare elevate)|what (is this|does this app do)|how does (this|the) (app|site|platform)? ?work|how does this work/,
    reply: [
      `${PRODUCT_NAME} is Inovaare's training app. An instructor teaches each lesson, and you can ask questions as you go. Shall I tell you which courses there are?`,
    ],
  },
  {
    says: /how (do|can) i (enrol|enroll|join|start|take|open|begin|register for) (in |for )?(a |the |any )?(course|lesson|class|training)s?/,
    reply: [
      "Choose a training in the library, and its topics are on the left. Or tell me what you want to learn, and I'll open it.",
    ],
  },
  {
    says: /who (is|are) (the|my|our) (instructor|teacher|trainer|tutor)s?|who (teaches|will teach)( me| us)?( this| the)?( courses?| lessons?)?/,
    reply: async ({ scope }) => {
      const courses = await listCourses(scope?.product.id);
      const names = [...new Set(courses.map((c) => c.instructor.name))];
      return names.length
        ? `Your AI ${names.length > 1 ? "instructors are" : "instructor is"} ${inWords(names)}.`
        : "No courses are published yet, so there's no instructor to meet.";
    },
  },
  {
    says: /(do|can|will) i get (a |any )?certificates?|is there (a|any) certificates?|(how (do|can) i get|tell me about) (a |the |my )?certificates?/,
    reply: ["Certificates aren't available in the app yet."],
  },

  // Manners
  {
    says: /(ok(ay)? )?(thanks|thank you|thank u|many thanks|cheers)( so much| very much| a lot| again| for (your|the) help| for that)*/,
    reply: [
      "You're welcome. Is there anything else?",
      "Happy to help. Anything else you'd like to know?",
    ],
  },
  {
    says: /(you are |you're |that is |that was |this is )?(so |very |really )*(good job|well done|great job|nice work|awesome|amazing|brilliant|smart|clever|cute|funny|sweet|cool|nice|helpful|the best|excellent|wonderful|fantastic|perfect|great)( robot| twins| ally| apex)?|i (love|like) you( too| so much)?/,
    reply: [
      "Thank you, that's kind of you. What shall we learn next?",
      "That made Apex's light glow. What's next?",
    ],
  },
  {
    says: /(you are |you're |that is |that was )?(so |very |really )*(stupid|dumb|useless|bad|terrible|wrong|not helpful|annoying|rubbish|not right|incorrect)( robot| twins| ally| apex)?|i (hate|do not like|don't like) you|that is not what i (said|asked|meant)/,
    reply: ["Sorry about that. Could you ask me again in different words?"],
  },
  {
    says: /(i am |i'm )?(so |very )?sorry( about that)?|my (bad|mistake)|excuse me/,
    reply: ["No problem at all. How may I help you?"],
  },

  // Fun and everyday
  {
    says: /(can you |could you )?(tell|say|give)( me| us)? (a|another|one more|some) (good |funny )?jokes?|(make me laugh|say something funny|joke|another one)/,
    reply: [
      "Why did the mountain go to school? To reach its peak. Apex and I know a thing or two about that.",
      "Why was the computer cold? It left its windows open.",
      "I told my battery a joke. It got a real charge out of it.",
    ],
    general: true,
  },
  {
    says: /(can you |could you )?(sing|dance)( for me| a song| with me)?( a song)?/,
    reply: [
      "Apex and I mostly hop, especially when you pass. We're much better at finding lessons.",
    ],
    general: true,
  },
  {
    says: /(can you )?(tell me )?(what )?(time is it|is the time|the time)( now| right now| please)?|what time it is/,
    reply: ({ timeZone }) => `It's ${format({ hour: "numeric", minute: "2-digit" }, timeZone)}.`,
    general: true,
  },
  {
    says: /(can you )?(tell me )?(what )?(day|date|is the date|is the day|is today's date|the date|day is it|date is it|day is today|is today)( today| is it)?( today)?/,
    reply: ({ timeZone }) =>
      `It's ${format({ weekday: "long", day: "numeric", month: "long", year: "numeric" }, timeZone)}.`,
    general: true,
  },
  {
    says: /(say something|talk to me|speak( to me)?|entertain me)/,
    reply: [
      "Here's a thought: ten minutes of learning a day adds up to sixty hours in a year. Shall we start today?",
    ],
    general: true,
  },

  // Finishing
  {
    says: /(ok(ay)? )?(bye|bye bye|goodbye|see you( later| soon| tomorrow)?|good night|talk to you later|take care|have a (good|nice|great) (day|one|evening|night|weekend))/,
    reply: ({ name }) => `Goodbye, ${name}. ${CALL_ME}`,
    ends: true,
  },
  {
    says: /(please )?(stop|stop (it|talking|listening)|be quiet|quiet|shut up|go to sleep|sleep|cancel|never ?mind|forget it|leave it|pause|wait)/,
    reply: [`Okay. ${CALL_ME}`],
    ends: true,
  },
  {
    says: /(no |nope |ok(ay)? )*(nothing|no|nope|not (now|really|yet|today)|no thanks|no thank you|thanks|that is (all|it|everything)|that will be all|i am (done|good|fine)|nothing else|maybe later)( thanks| thank you| for now)?/,
    reply: [`Okay. ${CALL_ME}`],
    ends: true,
  },
];

const COMPILED = RULES.map((rule) => ({ ...rule, says: new RegExp(`^(?:${rule.says.source})$`) }));

/** The twins' reply to everyday talk, or null if the person said something else. */
export async function smallTalk(turns: Turn[], person: Person): Promise<NoviEvent[] | null> {
  const said = plain(turns.at(-1)!.text);
  const before = turns.at(-2)?.text;

  if (
    /^((can|could) you )?(repeat( that| it)?|say (that|it) again|come again|pardon( me)?|what did you say|sorry what|what)$/.test(
      said,
    )
  ) {
    return [{ type: "text", text: before ?? "I haven't said anything yet. How may I help you?" }];
  }
  if (
    before?.endsWith("which courses there are?") &&
    /^(yes|yeah|yep|sure|ok|okay|go ahead)\b/.test(said)
  ) {
    return [{ type: "text", text: await describeCourses(person) }];
  }
  // "No" after an offer to open something is handled together with "yes".
  if (
    before?.endsWith("?") &&
    /^(yes|no|nope|ok|okay)( thanks| thank you)?$/.test(said) &&
    /Shall I/.test(before)
  ) {
    return null;
  }

  const short = withoutExtras(said);
  const rule = COMPILED.find((r) => r.says.test(said)) ?? COMPILED.find((r) => r.says.test(short));
  if (!rule) return null;
  if (rule.general && person.scope) return outside(person.scope);
  const text = Array.isArray(rule.reply)
    ? rule.reply[Math.floor(Math.random() * rule.reply.length)]
    : await rule.reply(person);
  return rule.ends ? [{ type: "text", text }, { type: "end" }] : [{ type: "text", text }];
}

const WANTS_TO_LEARN =
  /\b(learn|learning|study|studying|teach|train|training|lessons?|courses?|class|classes|skills?|knowledge|educate)\b/;
/** Words that can surround "learn" without naming a topic. */
const VAGUE =
  /\b(i|am|you|we|us|me|my|a|an|the|some|any|one|it|to|of|for|with|from|in|on|at|and|about|here|there|do|does|did|is|are|will|would|could|should|shall|have|has|had|got|go|going|gonna|let|be|love|wish|hope|plan|planning|looking|look|interested|ready|try|trying|thinking|think|know|more|new|good|great|nice|useful|interesting|different|else|other|thing|things|stuff|bit|little|lot|time|improve|increase|gain|upgrade|grow|educate|myself|skills?|knowledge|class|classes|studying|came|suggest|suggestions?|recommend|recommendations?|advise|pick|choose|best|right|came here|what|which|how|can)\b/g;

/** Words people add without changing what they mean: "well, I want to learn something today". */
function withoutExtras(said: string) {
  return said
    .replace(
      /\b(today|tonight|tomorrow|this (morning|afternoon|evening|week)|right now|just now|now|for me|with you|from you|maybe|perhaps|just|really|my (friend|dear|buddy)|basically|quickly|i think|i guess|i mean|you know|by the way|sir|madam|dear|bro|man)\b/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^((so|well|and|but|then|yes|yeah|ok|okay|alright|sure) )+(?=\S)/, "")
    .replace(/^(hey|hi|hello)( there)? (?=\S)/, "");
}

async function inviteToLearn(person: Person) {
  if (person.scope) {
    const { next } = await progressIn(person.scope, person.id);
    if (next) return `Great! Your next topic is "${next.title}". Shall I open it?`;
  }
  const courses = await listCourses();
  if (courses.length === 0) return describeCourses(person);
  return courses.length === 1
    ? `Great! We have the course "${courses[0].title}". Shall I open it?`
    : `Great! ${await describeCourses(person)}`;
}

/** The reply to "I'd love to study something new": they want to learn, but haven't said what. */
export async function offerCourse(text: string, person: Person) {
  const short = withoutExtras(plain(text));
  if (!WANTS_TO_LEARN.test(short) || topicOf(short.replace(VAGUE, " ")).trim()) return null;
  return inviteToLearn(person);
}

/** Lower case, without the name, politeness, punctuation or short forms. */
function plain(text: string) {
  const words = fixNames(text)
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/\b(what|who|how|where|when|that|it|this)'s\b/g, "$1 is")
    .replace(/\b(what|who|how|where)'re\b/g, "$1 are")
    .replace(/\byou're\b/g, "you are")
    .replace(/\bi'm\b/g, "i am")
    .replace(/\b(i|we|you)'d\b/g, "$1 would")
    .replace(/\bthat'll\b/g, "that will")
    .replace(/\blet's\b/g, "let us")
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\b(ally|apex|twins|please|kindly|actually|um+|uh+|hmm+)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // "Hey, how are you" is about the question, but "hey" alone is a greeting.
  return (
    words.replace(/^(hey|hi|hello)( there)? (?=\S)(?!there$|again$|buddy$|friend$)/, "") || "hi"
  );
}

async function describeCourses({ scope }: Person) {
  if (scope) return describeProduct(scope.product);
  const courses = await listCourses();
  if (courses.length === 0) return "No courses are published yet. Check back soon.";
  if (courses.length === 1) {
    return `Right now there's one course: ${courses[0].title}. Say "open the course" to begin, or ask me about a topic in it.`;
  }
  const some = courses.slice(0, 4).map((c) => c.title);
  return `There are ${courses.length} courses${courses.length > 4 ? ", such as" : ":"} ${inWords(some)}. Which one interests you?`;
}

async function describeSection(section: Product["section"]) {
  const products = (await listProducts()).filter((p) => p.section === section);
  const kind = section === "COMPLIANCE" ? "compliance training" : "product";
  const ready = products.filter((p) => p.courses.length > 0).map((p) => p.name);
  const some = inWords(products.slice(0, 3).map((p) => p.name));
  const courses = !ready.length
    ? "None of them has a course yet."
    : ready.length === products.length
      ? "Which one would you like?"
      : `${ready.length > 4 ? `${ready.length} of them have` : `So far, ${inWords(ready)} ${ready.length > 1 ? "have" : "has"}`} courses. Which ${kind} would you like?`;
  return `There are ${products.length} ${kind}s, such as ${some}. ${courses}`;
}

async function describeProgress(person: Person) {
  const { id, scope } = person;
  if (scope) {
    const { completed, total, next } = await progressIn(scope, id);
    return next
      ? `You've completed ${completed} of ${total} topics in ${scope.product.name}. Your next topic is "${next.title}". Say "continue" to open it.`
      : `You've completed all ${total} topics in ${scope.product.name}. Well done!`;
  }
  const courses = await listEnrolledCourses(id);
  if (courses.length === 0)
    return `You haven't completed a lesson yet. ${await describeCourses(person)}`;
  const current = courses.find((c) => c.next);
  if (!current?.next) return "You've completed every course you started. Well done!";
  const { completed, total, title, next } = current;
  return `You've completed ${completed} of ${total} lessons in ${title}. Your next lesson is "${next.title}". Say "continue" to open it.`;
}

const inWords = (items: string[]) => new Intl.ListFormat("en").format(items);

function format(options: Intl.DateTimeFormatOptions, timeZone?: string) {
  try {
    return new Intl.DateTimeFormat("en", { ...options, timeZone }).format();
  } catch {
    return new Intl.DateTimeFormat("en", options).format(); // Not a real time zone.
  }
}

function partOfDay(timeZone?: string) {
  const hour = Number(format({ hour: "numeric", hourCycle: "h23" }, timeZone));
  return hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
}
