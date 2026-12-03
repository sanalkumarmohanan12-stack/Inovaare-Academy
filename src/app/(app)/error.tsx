"use client";

export default function ErrorPage() {
  return (
    <div>
      <h1 className="text-3xl font-bold">This page couldn&apos;t load</h1>
      <p className="mt-3 text-muted">
        Your progress is saved. Reload to try again.
      </p>
      <button
        type="button"
        className="btn mt-6"
        onClick={() => window.location.reload()}
      >
        Reload page
      </button>
    </div>
  );
}
