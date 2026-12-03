"use client";
import { ApiError } from "@retail/api-client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { components } from "@retail/types";
import {
  api,
  errorMessage,
  image,
  money,
  QueryState,
  ShoppingAccess,
  guestRequest,
  useStore,
} from "./store";
import { AddressDialog, useAddresses } from "./account";
import { StoreIcon } from "./icons";
export function useCart() {
  const { user, checking, config } = useStore();
  return useQuery({
    queryKey: ["private", "cart", user?.id ?? "guest"],
    queryFn: () =>
      (user ? api.request : guestRequest)<components["CartItemResponse"][]>(
        "/cart",
      ),
    enabled: !checking && (!!user || config.features.guest_checkout),
    refetchInterval: 30000,
  });
}
export function Cart() {
  const { config, notice, user } = useStore(),
    q = useCart(),
    cache = useQueryClient();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const mutationPending = useRef(false);
  const last = useRef<string | null>(null);
  const fingerprint = JSON.stringify(
    q.data?.map((l) => [l.id, l.unit_price_minor, l.available]),
  );
  if (q.data && last.current !== fingerprint) {
    if (last.current !== null)
      queueMicrotask(() =>
        notice(
          "Your cart has been refreshed. Please review current prices and availability.",
        ),
      );
    last.current = fingerprint;
  }
  async function change(path: string, method: string, body?: unknown) {
    if (mutationPending.current) return;
    mutationPending.current = true;
    setBusy(true);
    setError("");
    try {
      await (user ? api.request : guestRequest)(path, {
        method,
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      await cache.invalidateQueries({ queryKey: ["private", "cart"] });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      mutationPending.current = false;
      setBusy(false);
    }
  }
  const lines = q.data;
  const unavailable = lines?.some((line) => !line.available);
  const itemCount = lines?.reduce((total, line) => total + line.quantity, 0);
  function quantity(line: components["CartItemResponse"], value: number) {
    if (
      busy ||
      !line.available ||
      !Number.isInteger(value) ||
      value < 1 ||
      value > 100 ||
      value === line.quantity
    )
      return;
    void change("/cart", "PUT", {
      product_id: line.product_id,
      variant_id: line.variant_id,
      quantity: value,
    });
  }
  return (
    <div className="cart-page">
      <div className="cart-banner">
        <div className="cart-shell">
          <nav className="cart-breadcrumb" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
            <span aria-hidden="true">→</span>
            <span aria-current="page">Cart</span>
          </nav>
          <h1>Your cart</h1>
          {lines && (
            <p>
              {itemCount} {itemCount === 1 ? "item" : "items"} in your cart
            </p>
          )}
        </div>
      </div>
      <div className="cart-shell cart-content">
        <ShoppingAccess>
          <QueryState query={q} />
          {error && (
            <p className="cart-error" role="alert">
              {error}
            </p>
          )}
          {!q.isError && lines?.length === 0 ? (
            <div className="cart-empty">
              <span className="cart-empty-icon">
                <StoreIcon name="cart" width="64" height="64" />
              </span>
              <h2>Your cart is empty</h2>
              <p>
                Find a little something you love. Browse the shop and make it
                yours.
              </p>
              <Link className="button" href="/shop">
                Continue shopping
              </Link>
            </div>
          ) : (
            lines &&
            lines.length > 0 && (
              <div className="cart-layout" aria-busy={busy}>
                <div className="cart-products">
                  {lines.map((line) => (
                    <article className="cart-product" key={line.id}>
                      <Link
                        className="cart-product-image"
                        href={`/products/${line.product_id}`}
                        aria-label={`View ${line.product_name}`}
                      >
                        {line.product_images[0] ? (
                          <img
                            src={image(line.product_images[0])}
                            width="160"
                            height="160"
                            alt=""
                          />
                        ) : (
                          <StoreIcon name="basket" width="48" height="48" />
                        )}
                      </Link>
                      <div className="cart-product-details">
                        <h2>
                          <Link href={`/products/${line.product_id}`}>
                            {line.product_name}
                          </Link>
                        </h2>
                        {line.variant_name && (
                          <p className="cart-variant">{line.variant_name}</p>
                        )}
                        <p>{money(config, line.unit_price_minor)} each</p>
                        {!line.available && (
                          <p className="cart-unavailable" role="status">
                            Unavailable. Remove this item before checkout.
                          </p>
                        )}
                        <div className="cart-product-actions">
                          <div
                            className="cart-quantity"
                            role="group"
                            aria-label={`Quantity for ${line.product_name}${line.variant_name ? `, ${line.variant_name}` : ""}`}
                          >
                            <button
                              type="button"
                              aria-label={`Decrease quantity for ${line.product_name}${line.variant_name ? `, ${line.variant_name}` : ""}`}
                              disabled={
                                busy || !line.available || line.quantity <= 1
                              }
                              onClick={() => quantity(line, line.quantity - 1)}
                            >
                              −
                            </button>
                            <input
                              aria-label={`Quantity for ${line.product_name}${line.variant_name ? `, ${line.variant_name}` : ""}`}
                              type="number"
                              inputMode="numeric"
                              min="1"
                              max="100"
                              step="1"
                              value={line.quantity}
                              disabled={busy || !line.available}
                              onChange={(event) =>
                                quantity(line, Number(event.target.value))
                              }
                            />
                            <button
                              type="button"
                              aria-label={`Increase quantity for ${line.product_name}${line.variant_name ? `, ${line.variant_name}` : ""}`}
                              disabled={
                                busy || !line.available || line.quantity >= 100
                              }
                              onClick={() => quantity(line, line.quantity + 1)}
                            >
                              +
                            </button>
                          </div>
                          <button
                            className="cart-remove"
                            disabled={busy}
                            onClick={() => change(`/cart/${line.id}`, "DELETE")}
                            aria-label={`Remove ${line.product_name}${line.variant_name ? `, ${line.variant_name}` : ""}`}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                      <div className="cart-line-total">
                        <span>Line total</span>
                        <strong>{money(config, line.line_total_minor)}</strong>
                      </div>
                    </article>
                  ))}
                </div>
                <aside className="cart-summary" aria-label="Order summary">
                  <h2>Order summary</h2>
                  <p className="cart-subtotal">
                    <span>Subtotal</span>
                    <strong>
                      {money(
                        config,
                        lines.reduce(
                          (total, line) => total + line.line_total_minor,
                          0,
                        ),
                      )}
                    </strong>
                  </p>
                  <p>Delivery is calculated at checkout.</p>
                  {unavailable && (
                    <p className="cart-unavailable">
                      Remove unavailable items to continue.
                    </p>
                  )}
                  {unavailable || busy || q.isError ? (
                    <button disabled>Continue to checkout</button>
                  ) : (
                    <Link className="button" href="/checkout">
                      Continue to checkout
                      <StoreIcon name="arrow" width="18" height="18" />
                    </Link>
                  )}
                  <Link className="cart-continue" href="/shop">
                    Continue shopping
                  </Link>
                </aside>
              </div>
            )
          )}
        </ShoppingAccess>
      </div>
    </div>
  );
}

export function Checkout() {
  return (
    <div className="checkout-page">
      <div className="checkout-banner">
        <div className="checkout-shell">
          <nav className="checkout-breadcrumb" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
            <span aria-hidden="true">→</span>
            <Link href="/cart">Cart</Link>
            <span aria-hidden="true">→</span>
            <span aria-current="page">Checkout</span>
          </nav>
          <h1>Checkout</h1>
          <p>A few details, then we’ll take it from here.</p>
        </div>
      </div>
      <div className="checkout-shell checkout-content">
        <ShoppingAccess>
          <CheckoutForm />
        </ShoppingAccess>
      </div>
    </div>
  );
}
function CheckoutForm() {
  const { config, user } = useStore(),
    cart = useCart(),
    addresses = useAddresses(),
    cache = useQueryClient(),
    router = useRouter();
  const areas = useQuery({
    queryKey: ["public", "areas"],
    queryFn: () =>
      api.request<components["DeliveryAreaResponse"][]>("/delivery-areas"),
    refetchInterval: 30000,
  });
  const guest = !user;
  const request = guest ? guestRequest : api.request;
  const methods = config.settings.accepted_payment_methods;
  const [contact, setContact] = useState({ name: "", phone: "" });
  const [guestAddress, setGuestAddress] = useState({ line: "", city: "" });
  const pickup =
      config.features.store_pickup && config.settings.pickup_available,
    delivery =
      config.features.home_delivery && config.settings.delivery_available;
  const [fulfilment, setFulfilment] = useState(pickup ? "pickup" : "delivery"),
    [area, setArea] = useState(""),
    [address, setAddress] = useState(""),
    [method, setMethod] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [newAddress, setNewAddress] = useState(false),
    [reviewed, setReviewed] = useState("");
  const attempt = useRef<{
      key: string;
      body: string;
      lines: components["CartItemResponse"][];
      charge: number;
    } | null>(null),
    submitting = useRef(false);
  const signature = (lines: components["CartItemResponse"][]) =>
    JSON.stringify(
      lines.map((l) => [
        l.id,
        l.quantity,
        l.unit_price_minor,
        l.line_total_minor,
        l.available,
      ]),
    );
  const compatible = methods.filter(
    (m) =>
      (!guest && m === "simulated_advance") ||
      (fulfilment === "delivery"
        ? m === "cash_on_delivery"
        : m === "pay_at_pickup"),
  );
  const lines = attempt.current?.lines ?? cart.data;
  const subtotal = lines?.reduce((n, l) => n + l.line_total_minor, 0) ?? 0,
    charge =
      attempt.current?.charge ??
      (fulfilment === "delivery"
        ? (areas.data?.find((a) => a.id === area)?.charge_minor ?? 0)
        : 0);
  const deliveryPending =
    fulfilment === "delivery" &&
    !attempt.current &&
    (!area || !areas.data?.some((a) => a.id === area) || areas.isError);
  const restrictions = !config.settings.accepting_orders
    ? "The store is not accepting orders at present."
    : !pickup && !delivery
      ? "Ordering is unavailable at present."
      : subtotal < config.settings.minimum_order_minor
        ? "Your cart is below the minimum order. Add items to continue."
        : "";
  const blocked =
    !attempt.current &&
    (!!restrictions ||
      cart.isError ||
      lines?.some((l) => !l.available) ||
      !compatible.includes(method as (typeof compatible)[number]) ||
      (fulfilment === "delivery" &&
        (deliveryPending ||
          (!guest && !addresses.data?.some((a) => a.id === address)))));
  return (
    <>
      {!attempt.current && <CheckoutQueryState query={cart} />}
      {lines?.length === 0 && !cart.isPending && !cart.isError ? (
        <div className="checkout-empty">
          <StoreIcon name="basket" width="48" height="48" />
          <h2>Your cart is empty</h2>
          <p>Find something you love before checking out.</p>
          <Link className="button" href="/shop">
            Visit the shop
          </Link>
        </div>
      ) : lines && lines.length > 0 ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (submitting.current || blocked) return;
            submitting.current = true;
            setBusy(true);
            setError("");
            try {
              const latest =
                await request<components["CartItemResponse"][]>("/cart");
              if (!attempt.current && fulfilment === "delivery") {
                const latestAreas =
                  await api.request<components["DeliveryAreaResponse"][]>(
                    "/delivery-areas",
                  );
                cache.setQueryData(["public", "areas"], latestAreas);
                const selected = latestAreas.find((a) => a.id === area);
                if (!selected)
                  throw new Error(
                    "This delivery area is no longer available. Select another area.",
                  );
                if (selected.charge_minor !== charge) {
                  setReviewed("");
                  throw new Error(
                    "The delivery charge has changed. Review the updated total and confirm again.",
                  );
                }
              }
              const current = signature(latest);
              if (
                !attempt.current &&
                (current !== signature(cart.data ?? []) ||
                  current + ":" + charge !== reviewed)
              ) {
                cache.setQueryData(
                  ["private", "cart", user?.id ?? "guest"],
                  latest,
                );
                setReviewed("");
                throw new Error(
                  "Review the current items and totals below, then select Place order again to confirm.",
                );
              }
              if (
                !attempt.current &&
                (!latest.length || latest.some((l) => !l.available))
              )
                throw new Error(
                  "Remove unavailable items from your cart before placing an order.",
                );
              const body = JSON.stringify({
                fulfilment,
                payment_method: method,
                ...(guest ? { contact } : {}),
                ...(fulfilment === "delivery"
                  ? {
                      delivery_area_id: area,
                      ...(guest
                        ? {
                            delivery_address: {
                              ...guestAddress,
                              phone: contact.phone,
                            },
                          }
                        : { address_id: address }),
                    }
                  : {}),
              });
              if (attempt.current && attempt.current.body !== body)
                throw new Error(
                  "An earlier submission is uncertain. Keep the same details and retry to recover your order.",
                );
              attempt.current ??= {
                key: crypto.randomUUID(),
                body,
                lines: latest,
                charge,
              };
              const order = await request<components["OrderResponse"]>(
                "/checkout",
                {
                  method: "POST",
                  headers: { "Idempotency-Key": attempt.current.key },
                  body: attempt.current.body,
                },
              );
              await cache.invalidateQueries({ queryKey: ["private"] });
              router.replace(
                `${guest ? "/guest" : "/account"}/orders/${order.id}`,
              );
            } catch (e) {
              if (e instanceof ApiError && e.status < 500)
                attempt.current = null;
              setError(errorMessage(e));
            } finally {
              submitting.current = false;
              setBusy(false);
            }
          }}
        >
          <div className="checkout-layout" aria-busy={busy}>
            <div className="checkout-fields">
              <fieldset
                className="checkout-card"
                disabled={busy || !!attempt.current}
              >
                <legend>Contact details</legend>
                {guest ? (
                  <>
                    <p>
                      Checkout as a guest.{" "}
                      {config.features.customer_accounts && (
                        <Link href="/login?next=%2Fcheckout">
                          Sign in for saved addresses and account order history
                        </Link>
                      )}
                    </p>
                    <div className="checkout-field-pair">
                      <label>
                        Your name
                        <input
                          autoComplete="name"
                          required
                          maxLength={120}
                          value={contact.name}
                          disabled={!!attempt.current}
                          onChange={(e) =>
                            setContact({ ...contact, name: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Phone number
                        <input
                          type="tel"
                          autoComplete="tel"
                          required
                          minLength={5}
                          maxLength={30}
                          pattern="[+]?[0-9][0-9 ()-]*[0-9]"
                          value={contact.phone}
                          disabled={!!attempt.current}
                          onChange={(e) =>
                            setContact({ ...contact, phone: e.target.value })
                          }
                        />
                      </label>
                    </div>
                    <p className="checkout-note">
                      Your guest receipt is accessible in this browser for up to
                      30 days. Guest carts and orders are separate from your
                      account.
                    </p>
                  </>
                ) : (
                  <>
                    <p>
                      {user?.name} · {user?.email}
                    </p>
                    <Link href="/account">Update your profile</Link>
                  </>
                )}
              </fieldset>
              <fieldset
                className="checkout-card"
                disabled={busy || !!attempt.current}
              >
                <legend>Pickup or delivery</legend>
                <label>
                  Fulfilment
                  <select
                    required
                    value={fulfilment}
                    disabled={!!attempt.current}
                    onChange={(e) => {
                      setFulfilment(e.target.value);
                      setMethod("");
                      setReviewed("");
                    }}
                  >
                    {pickup && <option value="pickup">Store pickup</option>}
                    {delivery && (
                      <option value="delivery">Local delivery</option>
                    )}
                  </select>
                </label>
                {fulfilment === "pickup" && pickup ? (
                  <p>Pickup at {config.identity.address}</p>
                ) : fulfilment === "delivery" && delivery ? (
                  <>
                    <div className="checkout-field-pair">
                      {guest ? (
                        <>
                          <label>
                            Delivery address
                            <input
                              autoComplete="street-address"
                              required
                              maxLength={500}
                              value={guestAddress.line}
                              disabled={!!attempt.current}
                              onChange={(e) =>
                                setGuestAddress({
                                  ...guestAddress,
                                  line: e.target.value,
                                })
                              }
                            />
                          </label>
                          <label>
                            City
                            <input
                              autoComplete="address-level2"
                              required
                              maxLength={120}
                              value={guestAddress.city}
                              disabled={!!attempt.current}
                              onChange={(e) =>
                                setGuestAddress({
                                  ...guestAddress,
                                  city: e.target.value,
                                })
                              }
                            />
                          </label>
                        </>
                      ) : (
                        <div>
                          <label>
                            Saved address
                            <select
                              required
                              value={address}
                              disabled={!!attempt.current}
                              onChange={(e) => setAddress(e.target.value)}
                            >
                              <option value="">Select address</option>
                              {addresses.data?.map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.details.line}, {a.details.city} ·{" "}
                                  {a.details.phone}
                                </option>
                              ))}
                            </select>
                          </label>
                          <CheckoutQueryState query={addresses} />
                          <button
                            className="quiet"
                            type="button"
                            disabled={busy || !!attempt.current}
                            onClick={() => setNewAddress(true)}
                          >
                            Add new address
                          </button>
                        </div>
                      )}
                      <label>
                        Delivery area
                        <select
                          required
                          value={area}
                          disabled={!!attempt.current}
                          onChange={(e) => setArea(e.target.value)}
                        >
                          <option value="">Select delivery area</option>
                          {areas.data?.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name} · {money(config, a.charge_minor)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <CheckoutQueryState query={areas} />
                  </>
                ) : null}
              </fieldset>
              <fieldset
                className="checkout-card"
                disabled={busy || !!attempt.current}
              >
                <legend>Payment</legend>
                <label>
                  Payment method
                  <select
                    required
                    value={method}
                    disabled={!!attempt.current}
                    onChange={(e) => setMethod(e.target.value)}
                  >
                    <option value="">Choose payment method</option>
                    {compatible.map((m) => (
                      <option key={m} value={m}>
                        {m.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                </label>
                {!compatible.length && (
                  <p role="status">
                    No supported payment methods are available for this
                    fulfilment option.
                  </p>
                )}
                {method === "pay_at_pickup" && (
                  <p>Pay when you collect your order at the store.</p>
                )}
                {method === "cash_on_delivery" && (
                  <p>Pay in cash when your order is delivered.</p>
                )}
                {method === "simulated_advance" && (
                  <p>
                    This demonstration simulates advance payment. No card
                    details or real funds are collected. Staff manage
                    simulation.
                  </p>
                )}
                <p>
                  Your order is a request. Staff will confirm availability
                  before preparation.
                </p>
              </fieldset>
            </div>
            <aside
              className="checkout-card checkout-summary"
              aria-label="Order summary"
            >
              <div className="checkout-summary-heading">
                <h2>Order summary</h2>
                <Link href="/cart">Edit cart</Link>
              </div>
              <ul className="checkout-items">
                {lines.map((l) => (
                  <li key={l.id}>
                    <div className="checkout-thumbnail">
                      {l.product_images[0] ? (
                        <img
                          src={image(l.product_images[0])}
                          width="56"
                          height="56"
                          alt=""
                        />
                      ) : (
                        <StoreIcon name="basket" width="26" height="26" />
                      )}
                    </div>
                    <div className="checkout-item-details">
                      <span>
                        {l.product_name} × {l.quantity}
                      </span>
                      {l.variant_name && <small>{l.variant_name}</small>}
                      {!l.available && (
                        <span className="checkout-unavailable">
                          Unavailable. Remove this item in your cart.
                        </span>
                      )}
                    </div>
                    <strong>{money(config, l.line_total_minor)}</strong>
                  </li>
                ))}
              </ul>
              <dl className="checkout-totals">
                <div>
                  <dt>Subtotal</dt>
                  <dd>{money(config, subtotal)}</dd>
                </div>
                <div>
                  <dt>Delivery</dt>
                  <dd>{deliveryPending ? "Pending" : money(config, charge)}</dd>
                </div>
                <div className="checkout-total">
                  <dt>Total</dt>
                  <dd>
                    {deliveryPending
                      ? "Pending delivery"
                      : money(config, subtotal + charge)}
                  </dd>
                </div>
              </dl>
              {deliveryPending && (
                <p className="checkout-note">
                  Select a delivery area to see your final total.
                </p>
              )}
              {restrictions && !attempt.current && (
                <p role="alert" className="checkout-unavailable">
                  {restrictions} <Link href="/cart">Return to cart</Link>
                </p>
              )}
              <p>
                Minimum order:{" "}
                {money(config, config.settings.minimum_order_minor)}
              </p>
              {error && (
                <div role="alert" className="error">
                  {error}
                </div>
              )}
              {attempt.current && !busy && (
                <p role="status">
                  Your earlier submission is uncertain. Details are locked;
                  retry with Place order to recover your order safely.
                </p>
              )}
              <label className="check">
                <input
                  type="checkbox"
                  required
                  disabled={busy || !!attempt.current || deliveryPending}
                  onChange={(e) =>
                    setReviewed(
                      e.target.checked
                        ? signature(lines ?? []) + ":" + charge
                        : "",
                    )
                  }
                  checked={reviewed === signature(lines ?? []) + ":" + charge}
                />
                I have reviewed the current items and totals.
              </label>
              <button
                className="checkout-place-order"
                disabled={busy || blocked}
              >
                {busy ? "Submitting…" : "Place order"}
              </button>
            </aside>
          </div>
        </form>
      ) : null}
      {newAddress && (
        <AddressDialog
          onClose={() => setNewAddress(false)}
          onSaved={(saved) => setAddress(saved.id)}
        />
      )}
    </>
  );
}
function CheckoutQueryState({ query }: Parameters<typeof QueryState>[0]) {
  if (query.isPending) return <p role="status">Loading…</p>;
  if (query.isError)
    return (
      <div className="error" role="alert">
        <p>{errorMessage(query.error)}</p>
        <button type="button" onClick={() => query.refetch()}>
          Retry
        </button>
      </div>
    );
  return null;
}
