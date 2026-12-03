import type { components } from "@retail/types";
import { read } from "./server";
import type { ShopNavigationData } from "./shop-navigation-types";

/** Public catalogue hierarchy, with a bounded image read for the featured promotion. */
export async function shopNavigation(): Promise<ShopNavigationData> {
  const [categories, subcategories, featured] = await Promise.all([
    read<components["CategoryResponse"][]>("/categories").catch(() => []),
    read<components["SubcategoryResponse"][]>("/subcategories").catch(() => []),
    read<components["ProductPage"]>(
      "/products?featured=true&page_size=5",
    ).catch(() => null),
  ]);
  return {
    groups: categories
      .filter((category) => category.active)
      .map((category) => ({
        id: category.id,
        label: category.name,
        href: `/shop?category_id=${encodeURIComponent(category.id)}`,
        entries: subcategories
          .filter((subcategory) => subcategory.category_id === category.id)
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((subcategory) => ({
            id: subcategory.id,
            label: subcategory.name,
            href: `/shop?category_id=${encodeURIComponent(category.id)}&subcategory_id=${encodeURIComponent(subcategory.id)}`,
          })),
      })),
    featuredImage: featured?.items.find((product) => product.images.length)
      ?.images[0],
  };
}
