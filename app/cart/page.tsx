import { Suspense } from "react";
import { Cart } from "../../components/shopping";
export default function Page() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <Cart />
    </Suspense>
  );
}
