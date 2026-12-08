import { type FormEvent, useState } from "react";

import { AlertBanner, Button, FormField } from "../../components/ui";
import type { ProductCreatePayload, ProductRecord } from "./types";

export interface ProductFormProps {
  mode: "create" | "edit";
  initialProduct?: ProductRecord;
  submitLabel: string;
  serverError: string | null;
  isSubmitting: boolean;
  onSubmit: (payload: ProductCreatePayload) => Promise<void>;
  onCancel: () => void;
}

interface FieldErrors {
  sku?: string;
  name?: string;
  unit?: string;
  minimum_stock_level?: string;
}

const DECIMAL_2DP_PATTERN = /^\d+(\.\d{1,2})?$/;

export function ProductForm({
  mode,
  initialProduct,
  submitLabel,
  serverError,
  isSubmitting,
  onSubmit,
  onCancel,
}: ProductFormProps) {
  const [sku, setSku] = useState(initialProduct?.sku ?? "");
  const [name, setName] = useState(initialProduct?.name ?? "");
  const [category, setCategory] = useState(initialProduct?.category ?? "");
  const [unit, setUnit] = useState(initialProduct?.unit ?? "");
  const [minimumStockLevel, setMinimumStockLevel] = useState(
    initialProduct?.minimum_stock_level ?? "0.00",
  );
  const [description, setDescription] = useState(initialProduct?.description ?? "");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const errors: FieldErrors = {};
    const trimmedSku = sku.trim();
    const trimmedName = name.trim();
    const trimmedUnit = unit.trim();
    const trimmedMin = minimumStockLevel.trim();

    if (!trimmedSku) {
      errors.sku = "SKU is required.";
    }
    if (!trimmedName) {
      errors.name = "Product name is required.";
    }
    if (!trimmedUnit) {
      errors.unit = "Unit of measure is required.";
    }
    if (!trimmedMin || !DECIMAL_2DP_PATTERN.test(trimmedMin)) {
      errors.minimum_stock_level =
        "Minimum stock level must be a non-negative number with up to 2 decimal places.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    await onSubmit({
      sku: trimmedSku,
      name: trimmedName,
      category: category.trim() || null,
      unit: trimmedUnit,
      description: description.trim() || null,
      minimum_stock_level: Number(trimmedMin).toFixed(2),
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {serverError ? <AlertBanner variant="error" message={serverError} /> : null}

      {mode === "edit" && initialProduct ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
          <span className="font-medium text-slate-700">Current quantity on hand: </span>
          <span className="font-semibold text-slate-900 tabular-nums">
            {initialProduct.quantity_on_hand} {initialProduct.unit}
          </span>
          <p className="mt-1 text-xs text-slate-600">
            Stock quantity cannot be edited directly here. Use Stock In or Stock Out to record
            inventory movements.
          </p>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="product-sku"
          label="SKU / Product Code"
          required
          helperText="Unique code, trimmed and uppercased automatically."
          error={fieldErrors.sku}
        >
          <input
            id="product-sku"
            name="sku"
            type="text"
            maxLength={64}
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            aria-invalid={fieldErrors.sku ? "true" : undefined}
            aria-describedby={fieldErrors.sku ? "product-sku-error" : "product-sku-helper"}
            className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
          />
        </FormField>

        <FormField id="product-name" label="Product Name" required error={fieldErrors.name}>
          <input
            id="product-name"
            name="name"
            type="text"
            maxLength={180}
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={fieldErrors.name ? "true" : undefined}
            aria-describedby={fieldErrors.name ? "product-name-error" : undefined}
            className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
          />
        </FormField>

        <FormField id="product-category" label="Category" helperText="Optional grouping.">
          <input
            id="product-category"
            name="category"
            type="text"
            maxLength={100}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-describedby="product-category-helper"
            className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
          />
        </FormField>

        <FormField
          id="product-unit"
          label="Unit of Measure"
          required
          helperText="For example: piece, box, ream, bottle."
          error={fieldErrors.unit}
        >
          <input
            id="product-unit"
            name="unit"
            type="text"
            maxLength={40}
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            aria-invalid={fieldErrors.unit ? "true" : undefined}
            aria-describedby={fieldErrors.unit ? "product-unit-error" : "product-unit-helper"}
            className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
          />
        </FormField>

        <FormField
          id="product-min-stock"
          label="Minimum Stock Level"
          required
          helperText="Low-stock alert threshold (0.00 or greater)."
          error={fieldErrors.minimum_stock_level}
        >
          <input
            id="product-min-stock"
            name="minimum_stock_level"
            type="text"
            inputMode="decimal"
            value={minimumStockLevel}
            onChange={(e) => setMinimumStockLevel(e.target.value)}
            aria-invalid={fieldErrors.minimum_stock_level ? "true" : undefined}
            aria-describedby={
              fieldErrors.minimum_stock_level
                ? "product-min-stock-error"
                : "product-min-stock-helper"
            }
            className="block h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 tabular-nums"
          />
        </FormField>
      </div>

      <FormField id="product-description" label="Description" helperText="Optional product notes.">
        <textarea
          id="product-description"
          name="description"
          rows={3}
          maxLength={2000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          aria-describedby="product-description-helper"
          className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        />
      </FormField>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" isLoading={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
