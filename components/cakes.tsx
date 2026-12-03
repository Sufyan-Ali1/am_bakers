"use client";
import Link from "next/link";
import {
  CakePriceBreakdown,
  emptyCakeSelection,
  useCakeEstimate,
} from "@retail/business-config/cake-builder";
import "@retail/business-config/cake-builder.css";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { CakeOptions } from "./cake-options";
import { StoreIcon } from "./icons";
import { AccountCardsLoading } from "./account-loading";
import { useRouter, useSearchParams } from "next/navigation";
import { ApiError } from "@retail/api-client";
import { useQuery } from "@tanstack/react-query";
import type { components } from "@retail/types";
import {
  AccountShell,
  AccountNav,
  AddressDialog,
  useAddresses,
} from "./account";
import {
  api,
  errorMessage,
  image,
  money,
  QueryState,
  RequireCustomer,
  useStore,
  Empty,
} from "./store";
import { formatMoney } from "@retail/utils";
import { localToUtc } from "../lib/customer";
export function CakeRequest() {
  const { config } = useStore();
  if (!config.features.custom_cake_booking)
    return (
      <Empty
        title="Custom cakes are unavailable"
        text="Explore the shop for our current collection."
      />
    );
  return (
    <RequireCustomer>
      <CakeForm />
    </RequireCustomer>
  );
}
function CakeForm() {
  const { config, user } = useStore(),
    router = useRouter(),
    addresses = useAddresses();
  const areas = useQuery({
    queryKey: ["public", "areas"],
    queryFn: () =>
      api.request<components["DeliveryAreaResponse"][]>("/delivery-areas"),
  });
  const [fulfilment, setFulfilment] = useState(
      config.features.store_pickup && config.settings.pickup_available
        ? "pickup"
        : "delivery",
    ),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [addAddress, setAddAddress] = useState(false),
    [addressId, setAddressId] = useState("");
  const pricing = useQuery({
    queryKey: ["public", "cake-pricing"],
    queryFn: () => api.cakePricing(),
    refetchOnWindowFocus: true,
  });
  const [selection, setSelection] =
    useState<components["CakeSelection"]>(emptyCakeSelection);
  const [areaId, setAreaId] = useState("");
  const estimate = useCakeEstimate(
    api,
    pricing.data,
    selection,
    fulfilment as "pickup" | "delivery",
    areaId,
  );
  const builderEnabled = pricing.data?.pricing.enabled === true;
  const files = useRef<HTMLInputElement>(null);
  const [references, setReferences] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [cakeMessage, setCakeMessage] = useState("");
  const [occasion, setOccasion] = useState("");
  useEffect(() => {
    const urls = references.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [references]);
  const visual = config.content.sections.find(
    (section) => section.kind === "cake" && section.visible,
  )?.visual;
  const cakeImage = image(
    pricing.data?.pricing.hero_image_url ||
      visual?.image_url ||
      visual?.poster_url,
  );
  function addReferences(incoming: File[]) {
    if (references.length + incoming.length > 5) {
      setError("Choose up to five reference images.");
      return;
    }
    if (
      incoming.some(
        (file) =>
          !["image/jpeg", "image/png", "image/webp"].includes(file.type),
      )
    ) {
      setError("Choose JPG, PNG or WebP images.");
      return;
    }
    if (incoming.some((file) => file.size > 4 * 1024 * 1024)) {
      setError("Each image must be no larger than 4 MiB.");
      return;
    }
    setReferences((previous) => [...previous, ...incoming]);
    setError("");
  }
  const canSubmit =
    !busy &&
    config.settings.accepting_orders &&
    !pricing.isPending &&
    !pricing.isError &&
    (!builderEnabled ||
      (!!estimate.data && !estimate.isFetching && !estimate.isError));
  const selectedSize = pricing.data?.pricing.sizes?.find(
    (option) => option.id === selection.size_id,
  )?.name;
  const selectedFlavour = pricing.data?.pricing.flavours?.find(
    (option) => option.id === selection.flavour_id,
  )?.name;

  return (
    <section className="custom-cake-page">
      <div
        className="custom-cake-hero"
        style={
          cakeImage
            ? ({ "--cake-hero-image": `url("${cakeImage}")` } as CSSProperties)
            : undefined
        }
      >
        <div className="custom-cake-shell">
          <nav className="shop-breadcrumb" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
            <span>/</span>
            <strong>Custom Cakes</strong>
          </nav>
          <h1>Design Your Dream Cake</h1>
          <p>
            Create a completely custom cake for your special occasion.
            <br />
            Choose the size, flavour and decorations, then request your final
            quotation.
          </p>
          <div className="actions">
            <a className="button" href="#custom-cake-builder">
              <StoreIcon name="cake" />
              Start Customizing
            </a>
            <a className="button outline" href="#cake-how-it-works">
              See How It Works
            </a>
            <Link className="custom-cake-history" href="/account/cakes">
              Your cake requests
            </Link>
          </div>
        </div>
      </div>
      <div className="custom-cake-shell">
        <div className="custom-cake-heading">
          <h2>
            <StoreIcon name="cake" />
            Build Your Custom Cake
          </h2>
        </div>
        <form
          id="custom-cake-builder"
          className="cake-form custom-cake-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            const f = new FormData(e.currentTarget);
            try {
              if (pricing.isError || !pricing.data)
                throw new Error(
                  "Load cake pricing before submitting your request.",
                );
              if (
                builderEnabled &&
                (!estimate.data || estimate.isFetching || estimate.isError)
              )
                throw new Error(
                  "Review a current estimate before submitting your request.",
                );
              const selected = references;
              if (selected.length > 5)
                throw new Error("Choose up to five reference images.");
              const media = [];
              for (const file of selected) {
                if (file.size > 4 * 1024 * 1024)
                  throw new Error("Each image must be no larger than 4 MiB.");
                const body = new FormData();
                body.set("file", file);
                const asset = await api.request<components["UploadResponse"]>(
                  "/media",
                  { method: "POST", body },
                );
                media.push(asset.id);
              }
              const booking = await api.request<components["BookingResponse"]>(
                "/cake-bookings",
                {
                  method: "POST",
                  body: JSON.stringify({
                    customer_name: f.get("customer_name"),
                    customer_phone: f.get("customer_phone"),
                    ...(builderEnabled
                      ? {
                          expected_total_minor: estimate.data!.total_minor,
                          selection: {
                            ...selection,
                            expected_version: estimate.data!.version,
                          },
                        }
                      : { flavour: f.get("flavour"), weight: f.get("weight") }),
                    design: [
                      occasion ? `Occasion: ${occasion}` : "",
                      String(
                        f.get("design") ||
                          (builderEnabled
                            ? `Custom ${selectedSize} ${selectedFlavour} cake. ${String(f.get("instructions") || "")}`
                            : ""),
                      ),
                    ]
                      .filter(Boolean)
                      .join("\n"),
                    message: f.get("message"),
                    instructions: f.get("instructions"),
                    required_at: localToUtc(
                      String(f.get("required_at")),
                      config.identity.timezone,
                    ),
                    fulfilment,
                    ...(fulfilment === "delivery"
                      ? {
                          address_id: f.get("address_id"),
                          delivery_area_id: f.get("delivery_area_id"),
                        }
                      : {}),
                    reference_media_ids: media,
                  }),
                },
              );
              router.push(`/account/cakes/${booking.id}?submitted=1`);
            } catch (e) {
              setError(errorMessage(e));
              void pricing.refetch();
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="custom-cake-main">
            <fieldset
              className="cake-request-fields custom-cake-design"
              disabled={busy}
            >
              <section
                className="cake-builder-section"
                aria-label="Build your cake"
              >
                <QueryState query={pricing} />
                {builderEnabled && pricing.data && (
                  <CakeOptions
                    catalog={pricing.data}
                    selection={selection}
                    onChange={setSelection}
                    locale={config.identity.locale}
                  />
                )}
                {pricing.data && !builderEnabled && (
                  <p>
                    Instant estimates are not available yet. Tell us your
                    flavour and size below; our team will prepare a quotation
                    after reviewing your design.
                  </p>
                )}
              </section>
              <div className="custom-cake-personalize">
                <h3>
                  <span className="cake-step-number">
                    {3 +
                      (pricing.data?.pricing.groups ?? []).filter(
                        (g) => g.active,
                      ).length}
                  </span>{" "}
                  Personalize Your Cake
                </h3>
                <p>Tell us about your occasion and any special requests.</p>
                <div className="custom-cake-personalize-grid">
                  <label>
                    Occasion
                    <select
                      value={occasion}
                      onChange={(event) => setOccasion(event.target.value)}
                    >
                      <option value="">Choose an occasion (optional)</option>
                      {[
                        "Birthday",
                        "Wedding",
                        "Anniversary",
                        "Graduation",
                        "Other celebration",
                      ].map((name) => (
                        <option key={name}>{name}</option>
                      ))}
                    </select>
                  </label>
                  {!builderEnabled && (
                    <label>
                      Design instructions
                      <textarea
                        name="design"
                        required
                        maxLength={2000}
                        placeholder="Describe the shape, colours and decoration you would like."
                      />
                    </label>
                  )}
                  <label>
                    Message on Cake
                    <input
                      name="message"
                      maxLength={50}
                      value={cakeMessage}
                      onChange={(event) => setCakeMessage(event.target.value)}
                    />
                    <small className="cake-character-count">
                      {cakeMessage.length} / 50
                    </small>
                  </label>
                  <label className="custom-cake-special-instructions">
                    Special instructions (Optional)
                    <textarea
                      name="instructions"
                      maxLength={2000}
                      placeholder="Tell us about colours, decoration or any other details you have in mind."
                    />
                  </label>
                </div>
              </div>
            </fieldset>
            <div className="custom-cake-after">
              <StoreIcon name="support" width="40" height="40" />
              <div>
                <h2>What Happens After I Submit My Request?</h2>
                <p>
                  Our team will review your design and send a final quotation.
                  Once you accept it, we’ll prepare your cake for your selected
                  date.
                </p>
              </div>
              <Link className="button outline" href="/#store-contact">
                Contact our team
              </Link>
            </div>
          </div>
          <div className="custom-cake-sidebar">
            <aside
              className="custom-cake-summary"
              aria-label="Your cake summary"
            >
              <h2>
                <StoreIcon name="cake" />
                Your Cake Summary
              </h2>
              <div className="custom-cake-summary-body">
                {cakeImage && (
                  <figure>
                    <img src={cakeImage} alt="Custom cake inspiration" />
                    <figcaption>
                      Design inspiration · your finished cake may vary
                    </figcaption>
                  </figure>
                )}
                <dl className="custom-cake-selections">
                  <div>
                    <dt>Cake size</dt>
                    <dd>{selectedSize || "Choose a size"}</dd>
                  </div>
                  <div>
                    <dt>Flavour</dt>
                    <dd>{selectedFlavour || "Choose a flavour"}</dd>
                  </div>
                  {(pricing.data?.pricing.groups ?? [])
                    .filter((group) => group.active)
                    .map((group) => (
                      <div key={group.id}>
                        <dt>{group.name}</dt>
                        <dd>
                          {(group.options ?? [])
                            .filter((option) =>
                              selection.extras?.some(
                                (extra) =>
                                  extra.group_id === group.id &&
                                  extra.option_id === option.id,
                              ),
                            )
                            .map((option) => option.name)
                            .join(", ") || "Not selected"}
                        </dd>
                      </div>
                    ))}
                  {occasion && (
                    <div>
                      <dt>Occasion</dt>
                      <dd>{occasion}</dd>
                    </div>
                  )}
                  {cakeMessage && (
                    <div>
                      <dt>Message</dt>
                      <dd>{cakeMessage}</dd>
                    </div>
                  )}
                </dl>
                <div aria-live="polite" aria-busy={estimate.isFetching}>
                  {estimate.isError ? (
                    <div role="alert">
                      <p>{errorMessage(estimate.error)}</p>
                      <button
                        type="button"
                        onClick={() => {
                          void pricing.refetch();
                          void estimate.refetch();
                        }}
                      >
                        Refresh estimate
                      </button>
                    </div>
                  ) : estimate.isFetching ? (
                    <p>Calculating your estimate…</p>
                  ) : estimate.data ? (
                    <CakePriceBreakdown
                      estimate={estimate.data}
                      locale={config.identity.locale}
                      heading="Price Breakdown"
                    />
                  ) : (
                    <p className="custom-cake-notice">
                      Choose your size, flavour and required extras to see an
                      estimate. For delivery, also choose your area.
                    </p>
                  )}
                </div>
                <button className="custom-cake-submit" disabled={!canSubmit}>
                  {busy ? "Submitting…" : "Request Final Quotation"}
                </button>
                <p className="custom-cake-notice">
                  No payment required at this stage.
                </p>
              </div>
            </aside>
            <section className="custom-cake-how" id="cake-how-it-works">
              <h2>How It Works – From Request to Confirmed Order</h2>
              <ol>
                {[
                  [
                    "Request Submitted",
                    "Share your cake design and requirements.",
                  ],
                  [
                    "Our Team Reviews",
                    "We check the design, timing and availability.",
                  ],
                  [
                    "Final Quotation Shared",
                    "Review your final price and any additional details.",
                  ],
                  [
                    "Order Confirmation",
                    "Accept the quotation to confirm your order.",
                  ],
                  [
                    "Cake Ready",
                    "Collect your cake or receive it by your selected method.",
                  ],
                ].map(([title, body], index) => (
                  <li key={title}>
                    <span>{index + 1}</span>
                    <strong>{title}</strong>
                    <p>{body}</p>
                  </li>
                ))}
              </ol>
            </section>
            <fieldset
              className="cake-request-fields custom-cake-upload"
              disabled={busy}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                if (!busy) addReferences([...event.dataTransfer.files]);
              }}
            >
              <h3>
                Upload Inspiration Images <span>(Optional)</span>
              </h3>
              <p>
                Have a design in mind? Share images to help us understand your
                cake.
              </p>
              <label>
                <span className="sr-only">Design reference images</span>
                <input
                  ref={files}
                  type="file"
                  onChange={(event) => {
                    addReferences([...(event.target.files ?? [])]);
                    event.target.value = "";
                  }}
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                />
                <span className="custom-cake-dropzone">
                  <StoreIcon name="upload" width="34" height="34" />
                  <strong>
                    Drag &amp; drop images here
                    <br />
                    or click to browse
                  </strong>
                </span>
                <span className="fine">
                  Up to five private images, 4 MiB each. Only you and authorized
                  staff can access them.
                </span>
              </label>
              <div
                className="custom-cake-previews"
                role="group"
                aria-label="Inspiration image previews"
                tabIndex={previews.length > 3 ? 0 : undefined}
              >
                {previews.map((src, index) => (
                  <div key={src}>
                    <img src={src} alt={`Inspiration ${index + 1}`} />
                    <button
                      type="button"
                      aria-label={`Remove inspiration ${index + 1}`}
                      onClick={() =>
                        setReferences((previous) =>
                          previous.filter((_, i) => i !== index),
                        )
                      }
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </fieldset>
            <fieldset
              className="cake-request-fields custom-cake-fulfilment"
              disabled={busy}
            >
              <h3>Required Date &amp; Fulfilment</h3>
              <p>
                Tell us when you need your cake and how you would like to
                receive it.
              </p>
              <div className="form-grid">
                <label>
                  Customer name
                  <input
                    required
                    name="customer_name"
                    defaultValue={user?.name}
                    maxLength={120}
                  />
                </label>
                <label>
                  Phone
                  <input
                    required
                    name="customer_phone"
                    type="tel"
                    minLength={5}
                    maxLength={30}
                  />
                </label>
                {!builderEnabled && !pricing.isPending && !pricing.isError && (
                  <>
                    <label>
                      Flavour
                      <input required name="flavour" maxLength={120} />
                    </label>
                    <label>
                      Weight
                      <input
                        required
                        name="weight"
                        placeholder="e.g. 2 pounds"
                        maxLength={120}
                      />
                    </label>
                  </>
                )}
                <label>
                  Required date and time
                  <input type="datetime-local" name="required_at" required />
                  <span className="fine">
                    Business timezone: {config.identity.timezone}. At least{" "}
                    {config.settings.booking_lead_hours} hours’ notice.
                  </span>
                </label>
                <label>
                  Fulfilment Method
                  <select
                    name="fulfilment"
                    required
                    value={fulfilment}
                    onChange={(event) => setFulfilment(event.target.value)}
                  >
                    {config.features.store_pickup &&
                      config.settings.pickup_available && (
                        <option value="pickup">Store Pickup</option>
                      )}
                    {config.features.home_delivery &&
                      config.settings.delivery_available && (
                        <option value="delivery">Home Delivery</option>
                      )}
                  </select>
                </label>
                {fulfilment === "delivery" && (
                  <>
                    <label>
                      Saved address
                      <select
                        name="address_id"
                        required
                        value={addressId}
                        onChange={(event) => setAddressId(event.target.value)}
                      >
                        <option value="">Choose an address</option>
                        {addresses.data?.map((a) => (
                          <option value={a.id} key={a.id}>
                            {a.details.line}, {a.details.city}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Delivery area
                      <select
                        name="delivery_area_id"
                        required
                        value={areaId}
                        onChange={(e) => setAreaId(e.target.value)}
                      >
                        <option value="">Choose an area</option>
                        {areas.data?.map((a) => (
                          <option value={a.id} key={a.id}>
                            {a.name} · {money(config, a.charge_minor)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      className="quiet"
                      type="button"
                      onClick={() => setAddAddress(true)}
                    >
                      Add new address
                    </button>
                  </>
                )}
              </div>
            </fieldset>
          </div>

          {error && (
            <div role="alert" className="error custom-cake-error">
              {error}
            </div>
          )}
        </form>
        {addAddress && (
          <AddressDialog
            onClose={() => setAddAddress(false)}
            onSaved={(address) => setAddressId(address.id)}
          />
        )}
      </div>
    </section>
  );
}
export function Cakes() {
  const { user, config } = useStore();
  const params = useSearchParams();
  const pendingQuotes = params.get("status") === "quoted";
  const q = useQuery({
    queryKey: ["private", "cakes", user?.id, pendingQuotes ? "quoted" : "all"],
    queryFn: () =>
      api.request<components["BookingResponse"][]>(
        pendingQuotes ? "/cake-bookings?status=quoted" : "/cake-bookings",
      ),
    enabled: !!user && config.features.custom_cake_booking,
    refetchInterval: config.features.live_order_tracking ? 15000 : false,
  });
  if (!config.features.custom_cake_booking)
    return (
      <Empty
        title="Custom cakes are unavailable"
        text="Please explore our catalogue."
      />
    );
  return (
    <AccountShell section="cakes">
      <section className="account-panel account-list-panel">
        <div className="account-panel-heading">
          <h2>{pendingQuotes ? "Pending quotations" : "Cake requests"}</h2>
          <Link className="button" href="/cakes">
            Request a custom cake
          </Link>
        </div>
        <div className="orders-tools">
          {pendingQuotes && (
            <Link href="/account/cakes">View all cake bookings</Link>
          )}
          <span role="status">
            {q.data
              ? `${q.data.length} ${pendingQuotes ? "pending quotations" : "requests"}`
              : ""}
          </span>
          <button
            className="quiet"
            disabled={q.isFetching}
            onClick={() => void q.refetch()}
          >
            {q.isFetching ? "Updating…" : "Refresh requests"}
          </button>
        </div>
        <div
          className="account-list-scroll"
          role="region"
          aria-label={pendingQuotes ? "Pending quotations" : "Cake requests"}
          tabIndex={0}
        >
          <QueryState query={q} loading={<AccountCardsLoading />} />
          {!q.isError && q.data?.length === 0 && (
            <Empty
              title={
                pendingQuotes ? "No pending quotations" : "No cake requests yet"
              }
              text={
                pendingQuotes
                  ? "Quotations awaiting your acceptance will appear here."
                  : "Create a custom cake request for your next celebration."
              }
            />
          )}
          <div className="account-history-cards">
            {q.data?.map((b) => (
              <Link
                className="account-history-order"
                key={b.id}
                href={`/account/cakes/${b.id}`}
              >
                <span className="account-order-icon">
                  <StoreIcon name="cake" />
                </span>
                <div className="account-history-description">
                  <h3>
                    {b.details.flavour} · {b.details.weight}
                  </h3>
                  <p>
                    Required:{" "}
                    {new Date(b.required_at).toLocaleString(
                      config.identity.locale,
                      { timeZone: config.identity.timezone },
                    )}
                  </p>
                </div>
                <span className={`account-order-status status-${b.status}`}>
                  {b.status.replaceAll("_", " ")}
                </span>
                <div className="order-list-action">
                  <strong>
                    {b.details.quotation
                      ? `Final total: ${formatMoney(b.details.quotation.total_minor, b.details.quotation.currency, config.identity.locale, b.details.quotation.exponent)}`
                      : b.quote_minor !== null
                        ? money(config, b.quote_minor)
                        : b.details.estimate
                          ? `Estimate: ${formatMoney(b.details.estimate.total_minor, b.details.estimate.currency, config.identity.locale, b.details.estimate.exponent)}`
                          : "Quotation pending"}
                  </strong>
                  <span>View request →</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </AccountShell>
  );
}
export function CakeDetail({
  id,
  submitted = false,
}: {
  id: string;
  submitted?: boolean;
}) {
  const { user, config, checking } = useStore(),
    router = useRouter();
  const q = useQuery({
    queryKey: ["private", "cake", id],
    queryFn: () =>
      api.request<components["BookingResponse"]>(`/cake-bookings/${id}`),
    enabled:
      !checking &&
      user?.role === "customer" &&
      config.features.custom_cake_booking,
    refetchInterval: config.features.live_order_tracking ? 15000 : false,
  });
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const acceptPending = useRef(false);
  const b = q.data;
  const quote = b?.details.quotation;
  const hasQuote = b?.quote_minor != null;
  const price = (amount: number) =>
    formatMoney(
      amount,
      quote?.currency ?? config.identity.currency,
      config.identity.locale,
      quote?.exponent ?? config.identity.currency_minor_unit_exponent,
    );
  if (!config.features.custom_cake_booking)
    return (
      <Empty
        title="Custom cakes are unavailable"
        text="Please explore our catalogue."
      />
    );
  if (
    !checking &&
    user?.role === "customer" &&
    submitted &&
    b?.status === "submitted" &&
    !b.order_id &&
    !hasQuote
  ) {
    const visual = config.content.sections.find(
      (section) => section.kind === "cake" && section.visible,
    )?.visual;
    const successImage = image(
      config.cake_pricing?.hero_image_url ||
        visual?.image_url ||
        visual?.poster_url,
    );
    return (
      <RequireCustomer>
        <section className="cake-request-success">
          <div className="cake-request-success-card">
            <span className="cake-request-success-icon" aria-hidden="true">
              ✓
            </span>
            <h1>Your cake request has been sent!</h1>
            <p>
              Thank you! Our team will review your design and contact you with a
              final quotation. No payment is needed yet. You can find this
              request anytime under Cake requests in your account.
            </p>
            {successImage && (
              <img
                className="cake-request-success-image"
                src={successImage}
                alt="Celebration cake inspiration"
              />
            )}
            <div className="cake-request-success-actions">
              <Link className="button" href="/account/cakes">
                Your cake requests
              </Link>
              <Link className="text-link" href="/shop">
                Continue shopping
              </Link>
            </div>
          </div>
        </section>
      </RequireCustomer>
    );
  }
  const detailLoading = (
    <div className="order-detail-page cake-detail-page">
      <div className="order-detail-banner">
        <div className="order-detail-shell">
          <h1>Cake request details</h1>
        </div>
      </div>
      <div className="order-detail-shell order-detail-content">
        <AccountCardsLoading />
      </div>
    </div>
  );
  return (
    <RequireCustomer loading={detailLoading}>
      <div className="order-detail-page cake-detail-page">
        <div className="order-detail-banner">
          <div className="order-detail-shell">
            <nav className="order-detail-breadcrumb" aria-label="Breadcrumb">
              <Link href="/">Home</Link>
              <span aria-hidden="true">→</span>
              <Link href="/account/cakes">Cake requests</Link>
              <span aria-hidden="true">→</span>
              <span aria-current="page">Cake request details</span>
            </nav>
            <h1>Cake request details</h1>
            {b && (
              <div className="order-detail-meta">
                <span>
                  {b.details.flavour} · {b.details.weight}
                </span>
                <time dateTime={b.created_at}>
                  {new Date(b.created_at).toLocaleString(
                    config.identity.locale,
                    { timeZone: config.identity.timezone },
                  )}
                </time>
                <span className="order-detail-badge">
                  {b.status.replaceAll("_", " ")}
                </span>
              </div>
            )}
          </div>
        </div>
        <div className="order-detail-shell order-detail-content">
          <AccountNav />
          <div
            role="region"
            aria-label="Cake request details"
            aria-busy={checking || q.isPending}
          >
            {q.isPending ? (
              <AccountCardsLoading />
            ) : q.isError ? (
              q.error instanceof ApiError &&
              [403, 404].includes(q.error.status) ? (
                <div role="status">
                  <h3>Request unavailable</h3>
                  <p>
                    This cake request could not be found or is no longer
                    available to your account.
                  </p>
                </div>
              ) : (
                <div role="alert">
                  <h3>Unable to load your request</h3>
                  <p>{errorMessage(q.error)}</p>
                  <button className="quiet" onClick={() => void q.refetch()}>
                    Retry
                  </button>
                </div>
              )
            ) : !b ? (
              <p role="status">Request unavailable</p>
            ) : (
              <div className="order-detail-layout">
                <div className="order-detail-column">
                  <section className="order-detail-card">
                    <h2>Your design</h2>
                    <p>{b.details.design}</p>
                    <dl className="cake-detail-fields">
                      <div>
                        <dt>Message</dt>
                        <dd>{b.details.message || "None"}</dd>
                      </div>
                      <div>
                        <dt>Instructions</dt>
                        <dd>{b.details.instructions || "None"}</dd>
                      </div>
                    </dl>
                  </section>
                  {!!b.details.reference_media_ids?.length && (
                    <section className="order-detail-card">
                      <h2>Reference images</h2>
                      <div className="cake-detail-images">
                        {b.details.reference_media_ids.map((mid, index) => (
                          <img
                            key={mid}
                            src={image(`/api/v1/media/${mid}/private`)}
                            alt={`Your private cake reference ${index + 1}`}
                            width="180"
                            height="150"
                          />
                        ))}
                      </div>
                    </section>
                  )}
                </div>
                <div className="order-detail-column">
                  <section className="order-detail-card cake-detail-quotation">
                    <h2>Final quotation</h2>
                    {hasQuote ? (
                      <dl className="order-detail-totals">
                        <div>
                          <dt>Cake price</dt>
                          <dd>{price(b.quote_minor!)}</dd>
                        </div>
                        {quote && (
                          <div>
                            <dt>Delivery</dt>
                            <dd>{price(quote.delivery_minor)}</dd>
                          </div>
                        )}
                        <div className="order-detail-total">
                          <dt>{quote ? "Final total" : "Cake total"}</dt>
                          <dd>{price(quote?.total_minor ?? b.quote_minor!)}</dd>
                        </div>
                      </dl>
                    ) : (
                      <p role="status">Awaiting review</p>
                    )}
                    {hasQuote && !quote && (
                      <p>
                        Delivery charges, where applicable, are added to the
                        confirmed order.
                      </p>
                    )}
                    {quote?.note && (
                      <div className="cake-detail-note">
                        <h4>Staff notes</h4>
                        <p>{quote.note}</p>
                      </div>
                    )}
                    {b.status === "quoted" && hasQuote && (
                      <>
                        <p>
                          Accept this quotation to create your confirmed order.
                        </p>
                        <button
                          disabled={busy}
                          onClick={async () => {
                            if (acceptPending.current) return;
                            acceptPending.current = true;
                            setBusy(true);
                            setError("");
                            try {
                              const order = await api.request<
                                components["OrderResponse"]
                              >(`/cake-bookings/${id}/accept`, {
                                method: "POST",
                                body: JSON.stringify({
                                  amount_minor: b.quote_minor,
                                  expected_revision: quote?.revision,
                                }),
                              });
                              router.push(`/account/orders/${order.id}`);
                            } catch (e) {
                              setError(errorMessage(e));
                              await q.refetch();
                            } finally {
                              acceptPending.current = false;
                              setBusy(false);
                            }
                          }}
                        >
                          {busy ? "Accepting…" : "Accept quotation"}
                        </button>
                      </>
                    )}
                    {error && (
                      <p role="alert" className="error">
                        {error}
                      </p>
                    )}
                    {b.order_id && (
                      <Link
                        className="button"
                        href={`/account/orders/${b.order_id}`}
                      >
                        View confirmed order
                      </Link>
                    )}
                    {["rejected", "cancelled"].includes(b.status) && (
                      <p>
                        This request is {b.status}. Contact the store for
                        assistance.
                      </p>
                    )}
                    {config.identity.phone && (
                      <a href={`tel:${config.identity.phone}`}>
                        Call us to discuss your cake
                      </a>
                    )}
                  </section>
                  <section className="order-detail-card">
                    <h2>Contact &amp; fulfilment</h2>
                    <dl className="cake-detail-fields">
                      <div>
                        <dt>Name</dt>
                        <dd>{b.details.customer_name}</dd>
                      </div>
                      <div>
                        <dt>Phone</dt>
                        <dd>{b.details.customer_phone}</dd>
                      </div>
                      <div>
                        <dt>Fulfilment</dt>
                        <dd>
                          {b.details.fulfilment === "delivery"
                            ? "Delivery"
                            : "Store pickup"}
                        </dd>
                      </div>
                      <div>
                        <dt>Needed</dt>
                        <dd>
                          <time dateTime={b.required_at}>
                            {new Date(b.required_at).toLocaleString(
                              config.identity.locale,
                              { timeZone: config.identity.timezone },
                            )}
                          </time>{" "}
                          ({config.identity.timezone})
                        </dd>
                      </div>
                    </dl>
                    {b.details.confirmation?.method === "phone" && (
                      <p>
                        Your order was confirmed by our team after your phone
                        agreement.
                      </p>
                    )}
                  </section>
                  {b.details.estimate && (
                    <section className="order-detail-card">
                      <CakePriceBreakdown
                        estimate={b.details.estimate}
                        locale={config.identity.locale}
                        heading="Original estimate"
                      />
                    </section>
                  )}
                </div>
              </div>
            )}
          </div>
          <div className="order-detail-actions">
            <Link href="/account/cakes">Back to cake requests</Link>
          </div>
        </div>
      </div>
    </RequireCustomer>
  );
}
