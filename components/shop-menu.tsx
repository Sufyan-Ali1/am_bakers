"use client";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { StoreIcon } from "./icons";
import type { ShopNavigationData } from "../lib/shop-navigation-types";

function categoryIcon(label: string) {
  if (/cake/i.test(label)) return "cake";
  if (/bakery|bread|pastry/i.test(label)) return "bread";
  if (/biscuit|cookie|sweet|confection/i.test(label)) return "cookie";
  if (/grocery|essential|market/i.test(label)) return "basket";
  if (/beverage|drink|juice/i.test(label)) return "drink";
  if (/snack/i.test(label)) return "snack";
  return "category";
}

type Promotion = {
  title: string;
  description: string;
  href: string;
  action: string;
  image?: string;
};
export function ShopMenu({
  data,
  promotions,
  mobile = false,
}: {
  data: ShopNavigationData;
  promotions: Promotion[];
  mobile?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null),
    toggle = useRef<HTMLButtonElement>(null),
    closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const id = useId(),
    path = usePathname();
  function cancelClose() {
    clearTimeout(closeTimer.current);
  }
  function close() {
    cancelClose();
    setOpen(false);
  }
  useEffect(() => {
    setOpen(false);
    clearTimeout(closeTimer.current);
  }, [path]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  useEffect(() => () => clearTimeout(closeTimer.current), []);
  return (
    <div
      ref={root}
      className={`shop-navigation${mobile ? " is-mobile" : ""}`}
      data-open={open}
      onPointerEnter={(event) => {
        if (!mobile && ["mouse", "pen"].includes(event.pointerType)) {
          cancelClose();
          setOpen(true);
        }
      }}
      onPointerLeave={() => {
        if (!mobile && !root.current?.contains(document.activeElement)) {
          cancelClose();
          closeTimer.current = setTimeout(() => setOpen(false), 220);
        }
      }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) close();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          close();
          toggle.current?.focus();
        }
        if (event.key === "ArrowDown" && !open) {
          event.preventDefault();
          setOpen(true);
        }
      }}
    >
      <div className="shop-menu-trigger">
        <Link
          href="/shop"
          aria-current={path === "/shop" ? "page" : undefined}
          onClick={close}
        >
          Shop
        </Link>
        <button
          ref={toggle}
          type="button"
          className="shop-menu-toggle"
          aria-label={open ? "Close shop categories" : "Open shop categories"}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => {
            cancelClose();
            setOpen((value) => !value);
          }}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="m5 8 5 5 5-5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
      <div className="shop-menu-disclosure">
        <div className="shop-menu-reveal">
          <div
            id={id}
            className="shop-mega-menu"
            aria-hidden={!open}
            inert={!open}
            role="region"
            aria-label="Shop categories"
            onPointerEnter={cancelClose}
          >
            <div className="shop-menu-heading">
              <h2>Explore our store</h2>
              <Link href="/shop" onClick={close}>
                View all products <span aria-hidden="true">→</span>
              </Link>
            </div>
            {data.groups.length ? (
              <div className="shop-menu-groups">
                {data.groups.map((group) => (
                  <div className="shop-menu-group" key={group.id}>
                    <h3>
                      <Link href={group.href} onClick={close}>
                        <StoreIcon
                          name={categoryIcon(group.label)}
                          width="21"
                          height="21"
                        />
                        {group.label}
                      </Link>
                    </h3>
                    {!!group.entries.length && (
                      <ul>
                        {group.entries.map((entry) => (
                          <li key={entry.id}>
                            <Link href={entry.href} onClick={close}>
                              {entry.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                    <Link
                      className="shop-menu-view-all"
                      href={group.href}
                      onClick={close}
                    >
                      View all <span className="sr-only">{group.label}</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                ))}
              </div>
            ) : (
              <p className="shop-menu-empty">
                Categories are temporarily unavailable. Browse all products or
                try again shortly.
              </p>
            )}
            {!!promotions.length && (
              <div className="shop-menu-promotions">
                {promotions.map((promotion) => (
                  <Link
                    href={promotion.href}
                    className="shop-menu-promotion"
                    key={promotion.href}
                    onClick={close}
                  >
                    {promotion.image ? (
                      <img
                        src={promotion.image}
                        alt=""
                        width="100"
                        height="100"
                        loading="lazy"
                      />
                    ) : (
                      <StoreIcon name="store" width="38" height="38" />
                    )}
                    <div>
                      <h3>{promotion.title}</h3>
                      <p>{promotion.description}</p>
                      <span>
                        {promotion.action} <span aria-hidden="true">→</span>
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
