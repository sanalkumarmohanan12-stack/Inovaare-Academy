import "server-only";
import { getAudience, productsFor } from "./audience";
import { courseCard } from "./courses";
import { db } from "./db";

const byOrder = { order: "asc" } as const;

/** The courses of a training that the viewer can take: prospects never get its final assessment. */
const withCourses = async () => {
  const prospect = (await getAudience()) === "PROSPECT";
  return {
    courses: {
      where: { published: true, ...(prospect ? { kind: { not: "ASSESSMENT" as const } } : {}) },
      orderBy: byOrder,
      include: courseCard,
    },
  } as const;
};

/** Every compliance training and then every product in the viewer's library, with the courses they can take. */
export async function listProducts() {
  return db.product.findMany({
    where: productsFor(await getAudience()),
    orderBy: [{ section: "asc" }, byOrder],
    include: await withCourses(),
  });
}

export async function getProduct(slug: string) {
  return db.product.findUnique({
    where: { slug, ...productsFor(await getAudience()) },
    include: await withCourses(),
  });
}

export type Product = Awaited<ReturnType<typeof listProducts>>[number];

/** The first letters of a name's main words, so that "policies" finds "Policy and Procedures". */
const stems = (name: string) =>
  words(name)
    .filter((w) => !/^(and|of|system)$/.test(w))
    .map((w) => w.slice(0, 5));

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/\bk\.? ?p\.? ?i\b/g, "kpi")
    .replace(/\bp\.? ?q\.? ?i\b/g, "pqi")
    .replace(/\ba ?(&|and|n) ?g\b/g, "appeals grievances")
    .replace(/\ba (pill|peel)s?\b/g, "appeals")
    .replace(/\bpolicies\b/g, "policy")
    .replace(/\bhipp?a\b/g, "hipaa")
    .replace(/\bf\.? ?w\.? ?a\b/g, "fraud waste abuse")
    .replace(/\binfo ?sec(urity)?\b/g, "information security")
    .replace(/\bposch\b|\bsexual harass?ment\b/g, "posh")
    .replace(/\bcalend[ae]rs?\b/g, "calendar")
    .match(/[a-z0-9']+/g) ?? [];

/** Words around a product's name that don't ask for anything more specific. */
const AROUND =
  /^(novi|hey|hi|please|can|could|would|will|you|i|i'd|i'm|we|me|my|us|let|let's|want|wanna|like|need|love|to|go|get|take|bring|up|back|in|into|on|for|from|about|with|of|the|a|an|and|is|are|there|do|does|have|has|any|some|what|which|how|many|much|show|see|view|look|at|find|list|give|tell|know|learn|learning|study|teach|training|train|open|enter|start|begin|join|launch|now|today|something|more|products?|compliance|modules?|courses?|lessons?|pages?|system|available|ok|okay|yes|so|it|this|that)$/;

/** The product someone named. It is `alone` if they asked for nothing more specific. */
export async function findProduct(text: string) {
  const said = words(text);
  for (const product of await listProducts()) {
    const name = stems(product.name);
    if (!name.every((stem) => said.some((word) => word.startsWith(stem)))) continue;
    const rest = said.filter((word) => !name.some((stem) => word.startsWith(stem)));
    return { product, alone: rest.every((word) => AROUND.test(word)) };
  }
  return null;
}

export function describeProduct({ name, courses }: Product) {
  if (courses.length === 0)
    return `${name} doesn't have any courses yet. What else would you like to learn?`;
  if (courses.length === 1) return `${name} has the course "${courses[0].title}". Shall I open it?`;
  const titles = new Intl.ListFormat("en").format(courses.slice(0, 4).map((c) => c.title));
  return `${name} has ${courses.length} courses${courses.length > 4 ? ", such as" : ":"} ${titles}. Which one would you like?`;
}
