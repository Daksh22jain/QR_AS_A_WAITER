import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { getCurrentStaffContext } from "@/lib/auth/staff";
import { PortalNav } from "@/components/portal-nav";
import { SuperAdminClient } from "@/components/super-admin/super-admin-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { Restaurant } from "@/types/database";

async function SuperAdminLoader() {
  if (!hasSupabaseEnv()) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <Card>
          <CardHeader>
            <CardTitle>Super Admin Requires Supabase Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-slate-600">
            <p>
              Configure <code>.env.local</code>, apply the SQL migration, and
              insert your user ID into <code>public.platform_admins</code> to
              access the platform Super Admin dashboard.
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
    redirect("/login?next=/super-admin");
  }

  if (!staffCtx.isSuperAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <Card>
          <CardHeader>
            <CardTitle>Super Admin Access Required</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-slate-600">
            <p>
              Signed in as <strong>{staffCtx.user.email}</strong>. Your account
              is not listed in <code>platform_admins</code>.
            </p>
            <Link href="/admin">
              <Button variant="outline">Go to Restaurant Admin</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const admin = createAdminClient();
  if (!admin) return null;

  const [{ data: restaurants }, { data: orders }] = await Promise.all([
    admin
      .from("restaurants")
      .select("*")
      .order("created_at", { ascending: false }),
    admin
      .from("orders")
      .select("total_paise, status")
      .neq("status", "cancelled")
      .neq("status", "pending_payment"),
  ]);

  const validOrders = orders ?? [];
  const totalRevenue = validOrders.reduce(
    (sum, o) => sum + (o.total_paise ?? 0),
    0
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <PortalNav
        title="TableTap Platform — Super Admin"
        subtitle="Multi-tenant SaaS control plane"
        roleLabel="SUPER ADMIN"
        showKitchen={Boolean(staffCtx.restaurant)}
        showAdmin={Boolean(staffCtx.restaurant)}
      />
      <SuperAdminClient
        initialRestaurants={(restaurants ?? []) as Restaurant[]}
        totalOrdersCount={validOrders.length}
        totalPlatformRevenuePaise={totalRevenue}
      />
    </div>
  );
}

export default function SuperAdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
          Loading Super Admin...
        </div>
      }
    >
      <SuperAdminLoader />
    </Suspense>
  );
}
