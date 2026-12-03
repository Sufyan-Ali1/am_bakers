"use client";

import type { components } from "@retail/types";
import { formatMoney } from "@retail/utils";
import { StoreIcon } from "./icons";
import { image } from "./store";

export function CakeOptionPhoto({
  option,
}: {
  option: components["CakePriceOption"];
}) {
  if (!option.image_url)
    return <StoreIcon name="cake" width="46" height="46" />;
  const [x, y, width, height] = (option.image_crop ?? [0, 0, 100, 100]) as [
    number,
    number,
    number,
    number,
  ];
  return (
    <span
      className="cake-option-photo"
      role="img"
      aria-label={option.name}
      style={{
        backgroundImage: `url("${image(option.image_url)}")`,
        backgroundSize: `${10000 / width}% ${10000 / height}%`,
        backgroundPosition: `${width === 100 ? 0 : (x / (100 - width)) * 100}% ${height === 100 ? 0 : (y / (100 - height)) * 100}%`,
      }}
    />
  );
}

type Selection = components["CakeSelection"];
export function CakeOptions({
  catalog,
  selection,
  onChange,
  locale,
}: {
  catalog: components["CakePricingResponse"];
  selection: Selection;
  onChange: (value: Selection) => void;
  locale: string;
}) {
  const money = (n: number) =>
    formatMoney(n, catalog.currency, locale, catalog.exponent);
  const groups = [
    {
      id: "size",
      kind: "size",
      name: "Choose Cake Size",
      hint: "Select the serving size that suits your needs.",
      options: catalog.pricing.sizes ?? [],
      required: true,
      selection: "single",
    },
    {
      id: "flavour",
      kind: "flavour",
      name: "Choose Flavour",
      hint: "Pick your favourite cake flavour.",
      options: catalog.pricing.flavours ?? [],
      required: true,
      selection: "single",
    },
    ...(catalog.pricing.groups ?? [])
      .filter((g) => g.active)
      .map((g) => ({
        ...g,
        name:
          g.id === "shape"
            ? "Choose Cake Shape"
            : g.id === "toppings"
              ? "Extra Toppings & Decorations"
              : g.name,
        kind: "extra",
        hint: g.required
          ? "Choose an option for your cake."
          : "Add a special touch (optional).",
      })),
  ];
  return (
    <div className="cake-choice-steps">
      {groups.map((group, index) => (
        <fieldset
          className="cake-choice-step"
          key={`${group.kind}-${group.id}`}
        >
          <legend>
            <span className="cake-step-number">{index + 1}</span>
            {group.name}
          </legend>
          <p>{group.hint}</p>
          <div className={`cake-choice-cards cake-choice-${group.id}`}>
            {(group.options ?? [])
              .filter((o) => o.active)
              .map((option) => {
                const checked =
                  group.kind === "size"
                    ? selection.size_id === option.id
                    : group.kind === "flavour"
                      ? selection.flavour_id === option.id
                      : !!selection.extras?.some(
                          (e) =>
                            e.group_id === group.id &&
                            e.option_id === option.id,
                        );
                return (
                  <label className="cake-choice-card" key={option.id}>
                    <input
                      type={
                        group.selection === "multiple" ? "checkbox" : "radio"
                      }
                      name={`cake-${group.kind}-${group.id}`}
                      required={group.required && group.selection === "single"}
                      checked={checked}
                      aria-label={`${option.name}${option.description ? ` · ${option.description}` : ""} · ${option.price_minor ? money(option.price_minor) : "Included"}`}
                      onChange={(event) => {
                        if (group.kind === "size")
                          onChange({ ...selection, size_id: option.id });
                        else if (group.kind === "flavour")
                          onChange({ ...selection, flavour_id: option.id });
                        else {
                          const remaining = (selection.extras ?? []).filter(
                            (e) =>
                              e.group_id !== group.id ||
                              (group.selection === "multiple" &&
                                e.option_id !== option.id),
                          );
                          onChange({
                            ...selection,
                            extras: event.target.checked
                              ? [
                                  ...remaining,
                                  { group_id: group.id, option_id: option.id },
                                ]
                              : remaining,
                          });
                        }
                      }}
                    />
                    {group.kind !== "size" && (
                      <CakeOptionPhoto option={option} />
                    )}
                    <span>{option.name}</span>
                    {option.description && <small>{option.description}</small>}
                    <strong>
                      {option.price_minor
                        ? `${group.kind === "size" ? "" : "+ "}${money(option.price_minor)}`
                        : "Included"}
                    </strong>
                  </label>
                );
              })}
            {!group.required && group.selection === "single" && (
              <label className="cake-choice-card">
                <input
                  type="radio"
                  name={`cake-${group.kind}-${group.id}`}
                  checked={
                    !selection.extras?.some((e) => e.group_id === group.id)
                  }
                  onChange={() =>
                    onChange({
                      ...selection,
                      extras: (selection.extras ?? []).filter(
                        (e) => e.group_id !== group.id,
                      ),
                    })
                  }
                />
                <span>No extra</span>
                <strong>Included</strong>
              </label>
            )}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
