"use client";

import { useState } from "react";
import type { components } from "@retail/types";

export function CategoryFilters({
  categories,
  subcategories,
  categoryId,
  subcategoryId,
}: {
  categories: components["CategoryResponse"][];
  subcategories: components["SubcategoryResponse"][];
  categoryId: string;
  subcategoryId: string;
}) {
  const [category, setCategory] = useState(categoryId);
  const [subcategory, setSubcategory] = useState(subcategoryId);
  const options = subcategories.filter(
    (sub) => !category || sub.category_id === category,
  );
  return (
    <>
      <label>
        Category
        <select
          name="category_id"
          value={category}
          onChange={(event) => {
            setCategory(event.target.value);
            setSubcategory("");
          }}
        >
          <option value="">All categories</option>
          {categories.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Subcategory
        <select
          name="subcategory_id"
          value={subcategory}
          onChange={(event) => {
            const id = event.target.value;
            setSubcategory(id);
            if (id)
              setCategory(
                subcategories.find((sub) => sub.id === id)?.category_id ??
                  category,
              );
          }}
        >
          <option value="">All subcategories</option>
          {options.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
