import Link from "next/link";
import type { BusinessConfig } from "@retail/types";
import { StoreIcon } from "./icons";

const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
function clock(value: string) {
  const [hour, minute] = value.split(":");
  const h = Number(hour);
  return `${h % 12 || 12}:${minute} ${h >= 12 ? "PM" : "AM"}`;
}
export function openingHoursSummary(
  hours: BusinessConfig["settings"]["opening_hours"],
) {
  const groups = new Map<string, number[]>();
  days.forEach((day, i) => {
    if (day in hours) {
      const key = hours[day]!.join("|");
      groups.set(key, [...(groups.get(key) ?? []), i]);
    }
  });
  return [...groups].map(([range, indices]) => {
    const labels: string[] = [];
    for (let i = 0; i < indices.length; i++) {
      const start = indices[i]!;
      let end = start;
      while (i + 1 < indices.length && indices[i + 1] === end + 1)
        end = indices[++i]!;
      labels.push(
        start === end
          ? dayNames[start]!
          : `${dayNames[start]}–${dayNames[end]}`,
      );
    }
    const label = indices.length === 7 ? "Daily" : labels.join(", ");
    const time = range ? range.split("|").map(clock).join(" – ") : "Closed";
    return `${label} ${time}`;
  });
}

export function ServiceHighlights({ config }: { config: BusinessConfig }) {
  const hours = openingHoursSummary(config.settings.opening_hours);
  const supportHref = config.identity.phone
    ? `tel:${config.identity.phone}`
    : config.identity.whatsapp_url || "/#store-contact";
  return (
    <section
      className="home-service-section"
      aria-labelledby="service-highlights-title"
    >
      <div className="centered-heading">
        <h2 id="service-highlights-title">Delivery, Pickup &amp; Support</h2>
        <p>Convenient shopping with reliable service.</p>
      </div>
      <div className="home-services">
        <Link href="/#store-contact" className="service-card">
          <StoreIcon className="service-symbol" name="clock" />
          <h3>Operating Hours</h3>
          <div className="service-card-description">
            {hours.length ? (
              <>
                {hours.slice(0, 2).map((line) => (
                  <span key={line}>{line}</span>
                ))}
                {hours.length > 2 && (
                  <span className="service-card-detail">
                    View full opening hours
                  </span>
                )}
              </>
            ) : (
              <span>Contact us for current opening hours.</span>
            )}
          </div>
        </Link>
        {config.features.home_delivery && (
          <Link
            href={
              config.settings.delivery_available ? "/shop" : "/#store-contact"
            }
            className="service-card"
          >
            <StoreIcon className="service-symbol" name="truck" />
            <h3>Home Delivery</h3>
            <p>
              {config.settings.delivery_available
                ? "Get your order delivered in selected areas."
                : "Delivery is temporarily unavailable."}
            </p>
          </Link>
        )}
        {config.features.store_pickup && (
          <Link
            href={
              config.settings.pickup_available ? "/shop" : "/#store-contact"
            }
            className="service-card"
          >
            <StoreIcon className="service-symbol" name="store" />
            <h3>Store Pickup</h3>
            <p>
              {config.settings.pickup_available
                ? "Order online and collect from our store."
                : "Pickup is temporarily unavailable."}
            </p>
          </Link>
        )}
        <Link href={supportHref} className="service-card">
          <StoreIcon className="service-symbol" name="support" />
          <h3>Customer Support</h3>
          <p>Need help? We’re here for you.</p>
          {config.identity.phone ? (
            <strong className="service-contact">{config.identity.phone}</strong>
          ) : (
            <span className="service-card-detail">
              {config.identity.whatsapp_url
                ? "Chat on WhatsApp"
                : "Contact our team"}
            </span>
          )}
        </Link>
      </div>
    </section>
  );
}
