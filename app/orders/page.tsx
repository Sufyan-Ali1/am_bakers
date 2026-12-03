import { Suspense } from "react";
import { Orders } from "../../components/account";
export default function Page() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <Orders />
    </Suspense>
  );
}
