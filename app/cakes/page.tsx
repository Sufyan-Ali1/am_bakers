import { Suspense } from "react";
import { CakeRequest } from "../../components/cakes";
export default function Page() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <CakeRequest />
    </Suspense>
  );
}
