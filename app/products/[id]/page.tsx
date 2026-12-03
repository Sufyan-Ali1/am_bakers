import { notFound } from "next/navigation";
import type { components, Product } from "@retail/types";
import { read, metadata } from "../../../lib/server";
import { ProductDetail } from "../../../components/public";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  try {
    const p = await read<Product>(`/products/${encodeURIComponent(id)}`);
    return metadata(p.name, `/products/${id}`);
  } catch {
    return metadata("Product unavailable");
  }
}
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const path = `/products/${encodeURIComponent(id)}`;
  let product;
  try {
    product = await read<Product>(path);
  } catch {
    notFound();
  }
  const variants = await read<components["VariantResponse"][]>(
    path + "/variants",
  );
  return <ProductDetail key={id} product={product} variants={variants} />;
}
