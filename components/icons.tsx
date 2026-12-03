import type { SVGProps } from "react";
const paths = {
  location:
    "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  upload: "M12 16V3m-5 5 5-5 5 5M5 13H3v8h18v-8h-2",
  profile:
    "M20 21v-2a7 7 0 0 0-7-7h-2a7 7 0 0 0-7 7v2M16 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  cake: "M3 13h18v8H3v-8Zm2 0V9h14v4M7 9V5m5 4V5m5 4V5M7 2v1m5-1v1m5-1v1M3 16c2 3 4-3 6 0s4-3 6 0 4-3 6 0",
  bread:
    "M6 5C2 5 1 9 3 11v10h18V11c2-2 1-6-3-6-2-4-10-4-12 0ZM8 9v7m4-9v9m4-7v7",
  cookie:
    "M21 12c-4 1-8-3-7-8C8 1 2 6 2 12a10 10 0 0 0 20 0h-1ZM7 8h.01M7 15h.01M12 12h.01M14 17h.01",
  basket: "m4 10 3 11h10l3-11H4Zm-2 0h20M7 10l5-8 5 8M9 14v3m6-3v3",
  drink: "m5 7 2 14h10l2-14H5Zm9 0 2-5h4M5 11h14",
  snack: "M6 3 3 7l2 14h14l2-14-3-4H6Zm-3 4h18M8 3l1 4m7-4-1 4M9 11v6m6-6v6",
  category: "M3 3h7v7H3V3Zm11 0h7v7h-7V3ZM3 14h7v7H3v-7Zm11 0h7v7h-7v-7Z",
  cart: "M3 3h2l2.4 11.4a2 2 0 0 0 2 1.6H18a2 2 0 0 0 2-1.6L21 7H6M10 21h.01M18 21h.01",
  search: "m21 21-4.3-4.3M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z",
  clock: "M12 8v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  truck:
    "M1 4h13v13H1V4Zm13 5h5l4 5v3h-9M5 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm14 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  store:
    "M3 10v11h18V10M2 10l2-7h16l2 7M2 10c0 3 5 3 5 0 0 3 5 3 5 0 0 3 5 3 5 0 0 3 5 3 5 0M9 21v-7h6v7",
  support:
    "M3 14v-3a9 9 0 0 1 18 0v3M3 11H1v7h4v-7H3Zm18 0h2v7h-4v-7h2Zm0 7c0 3-4 4-8 4",
  arrow: "M4 12h16m-6-6 6 6-6 6",
} as const;
export function StoreIcon({
  name,
  ...props
}: SVGProps<SVGSVGElement> & { name: keyof typeof paths }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d={paths[name]} />
    </svg>
  );
}
