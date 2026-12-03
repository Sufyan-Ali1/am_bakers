import { Suspense } from "react";
import { AccountRouteLoading } from "../../../components/account-route-loading";
import { Cakes } from "../../../components/cakes";
export default function Page() {
  return (
    <Suspense fallback={<AccountRouteLoading />}>
      <Cakes />
    </Suspense>
  );
}
