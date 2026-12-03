import { Suspense } from "react";
import { AccountRouteLoading } from "../../../components/account-route-loading";
import { Orders } from "../../../components/account";
export default function Page() {
  return (
    <Suspense fallback={<AccountRouteLoading />}>
      <Orders accountOnly />
    </Suspense>
  );
}
