import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { getCurrentStaffContext } from "@/lib/auth/staff";
import { PortalNav } from "@/components/portal-nav";
import { AdminDashboardClient } from "@/components/admin/admin-dashboard-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type {
  Category,
  MenuItem,
  Order,
  RestaurantStaff,
  RestaurantTable,
} from "@/types/database";

async function AdminLoader() {
  if (!hasSupabaseEnv()) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <Card>
          <CardHeader>
            <CardTitle>Restaurant Admin Requires Supabase Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-slate-600">
            <p>
              Configure <code>.env.local</code> with your Supabase project keys
              and apply the SQL migration to manage menus, dynamic QR codes,
              tables, staff, and sales analytics.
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
    redirect("/login?next=/admin");
  }

  if (!staffCtx.restaurant) {
    redirect("/onboarding");
  }

  if (staffCtx.role === "kitchen") {
    redirect("/kitchen");
  }

  const admin = createAdminClient();
  if (!admin) {
    return null;
  }

  const restaurantId = staffCtx.restaurant.id;

  const [
    { data: categories },
    { data: items },
    { data: tables },
    { data: orders },
    { data: staff },
  ] = await Promise.all([
    admin
      .from("categories")
      .select("*")
      .eq("restaurant_id", restaurantId)
      .order("sort_order", { ascending: true }),
    admin
      .from("menu_items")
      .select("*")
      .eq("restaurant_id", restaurantId)
      .order("created_at", { ascending: false }),
    admin
      .from("restaurant_tables")
      .select("*")
      .eq("restaurant_id", restaurantId)
      .order("created_at", { ascending: true }),
    admin
      .from("orders")
      .select("*, order_items(*)")
      .eq("restaurant_id", restaurantId)
      .order("created_at", { ascending: false })
      .limit(200),
    admin
      .from("restaurant_staff")
      .select("*")
      .eq("restaurant_id", restaurantId)
      .order("created_at", { ascending: true }),
  ]);

  return (
    <div className="min-h-screen bg-slate-50">
      <PortalNav
        title={`${staffCtx.restaurant.name} — Admin`}
        subtitle={`/r/${staffCtx.restaurant.slug}`}
        roleLabel={(staffCtx.role ?? "admin").toUpperCase()}
        restaurantSlug={staffCtx.restaurant.slug}
        showKitchen={true}
        showSuperAdmin={staffCtx.isSuperAdmin}
      />
      <AdminDashboardClient
        initialRestaurant={staffCtx.restaurant}
        initialCategories={(categories ?? []) as Category[]}
        initialItems={(items ?? []) as MenuItem[]}
        initialTables={(tables ?? []) as RestaurantTable[]}
        initialOrders={(orders ?? []) as Order[]}
        initialStaff={(staff ?? []) as RestaurantStaff[]}
      />
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
          Loading Restaurant Admin...
        </div>
      }
    >
      <AdminLoader />
    </Suspense>
  );
}
