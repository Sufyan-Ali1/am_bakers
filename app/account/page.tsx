import { Suspense } from "react";
import { AccountRouteLoading } from "../../components/account-route-loading";
import { Account } from "../../components/account";
export default function Page() {
  return (
    <Suspense fallback={<AccountRouteLoading />}>
      <Account />
    </Suspense>
  );
}
