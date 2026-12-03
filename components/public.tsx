"use client";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Product, components } from "@retail/types";
import {
  api,
  guestRequest,
  rememberCart,
  errorMessage,
  image,
  money,
  ProductGrid,
  useStore,
} from "./store";
import { PageBanner } from "./page-banner";
export function Collection({
  category,
  featured = false,
  initial,
}: {
  category?: string | null;
  featured?: boolean;
  initial?: components["ProductPage"];
}) {
  const q = useQuery({
    queryKey: ["public", "products", category, featured],
    initialData: initial,
    queryFn: () =>
      api.request<components["ProductPage"]>(
        `/products?page_size=4${category ? `&category_id=${encodeURIComponent(category)}` : ""}${featured ? "&featured=true" : ""}`,
      ),
    refetchInterval: 30000,
  });
  if (q.isError)
    return (
      <p role="alert">
        Products could not load.{" "}
        <button onClick={() => q.refetch()}>Retry</button>
      </p>
    );
  if (!q.data) return <p role="status">Loading products…</p>;
  return q.data.items.length ? (
    <ProductGrid products={q.data.items} />
  ) : (
    <p>New products are on their way. Explore the full catalogue.</p>
  );
}
export function Categories({
  initial,
}: {
  initial?: components["CategoryResponse"][];
}) {
  const q = useQuery({
    queryKey: ["public", "categories"],
    initialData: initial,
    queryFn: () => api.request<components["CategoryResponse"][]>("/categories"),
    refetchInterval: 30000,
  });
  return (
    <nav aria-label="Product categories" className="categories">
      <Link href="/shop">All products</Link>
      {q.isError && (
        <span role="alert">
          Categories could not load.{" "}
          <button onClick={() => q.refetch()}>Retry</button>
        </span>
      )}
      {q.data?.map((c) => (
        <Link key={c.id} href={`/shop?category_id=${c.id}`}>
          {c.name}
        </Link>
      ))}
    </nav>
  );
}
export function ProductDetail({
  product,
  variants,
}: {
  product: Product;
  variants: components["VariantResponse"][];
}) {
  const { config, user, notice, checking } = useStore(),
    router = useRouter(),
    cache = useQueryClient();
  const [variant, setVariant] = useState(""),
    [quantity, setQuantity] = useState(1),
    [photo, setPhoto] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const v = variants.find((v) => v.id === variant);
  return (
    <div className="storefront-page product-page">
      <PageBanner
        title={product.name}
        parent={{ href: "/shop", label: "Shop" }}
        breadcrumbOnly
      />
      <section className="product-detail">
        <div className="product-gallery" aria-label="Product images">
          <div className="detail-photo">
            {product.images[photo] ? (
              <img
                src={image(product.images[photo])}
                width="900"
                height="750"
                alt={product.name}
              />
            ) : (
              <p>Image coming soon</p>
            )}
          </div>
          <div
            className="thumbnails"
            role="group"
            aria-label="Choose product image"
          >
            {product.images.map((p, i) => (
              <button
                className="quiet"
                key={i}
                aria-label={`View image ${i + 1}`}
                aria-pressed={photo === i}
                onClick={() => setPhoto(i)}
              >
                <img src={image(p)} width="80" height="64" alt="" />
              </button>
            ))}
          </div>
        </div>
        <div className="product-copy">
          <p className="eyebrow">Product details</p>
          <h1>{product.name}</h1>
          <p className="price">
            {money(config, v?.price_minor ?? product.price_minor)}
          </p>
          <p>{product.description}</p>
          <p
            className={`product-availability${product.available ? "" : " unavailable"}`}
          >
            {product.available
              ? "Available to request · Staff will confirm your order"
              : "Currently unavailable"}
          </p>
          <form
            aria-busy={busy}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!user && !config.features.guest_checkout) {
                rememberCart({
                  product_id: product.id,
                  variant_id: variant || null,
                  quantity,
                });
                router.push(
                  `/login?next=${encodeURIComponent(`/products/${product.id}`)}`,
                );
                return;
              }
              setBusy(true);
              setError("");
              try {
                const request = user ? api.request : guestRequest;
                const lines =
                  await request<components["CartItemResponse"][]>("/cart");
                const existing = lines.find(
                  (l) =>
                    l.product_id === product.id &&
                    l.variant_id === (variant || null),
                );
                await request("/cart", {
                  method: "PUT",
                  body: JSON.stringify({
                    product_id: product.id,
                    variant_id: variant || null,
                    quantity: quantity + (existing?.quantity ?? 0),
                  }),
                });
                await cache.invalidateQueries({
                  queryKey: ["private", "cart"],
                });
                notice(`${product.name} added to your cart.`);
              } catch (e) {
                setError(errorMessage(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            {!!variants.length && (
              <label>
                Select variant
                <select
                  required
                  value={variant}
                  onChange={(e) => setVariant(e.target.value)}
                >
                  <option value="">Choose an option</option>
                  {variants.map((v) => (
                    <option key={v.id} value={v.id} disabled={!v.available}>
                      {v.name} · {money(config, v.price_minor)}
                      {v.available ? "" : " · Unavailable"}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Quantity
              <input
                type="number"
                min="1"
                max="100"
                required
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button
              disabled={
                busy ||
                checking ||
                !product.available ||
                (!!variants.length && !v?.available) ||
                (!config.features.customer_accounts &&
                  !config.features.guest_checkout)
              }
            >
              {busy ? "Adding…" : "Add to cart"}
            </button>
          </form>
          <p className="fine">
            Photography is illustrative. Final availability is confirmed by the
            store.
          </p>
        </div>
      </section>
      <section className="product-related">
        <p className="eyebrow">Explore the shop</p>
        <h2>You may also like</h2>
        <Collection category={product.category_id} />
      </section>
    </div>
  );
}
