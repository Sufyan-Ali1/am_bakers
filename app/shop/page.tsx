import Link from "next/link";
import type { CSSProperties } from "react";
import type { components } from "@retail/types";
import { assetUrl } from "@retail/utils";
import { metadata, read, configuration, base } from "../../lib/server";
import { ProductGrid } from "../../components/store";
import { ShopSort, ShopSidebar } from "../../components/shop-controls";
export const generateMetadata = () => metadata("Shop", "/shop");
export default async function Shop({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const key of [
    "q",
    "category_id",
    "subcategory_id",
    "featured",
    "sort",
    "page",
  ])
    if (typeof raw[key] === "string" && raw[key]) params.set(key, raw[key]);
  params.set("page_size", "12");
  const [page, categories, subcategories, config] = await Promise.all([
    read<components["ProductPage"]>("/products?" + params),
    read<components["CategoryResponse"][]>("/categories"),
    read<components["SubcategoryResponse"][]>("/subcategories"),
    configuration(),
  ]);
  const category = categories.find((c) => c.id === params.get("category_id"));
  const subcategory = subcategories.find(
    (s) => s.id === params.get("subcategory_id"),
  );
  const title = category?.name || "All Products";
  const banner = config.content.sections.find(
    (s) => s.visible && s.kind === "visual",
  )?.visual;
  const hero = assetUrl(
    banner?.visual_url ||
      banner?.image_url ||
      config.content.banners.find((b) => b.visible)?.visual_url ||
      null,
    base,
  );
  function url(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    return "/shop?" + next;
  }
  const groups = categories.filter((c) => !category || c.id === category.id);
  const pageCount = Math.max(1, Math.ceil(page.total / page.page_size));
  const pages = [
    ...new Set([1, page.page - 1, page.page, page.page + 1, pageCount]),
  ]
    .filter((n) => n > 0 && n <= pageCount)
    .sort((a, b) => a - b);
  return (
    <section className="shop-page">
      <div
        className="shop-hero"
        style={
          hero
            ? ({ "--shop-hero": `url("${hero}")` } as CSSProperties)
            : undefined
        }
      >
        <div className="shop-hero-content">
          <nav className="shop-breadcrumb" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
            <span>/</span>
            <Link href="/shop">Shop</Link>
            <span>/</span>
            <strong>{title}</strong>
          </nav>
          <h1>{title}</h1>
          <p>
            {category
              ? `Explore our ${category.name.toLowerCase()} collection.`
              : "Explore our bakery, cakes and everyday essentials."}
          </p>
          <span className="shop-gold-rule" />
        </div>
      </div>
      <div className="shop-category-bar">
        <nav className="shop-category-tabs" aria-label="Product categories">
          <Link
            href={url({ category_id: null, subcategory_id: null })}
            aria-current={!category ? "page" : undefined}
          >
            All Products
          </Link>
          {categories.map((c) => (
            <Link
              key={c.id}
              href={url({ category_id: c.id, subcategory_id: null })}
              aria-current={category?.id === c.id ? "page" : undefined}
            >
              {c.name}
            </Link>
          ))}
        </nav>
        <ShopSort total={page.total} query={params.toString()} />
      </div>
      <div className="shop-layout">
        <ShopSidebar>
          <div className="shop-sidebar-heading">
            <h2>Filters</h2>
            <Link href="/shop">Reset filters</Link>
          </div>
          <div className="shop-sidebar-scroll">
            {category && <h3>Subcategories</h3>}
            {groups.map((c) => {
              const children = subcategories.filter(
                (s) => s.category_id === c.id,
              );
              return children.length ? (
                <details open key={c.id}>
                  <summary>{c.name}</summary>
                  <div className="shop-subcategories">
                    {children.map((s) => (
                      <Link
                        key={s.id}
                        href={url({
                          subcategory_id:
                            subcategory?.id === s.id ? null : s.id,
                        })}
                        aria-current={
                          subcategory?.id === s.id ? "true" : undefined
                        }
                      >
                        <span className="shop-checkbox" aria-hidden="true">
                          {subcategory?.id === s.id ? "✓" : ""}
                        </span>
                        {s.name}
                      </Link>
                    ))}
                  </div>
                </details>
              ) : null;
            })}
          </div>
        </ShopSidebar>
        <div className="shop-results">
          {(category ||
            subcategory ||
            params.has("q") ||
            params.has("featured")) && (
            <div className="shop-filter-chips" aria-label="Selected filters">
              {category && (
                <Link href={url({ category_id: null, subcategory_id: null })}>
                  Category: {category.name} <span aria-hidden="true">×</span>
                </Link>
              )}
              {subcategory && (
                <Link href={url({ subcategory_id: null })}>
                  {subcategory.name} <span aria-hidden="true">×</span>
                </Link>
              )}
              {params.has("q") && (
                <Link href={url({ q: null })}>Search: {params.get("q")} ×</Link>
              )}
              {params.has("featured") && (
                <Link href={url({ featured: null })}>Featured ×</Link>
              )}
              <Link className="shop-clear" href="/shop">
                Clear all
              </Link>
            </div>
          )}
          {page.items.length ? (
            <ProductGrid
              products={page.items}
              purchaseActions
              categoryNames={Object.fromEntries(
                categories.map((c) => [c.id, c.name]),
              )}
              categoryAbovePrice
            />
          ) : (
            <div className="empty">
              <h2>No products found</h2>
              <p>Try another search or clear your filters.</p>
              <Link href="/shop">Clear filters</Link>
            </div>
          )}
          <nav
            className="pagination shop-pagination"
            aria-label="Catalogue pages"
          >
            {page.page > 1 && (
              <Link
                aria-label="Previous page"
                href={url({ page: String(page.page - 1) })}
              >
                ‹
              </Link>
            )}
            {pages.map((n, i) => (
              <span key={n}>
                {i > 0 && n - pages[i - 1]! > 1 && (
                  <span className="pagination-gap">…</span>
                )}
                <Link
                  aria-current={n === page.page ? "page" : undefined}
                  href={url({ page: String(n) })}
                >
                  {n}
                </Link>
              </span>
            ))}
            {page.page < pageCount && (
              <Link
                aria-label="Next page"
                href={url({ page: String(page.page + 1) })}
              >
                ›
              </Link>
            )}
          </nav>
        </div>
      </div>
    </section>
  );
}
