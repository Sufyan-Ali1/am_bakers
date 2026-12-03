import { Suspense } from "react";
import { Auth } from "../../components/account";
export default function Page() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <Auth register />
    </Suspense>
  );
}
