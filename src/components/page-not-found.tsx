import Link from "next/link";
import { PageBody } from "./page-body";

export function PageNotFound() {
  return (
    <PageBody>
      <h1 className="text-3xl font-bold">We couldn&apos;t find that page</h1>
      <p className="mt-3 text-muted">
        It may have moved, or you may need to enroll in the course first.
      </p>
      <Link href="/welcome" className="btn mt-6">
        See all products
      </Link>
    </PageBody>
  );
}
