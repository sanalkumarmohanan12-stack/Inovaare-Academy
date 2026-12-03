import type { Metadata } from "next";
import { CourseList } from "@/components/course-list";
import { listCourses } from "@/lib/courses";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Courses" };

export default async function CoursesPage() {
  await requireUser();
  const courses = await listCourses();
  return (
    <>
      <h1 className="text-3xl font-bold">Courses</h1>
      <CourseList courses={courses} />
    </>
  );
}
