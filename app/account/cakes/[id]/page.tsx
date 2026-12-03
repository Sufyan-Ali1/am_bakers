import { CakeDetail } from "../../../../components/cakes";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ submitted?: string | string[] }>;
}) {
  const [{ id }, search] = await Promise.all([params, searchParams]);
  return <CakeDetail id={id} submitted={search.submitted === "1"} />;
}
