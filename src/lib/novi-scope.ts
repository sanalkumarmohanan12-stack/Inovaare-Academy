import "server-only";
import { getOutline, lessonsIn, visibleCourses } from "./courses";
import { db } from "./db";
import type { NoviEvent } from "./novi-protocol";
import { getProduct, type Product } from "./products";

/** In a product's training, NOVI only talks about that product. */
export type Scope = {
  product: Product;
  /** The topic on the screen. */
  lesson: { id: string; title: string; summary: string } | null;
};

/** Returns null if there is no such product. */
export async function loadScope(slug: string, lessonId?: string): Promise<Scope | null> {
  const course = await visibleCourses();
  const [product, lesson] = await Promise.all([
    getProduct(slug),
    lessonId
      ? db.lesson.findFirst({
          where: {
            id: lessonId,
            module: { course: { ...course, product: { ...course.product, slug } } },
          },
          select: { id: true, title: true, summary: true },
        })
      : null,
  ]);
  return product && { product, lesson };
}

/** The reply to anything that isn't about this product. */
export function outside({ product }: Scope): NoviEvent[] {
  return [
    {
      type: "text",
      text: `Here I can only help with ${product.name}. For anything else, ask me in the Library.`,
    },
    {
      type: "links",
      links: [
        { href: "/welcome", title: "Library", detail: "All compliance and product trainings" },
      ],
    },
  ];
}

/** How far someone is in this product's training. */
export async function progressIn({ product, lesson }: Scope, userId: string) {
  const outline = await getOutline(product.slug, userId);
  const lessons = lessonsIn(outline?.courses ?? []);
  const here = lessons.findIndex((l) => l.id === lesson?.id);
  return {
    total: lessons.length,
    completed: lessons.filter((l) => l.completed).length,
    /** The first topic they haven't completed. */
    next: lessons.find((l) => !l.completed) ?? null,
    /** The topic after the one on the screen. */
    following: here === -1 ? null : (lessons[here + 1] ?? null),
  };
}
