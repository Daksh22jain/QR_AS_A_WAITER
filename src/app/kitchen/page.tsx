import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { getCurrentStaffContext } from "@/lib/auth/staff";
import { PortalNav } from "@/components/portal-nav";
import { KitchenBoardClient } from "@/components/kitchen/kitchen-board-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { Order } from "@/types/database";

async function KitchenLoader() {
  if (!hasSupabaseEnv()) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <Card>
          <CardHeader>
            <CardTitle>Kitchen Display Requires Supabase Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-slate-600">
            <p>
              Configure your Supabase keys in <code>.env.local</code>, apply{" "}
              <code>supabase/migrations/0001_initial_schema.sql</code>, and sign
              in as restaurant staff to use the live Realtime Kitchen Display.
            </p>
            <Link href="/">
              <Button variant="outline">Back to Home</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const staffCtx = await getCurrentStaffContext();
  if (!staffCtx) {
    redirect("/login?next=/kitchen");
  }

  if (!staffCtx.restaurant) {
    redirect("/onboarding");
  }

  const admin = createAdminClient();
  const { data: orders } = admin
    ? await admin
        .from("orders")
        .select("*, order_items(*)")
        .eq("restaurant_id", staffCtx.restaurant.id)
        .neq("status", "pending_payment")
        .order("created_at", { ascending: false })
        .limit(60)
    : { data: [] };

  return (
    <div className="min-h-screen bg-slate-50">
      <PortalNav
        title={`${staffCtx.restaurant.name} — Kitchen Display`}
        subtitle="Live incoming QR orders"
        roleLabel={(staffCtx.role ?? "kitchen").toUpperCase()}
        restaurantSlug={staffCtx.restaurant.slug}
        showAdmin={staffCtx.role === "owner" || staffCtx.role === "admin"}
        showSuperAdmin={staffCtx.isSuperAdmin}
      />
      <KitchenBoardClient
        restaurantId={staffCtx.restaurant.id}
        currency={staffCtx.restaurant.currency}
        initialOrders={(orders ?? []) as Order[]}
      />
    </div>
  );
}

export default function KitchenPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
          Loading Kitchen Display...
        </div>
      }
    >
      <KitchenLoader />
    </Suspense>
  );
}
