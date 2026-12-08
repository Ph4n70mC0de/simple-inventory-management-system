import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { AppShell } from "../../components/layout/AppShell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "../auth/auth-context";
import { ProductForm } from "./ProductForm";
import { createProduct } from "./products-api";
import type { ProductCreatePayload } from "./types";

export function ProductCreatePage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!user) {
    return null;
  }

  async function handleSignOut() {
    await signOut();
    navigate("/login", { replace: true });
  }

  async function handleSubmit(payload: ProductCreatePayload) {
    setServerError(null);
    setIsSubmitting(true);
    try {
      const created = await createProduct(payload);
      navigate(`/products/${created.id}`, { replace: true });
    } catch (error) {
      if (error instanceof ApiClientError) {
        setServerError(error.message);
      } else {
        setServerError("Unable to create product right now.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AppShell
      user={{ fullName: user.full_name, email: user.email, role: user.role }}
      pageTitle="Add Product"
      pageDescription="Create a new inventory product record. Initial quantity on hand starts at 0.00."
      onSignOut={() => void handleSignOut()}
    >
      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>Product Details</CardTitle>
          <CardDescription>
            Stock quantities are added after creation via Stock In movements.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProductForm
            mode="create"
            submitLabel="Create Product"
            serverError={serverError}
            isSubmitting={isSubmitting}
            onSubmit={handleSubmit}
            onCancel={() => navigate("/products")}
          />
        </CardContent>
      </Card>
    </AppShell>
  );
}
