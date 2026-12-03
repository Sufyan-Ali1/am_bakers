"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useRouter } from "next/navigation";

export function ShopSort({ total, query }: { total: number; query: string }) {
  const router = useRouter();
  const params = new URLSearchParams(query);
  return (
    <div className="shop-results-toolbar">
      <strong role="status">{total} products</strong>
      <label>
        Sort by
        <select
          name="sort"
          value={params.get("sort") || "name_asc"}
          onChange={(event) => {
            const next = new URLSearchParams(query);
            next.set("sort", event.target.value);
            next.delete("page");
            router.push(`/shop?${next}`, { scroll: false });
          }}
        >
          <option value="name_asc">Name: A–Z</option>
          <option value="name_desc">Name: Z–A</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
        </select>
      </label>
    </div>
  );
}

export function ShopSidebar({ children }: { children: ReactNode }) {
  const sidebar = useRef<HTMLElement>(null);
  useEffect(() => {
    const header = sidebar.current
      ?.closest(".store")
      ?.querySelector(".site-header");
    if (!header) return;
    const update = () =>
      sidebar.current?.style.setProperty(
        "--shop-header-height",
        `${header.getBoundingClientRect().height}px`,
      );
    update();
    const observer = new ResizeObserver(update);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  return (
    <aside ref={sidebar} className="shop-sidebar" aria-label="Product filters">
      {children}
    </aside>
  );
}
