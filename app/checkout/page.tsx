import { Suspense } from "react";
import { Checkout } from "../../components/shopping";
export default function Page() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <Checkout />
    </Suspense>
  );
}
