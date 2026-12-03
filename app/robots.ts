import type { MetadataRoute } from "next";
import { configuration } from "../lib/server";
export default async function robots(): Promise<MetadataRoute.Robots> {
  try {
    const c = await configuration();
    return {
      rules: {
        userAgent: "*",
        disallow: c.settings.demonstration
          ? "/"
          : ["/account", "/cart", "/checkout", "/login", "/register"],
      },
      ...(c.identity.website_url?.startsWith("https://")
        ? {
            sitemap: new URL("/sitemap.xml", c.identity.website_url).toString(),
          }
        : {}),
    };
  } catch {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
}
