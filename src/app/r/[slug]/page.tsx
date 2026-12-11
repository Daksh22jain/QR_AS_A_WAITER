import { Suspense } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import {
  DEMO_CATEGORIES,
  DEMO_MENU_ITEMS,
  DEMO_RESTAURANTS,
  DEMO_TABLES,
} from "@/lib/demo-data";
import { CustomerMenuClient } from "@/components/customer/customer-menu-client";
import type {
  Category,
  MenuItem,
  Restaurant,
  RestaurantTable,
} from "@/types/database";

async function RestaurantMenuLoader({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ table?: string }>;
}) {
  const { slug } = await params;
  const { table } = await searchParams;

  if (!hasSupabaseEnv()) {
    const restaurant = DEMO_RESTAURANTS.find(
      (r) => r.slug === slug && r.status === "active"
    );
    if (!restaurant) notFound();

    const categories = DEMO_CATEGORIES.filter(
      (c) => c.restaurant_id === restaurant.id && c.is_active
    );
    const items = DEMO_MENU_ITEMS.filter(
      (m) => m.restaurant_id === restaurant.id
    );
    const tables = DEMO_TABLES.filter(
      (t) => t.restaurant_id === restaurant.id && t.is_active
    );

    return (
      <CustomerMenuClient
        restaurant={restaurant}
        categories={categories}
        items={items}
        tables={tables}
        initialTableCode={table ?? null}
        isDemoMode={true}
      />
    );
  }

  const supabase = await createClient();
  if (!supabase) notFound();

  const { data: restaurant, error: restError } = await supabase
    .from("restaurants")
    .select("*")
    .eq("slug", slug)
    .eq("status", "active")
    .maybeSingle();

  // If the Supabase project is connected in .env.local but the SQL migration
  // hasn't been executed yet, fall back to Demo Preview data with the Demo banner.
  if (restError && restError.message.toLowerCase().includes("restaurants")) {
    const demoRestaurant = DEMO_RESTAURANTS.find(
      (r) => r.slug === slug && r.status === "active"
    );
    if (demoRestaurant) {
      return (
        <CustomerMenuClient
          restaurant={demoRestaurant}
          categories={DEMO_CATEGORIES.filter(
            (c) => c.restaurant_id === demoRestaurant.id && c.is_active
          )}
          items={DEMO_MENU_ITEMS.filter(
            (m) => m.restaurant_id === demoRestaurant.id
          )}
          tables={DEMO_TABLES.filter(
            (t) => t.restaurant_id === demoRestaurant.id && t.is_active
          )}
          initialTableCode={table ?? null}
          isDemoMode={true}
        />
      );
    }
  }

  if (!restaurant) {
    notFound();
  }

  const [{ data: categories }, { data: items }, { data: tables }] =
    await Promise.all([
      supabase
        .from("categories")
        .select("*")
        .eq("restaurant_id", restaurant.id)
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("menu_items")
        .select("*")
        .eq("restaurant_id", restaurant.id)
        .order("sort_order", { ascending: true }),
      supabase
        .from("restaurant_tables")
        .select("*")
        .eq("restaurant_id", restaurant.id)
        .eq("is_active", true)
        .order("table_number", { ascending: true }),
    ]);

  return (
    <CustomerMenuClient
      restaurant={restaurant as Restaurant}
      categories={(categories ?? []) as Category[]}
      items={(items ?? []) as MenuItem[]}
      tables={(tables ?? []) as RestaurantTable[]}
      initialTableCode={table ?? null}
      isDemoMode={false}
    />
  );
}

export default function RestaurantMenuPage(props: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ table?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
          Loading digital menu...
        </div>
      }
    >
      <RestaurantMenuLoader
        params={props.params}
        searchParams={props.searchParams}
      />
    </Suspense>
  );
}
