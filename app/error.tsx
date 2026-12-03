"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="empty">
      <h1>We couldn’t load this page</h1>
      <p role="alert">Please check your connection and try again.</p>
      <button onClick={reset}>Retry</button>
    </section>
  );
}
