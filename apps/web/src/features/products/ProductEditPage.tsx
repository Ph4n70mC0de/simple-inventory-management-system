import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { AppShell } from "../../components/layout/AppShell";
import {
  AlertBanner,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  LoadingSkeleton,
} from "../../components/ui";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "../auth/auth-context";
import { ProductForm } from "./ProductForm";
import { getProduct, updateProduct } from "./products-api";
import type { ProductCreatePayload, ProductRecord } from "./types";

export function ProductEditPage() {
  const { productId } = useParams<{ productId: string }>();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const [product, setProduct] = useState<ProductRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!productId) {
      setLoadError("Product identifier is missing.");
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setLoadError(null);
    try {
      const record = await getProduct(productId);
      setProduct(record);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setLoadError(error.message);
      } else {
        setLoadError("Failed to load product.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!user) {
    return null;
  }

  async function handleSignOut() {
    await signOut();
    navigate("/login", { replace: true });
  }

  async function handleSubmit(payload: ProductCreatePayload) {
    if (!productId) {
      return;
    }
    setServerError(null);
    setIsSubmitting(true);
    try {
      await updateProduct(productId, payload);
      navigate(`/products/${productId}`, { replace: true });
    } catch (error) {
      if (error instanceof ApiClientError) {
        setServerError(error.message);
      } else {
        setServerError("Unable to update product right now.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AppShell
      user={{ fullName: user.full_name, email: user.email, role: user.role }}
      pageTitle="Edit Product"
      pageDescription="Update product master information and minimum stock threshold."
      onSignOut={() => void handleSignOut()}
    >
      {isLoading ? (
        <LoadingSkeleton rows={5} label="Loading product" />
      ) : loadError ? (
        <AlertBanner variant="error" message={loadError} onRetry={() => void load()} />
      ) : product && !product.is_active ? (
        <AlertBanner
          variant="warning"
          title="Archived Product"
          message="Archived products cannot be edited. Historical transaction records remain preserved."
        />
      ) : product ? (
        <Card className="max-w-3xl">
          <CardHeader>
            <CardTitle>{product.name}</CardTitle>
            <CardDescription>SKU: {product.sku}</CardDescription>
          </CardHeader>
          <CardContent>
            <ProductForm
              mode="edit"
              initialProduct={product}
              submitLabel="Save Changes"
              serverError={serverError}
              isSubmitting={isSubmitting}
              onSubmit={handleSubmit}
              onCancel={() => navigate(`/products/${product.id}`)}
            />
          </CardContent>
        </Card>
      ) : null}
    </AppShell>
  );
}
