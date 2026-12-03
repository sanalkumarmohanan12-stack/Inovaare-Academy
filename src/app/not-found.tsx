import Link from "next/link";

export default function NotFound() {
  return (
    <div>
      <h1 className="text-3xl font-bold">We couldn&apos;t find that page</h1>
      <p className="mt-3 text-muted">
        It may have moved, or you may need to enroll in the course first.
      </p>
      <Link href="/" className="btn mt-6">
        See all courses
      </Link>
    </div>
  );
}
