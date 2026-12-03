import type { Metadata } from "next";
import { CourseList } from "@/components/course-list";
import { listCourses, listEnrolledCourses } from "@/lib/courses";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Courses" };

export default async function CoursesPage() {
  const user = await requireUser();
  const [courses, progress] = await Promise.all([listCourses(), listEnrolledCourses(user.id)]);
  return (
    <>
      <h1 className="text-3xl font-bold">Courses</h1>
      <CourseList courses={courses} progress={progress} />
    </>
  );
}
