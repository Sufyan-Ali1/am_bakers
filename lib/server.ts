import type { Metadata } from "next";
import type { BusinessConfig } from "@retail/types";
import { assetUrl } from "@retail/utils";
import { defaultApiBase } from "@retail/business-config";
export const base =
  process.env.BACKEND_API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  defaultApiBase;
export async function read<T>(path: string): Promise<T> {
  const response = await fetch(base + path, { cache: "no-store" });
  if (!response.ok)
    throw new Error(`The store could not load this page (${response.status}).`);
  return response.json();
}
export async function configuration() {
  return read<BusinessConfig>("/config");
}
export async function metadata(title?: string, path = "/"): Promise<Metadata> {
  try {
    const c = await configuration();
    const name = c.identity.seo.title || c.identity.display_name;
    const website = c.identity.website_url;
    const favicon = assetUrl(
      c.identity.favicon_url || c.identity.logo_url,
      base,
    );
    const url = website?.startsWith("https://")
      ? new URL(path, website).toString()
      : undefined;
    return {
      title: title ? `${title} | ${name}` : name,
      ...(favicon
        ? { icons: { icon: favicon, shortcut: favicon, apple: favicon } }
        : {}),
      description:
        c.identity.seo.description || c.identity.description || undefined,
      robots: c.settings.demonstration
        ? { index: false, follow: false }
        : { index: true, follow: true },
      openGraph: {
        title: title || name,
        description: c.identity.seo.description,
        ...(url ? { url } : {}),
      },
      ...(url ? { alternates: { canonical: url } } : {}),
    };
  } catch {
    return {
      title: "Store temporarily unavailable",
      robots: { index: false, follow: false },
    };
  }
}
