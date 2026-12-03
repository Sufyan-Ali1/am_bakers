import Link from "next/link";
export default function NotFound() {
  return (
    <section className="empty">
      <h1>This page is unavailable</h1>
      <p>The product or page may no longer be available.</p>
      <Link href="/shop">Return to the shop</Link>
    </section>
  );
}
