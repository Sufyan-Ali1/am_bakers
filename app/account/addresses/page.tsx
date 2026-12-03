import { Suspense } from "react";
import { AccountRouteLoading } from "../../../components/account-route-loading";
import { Addresses } from "../../../components/account";
export default function Page() {
  return (
    <Suspense fallback={<AccountRouteLoading />}>
      <Addresses />
    </Suspense>
  );
}
