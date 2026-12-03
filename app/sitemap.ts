import type { MetadataRoute } from "next";
import type { ProductPage } from "@retail/types";
import { configuration, read } from "../lib/server";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  try {
    const c = await configuration(),
      root = c.identity.website_url;
    if (c.settings.demonstration || !root?.startsWith("https://")) return [];
    const paths = ["/", "/shop", "/about"];
    if (c.features.custom_cake_booking) paths.push("/cakes");
    let page = 1;
    while (page <= 10000) {
      const p = await read<ProductPage>(`/products?page=${page}&page_size=100`);
      paths.push(...p.items.map((p) => `/products/${p.id}`));
      if (page * 100 >= p.total) break;
      page++;
    }
    return paths.map((path) => ({ url: new URL(path, root).toString() }));
  } catch {
    return [];
  }
}
