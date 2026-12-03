/** Each parent category contains links to its public subcategories. */
export type ShopNavigationEntry = { id: string; label: string; href: string };
export type ShopNavigationGroup = {
  id: string;
  label: string;
  href: string;
  entries: ShopNavigationEntry[];
};
export type ShopNavigationData = {
  groups: ShopNavigationGroup[];
  featuredImage?: string;
};
