import type { CSSProperties } from "react";
import Link from "next/link";
import type { components, BusinessConfig } from "@retail/types";
import { configuration, read, base } from "../lib/server";
import { ProductGrid } from "../components/store";
import { ServiceHighlights } from "../components/service-highlights";
import { Visual } from "../components/visual";

type Section = BusinessConfig["content"]["sections"][number];
export default async function Page() {
  const c = await configuration();
  const categories = await read<components["CategoryResponse"][]>(
    "/categories",
  ).catch(() => []);
  const sections = c.content.sections.filter(
    (s) => s.visible && (s.kind !== "cake" || c.features.custom_cake_booking),
  );
  const configuredShelves = sections.filter(
    (s) => s.kind === "category" && s.category_id,
  );
  // Unconfigured businesses still get useful shelves from their actual category data.
  const shelves: Section[] = configuredShelves.length
    ? configuredShelves
    : [categories[0], categories[categories.length - 1]]
        .filter(
          (category, i, all) =>
            category && all.findIndex((item) => item?.id === category.id) === i,
        )
        .map((category) => ({
          title: `Explore ${category!.name}`,
          body: "Find your everyday favourites and something new to enjoy.",
          category_id: category!.id,
          kind: "category",
          visible: true,
          visual: null,
        }));
  const ids = [
    ...new Set([
      ...categories.slice(0, 6).map((category) => category.id),
      ...shelves.map((s) => s.category_id!),
    ]),
  ];
  const [featured, ...previews] = await Promise.all([
    read<components["ProductPage"]>(
      "/products?page_size=5&featured=true",
    ).catch(() => undefined),
    ...ids.map((id) =>
      read<components["ProductPage"]>(
        `/products?page_size=5&category_id=${encodeURIComponent(id)}`,
      ).catch(() => undefined),
    ),
  ]);
  const catalogue = new Map(ids.map((id, i) => [id, previews[i]]));
  const categoryNames = Object.fromEntries(
    categories.map((category) => [category.id, category.name]),
  );
  const asset = (url: string) =>
    url.startsWith("/branding/") || url.startsWith("/media/")
      ? base.replace(/\/api\/v1\/?$/, "") + url
      : url;
  const banner = c.content.banners.find((b) => b.visible);
  const heroBackdrop =
    banner && ["static", "3d-cake"].includes(banner.presentation)
      ? banner.visual_url
      : null;
  const staticHero = banner?.presentation === "static" && !!heroBackdrop;
  const destinationAllowed = (url: string) =>
    c.features.custom_cake_booking || !/(?:^|\/)cakes(?:[/?#]|$)/.test(url);
  const section = (kind: Section["kind"]) =>
    sections.find((s) => s.kind === kind);
  const cake = section("cake"),
    bakery = section("visual"),
    intro = section("introduction");
  const bakeryBackdrop =
    bakery?.visual?.presentation === "static"
      ? bakery.visual.visual_url || bakery.visual.image_url
      : null;
  const renderShelf = (s: Section, key: string, essentials = false) => {
    const items = s.category_id
      ? catalogue.get(s.category_id)?.items
      : featured?.items;
    return (
      <section
        className={`home-collection${essentials ? " home-essentials" : ""}`}
        key={key}
      >
        <div className="section-heading">
          <div>
            {!essentials && <p className="eyebrow">Discover the collection</p>}
            <h2>{s.title}</h2>
            <p>{s.body}</p>
          </div>
          <Link
            className="text-link"
            href={
              s.visual?.primary_cta?.url ||
              (s.category_id ? `/shop?category_id=${s.category_id}` : "/shop")
            }
          >
            {s.visual?.primary_cta?.label ||
              (essentials && s.category_id
                ? `View All ${categoryNames[s.category_id] || "Products"}`
                : "View all")}{" "}
            <span aria-hidden="true">→</span>
          </Link>
        </div>
        {items ? (
          items.length ? (
            <ProductGrid
              products={items}
              purchaseActions
              categoryNames={categoryNames}
              categoryAbovePrice={essentials}
            />
          ) : (
            <p>
              New favourites are on their way.{" "}
              <Link href="/shop">Browse the shop</Link>
            </p>
          )
        ) : (
          <p role="status">
            This collection is temporarily unavailable.{" "}
            <Link href="/shop">Open the shop</Link>
          </p>
        )}
      </section>
    );
  };
  return (
    <div className="home-page">
      <div
        className={`home-hero-band${heroBackdrop ? " has-photographic-backdrop" : ""}${staticHero ? " has-static-hero" : ""}`}
        style={
          heroBackdrop
            ? ({
                "--hero-backdrop": `url(${JSON.stringify(asset(heroBackdrop))})`,
              } as CSSProperties)
            : undefined
        }
      >
        <section className="hero home-hero">
          <div className="hero-copy">
            <p className="eyebrow">
              <span aria-hidden="true" />
              {c.identity.display_name}
            </p>
            <h1>
              {banner?.title ||
                c.identity.tagline ||
                "Good things for every day."}
            </h1>
            <p>{banner?.description || c.identity.description}</p>
            <div className="actions">
              <Link
                className="button home-gold-button"
                href={
                  banner?.primary_cta &&
                  destinationAllowed(banner.primary_cta.url)
                    ? banner.primary_cta.url
                    : "/shop"
                }
              >
                {banner?.primary_cta?.label || "Shop now"}
                <span aria-hidden="true">↗</span>
              </Link>
              {c.features.custom_cake_booking && (
                <Link
                  className="button outline"
                  href={
                    banner?.secondary_cta?.url &&
                    destinationAllowed(banner.secondary_cta.url)
                      ? banner.secondary_cta.url
                      : "/cakes"
                  }
                >
                  {banner?.secondary_cta?.label || "Customize your cake"}
                </Link>
              )}
            </div>
            <div className="hero-service-notes">
              {c.features.home_delivery && c.settings.delivery_available && (
                <span>
                  <i aria-hidden="true">✓</i> Delivery in selected areas
                </span>
              )}
              {c.features.store_pickup && c.settings.pickup_available && (
                <span>
                  <i aria-hidden="true">✓</i> Convenient store pickup
                </span>
              )}
            </div>
          </div>
          {staticHero && (
            <div
              className="static-hero-art"
              role="img"
              aria-label="Chocolate celebration cake with floating sponge layers, cream and strawberries against a burgundy studio background."
            />
          )}
          {!staticHero &&
            banner &&
            (banner.image_url ||
              banner.poster_url ||
              banner.presentation === "3d-cake") && (
              <Visual visual={banner} hero />
            )}
        </section>
      </div>
      <section className="home-categories">
        <div className="centered-heading">
          <p className="eyebrow">A little of what you love</p>
          <h2>{section("categories")?.title || "Shop by category"}</h2>
        </div>
        <nav className="category-tiles" aria-label="Shop by category">
          {categories.slice(0, 6).map((category) => {
            const product = catalogue
              .get(category.id)
              ?.items.find((p) => p.images.length);
            return (
              <Link
                key={category.id}
                href={`/shop?category_id=${category.id}`}
                className="category-tile"
              >
                <div>
                  {product ? (
                    <img
                      src={asset(product.images[0]!)}
                      alt=""
                      width="400"
                      height="320"
                      loading="lazy"
                    />
                  ) : (
                    <span className="category-monogram" aria-hidden="true">
                      {category.name.slice(0, 1)}
                    </span>
                  )}
                </div>
                <span>
                  {category.name}
                  <span aria-hidden="true">↗</span>
                </span>
              </Link>
            );
          })}
        </nav>
        {categories.length > 6 && (
          <Link className="text-link" href="/shop">
            Browse all categories →
          </Link>
        )}
      </section>
      {renderShelf(
        section("featured") || {
          title: "Customer favourites",
          body: "A few favourites, chosen for you.",
          kind: "featured",
          visible: true,
          category_id: null,
          visual: null,
        },
        "featured",
      )}
      {cake && (
        <section className="home-cake-banner">
          <div className="home-cake-copy">
            <p className="eyebrow">Made your way</p>
            <h2>{cake.title}</h2>
            <p>{cake.body}</p>
            <ol className="home-cake-steps">
              <li>
                <span>01</span>
                <div>
                  <strong>Choose your cake</strong>
                  <p>Select a size and flavour.</p>
                </div>
              </li>
              <li>
                <span>02</span>
                <div>
                  <strong>Make it yours</strong>
                  <p>Add details and your design.</p>
                </div>
              </li>
              <li>
                <span>03</span>
                <div>
                  <strong>Send your request</strong>
                  <p>Our team confirms the details.</p>
                </div>
              </li>
            </ol>
            <Link className="button home-gold-button" href="/cakes">
              Book your custom cake <span aria-hidden="true">→</span>
            </Link>
          </div>
          {cake.visual?.image_url && (
            <img
              className="home-cake-photo"
              src={asset(cake.visual.image_url)}
              alt={cake.visual.title || "Celebration cake"}
              width="800"
              height="700"
              loading="lazy"
            />
          )}
        </section>
      )}
      {shelves[0] && renderShelf(shelves[0], "first-shelf")}
      {bakery && (
        <section
          className={`home-bakery-banner${bakeryBackdrop ? " home-bakery-photo-banner" : ""}`}
          style={
            bakeryBackdrop
              ? ({
                  "--bakery-backdrop": `url(${JSON.stringify(asset(bakeryBackdrop))})`,
                } as CSSProperties)
              : undefined
          }
        >
          <div>
            {!bakeryBackdrop && (
              <p className="eyebrow">Everyday moments, made better</p>
            )}
            <h2>{bakery.title}</h2>
            <p>{bakery.body}</p>
            <Link
              className="button"
              href={bakery.visual?.primary_cta?.url || "/shop"}
            >
              {bakery.visual?.primary_cta?.label || "Explore the collection"}
              <span aria-hidden="true">→</span>
            </Link>
          </div>
          {!bakeryBackdrop &&
            (bakery.visual?.image_url || bakery.visual?.poster_url) && (
              <img
                src={asset(
                  (bakery.visual.image_url || bakery.visual.poster_url)!,
                )}
                alt={bakery.visual.title}
                width="1000"
                height="600"
                loading="lazy"
              />
            )}
        </section>
      )}
      {shelves.slice(1).map((s, i) => renderShelf(s, `shelf-${i}`, i === 0))}
      <ServiceHighlights config={c} />
      {intro && (
        <section className="home-about">
          <div className="home-about-mark">
            {c.identity.logo_url && (
              <img
                src={asset(c.identity.logo_url)}
                alt={c.identity.display_name}
                width="200"
                height="200"
                loading="lazy"
              />
            )}
            <span>{c.identity.business_type}</span>
          </div>
          <div>
            <p className="eyebrow">A little about us</p>
            <h2>{intro.title}</h2>
            <p>{intro.body}</p>
            <p className="home-about-address">{c.identity.address}</p>
            <Link className="button home-gold-button" href="/about">
              Our story <span aria-hidden="true">→</span>
            </Link>
          </div>
        </section>
      )}
      {sections
        .filter((s) => s.kind === "text")
        .map((s, i) => (
          <section key={`text-${i}`}>
            <h2>{s.title}</h2>
            <p>{s.body}</p>
          </section>
        ))}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Store",
            name: c.identity.name,
            address: c.identity.address,
            ...(c.identity.phone ? { telephone: c.identity.phone } : {}),
          }).replace(/</g, "\\u003c"),
        }}
      />
    </div>
  );
}
