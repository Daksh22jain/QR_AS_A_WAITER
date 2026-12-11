import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { restaurantOnboardingSchema } from "@/lib/validations";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) {
    return NextResponse.json(
      { error: "Supabase is not configured" },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !user.email) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = restaurantOnboardingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid restaurant details" },
      { status: 400 }
    );
  }

  const input = parsed.data;

  const { data: existingStaff } = await admin
    .from("restaurant_staff")
    .select("id")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (existingStaff) {
    return NextResponse.json(
      { error: "Your account is already linked to a restaurant." },
      { status: 409 }
    );
  }

  const { data: existingSlug } = await admin
    .from("restaurants")
    .select("id")
    .eq("slug", input.slug)
    .maybeSingle();

  if (existingSlug) {
    return NextResponse.json(
      { error: "That URL slug is already taken. Please choose another." },
      { status: 409 }
    );
  }

  const { data: restaurant, error: restErr } = await admin
    .from("restaurants")
    .insert({
      name: input.name,
      slug: input.slug,
      description: input.description ?? null,
      address: input.address ?? null,
      phone: input.phone ?? null,
      tax_rate: input.tax_rate,
      status: "active",
      owner_id: user.id,
    })
    .select("*")
    .single();

  if (restErr || !restaurant) {
    return NextResponse.json(
      { error: restErr?.message || "Failed to create restaurant" },
      { status: 500 }
    );
  }

  const { error: staffErr } = await admin.from("restaurant_staff").insert({
    restaurant_id: restaurant.id,
    user_id: user.id,
    email: user.email.toLowerCase(),
    full_name: user.user_metadata?.full_name || user.email.split("@")[0],
    role: "owner",
    is_active: true,
  });

  if (staffErr) {
    await admin.from("restaurants").delete().eq("id", restaurant.id);
    return NextResponse.json({ error: staffErr.message }, { status: 500 });
  }

  // Create starter table & category so owner can generate QR immediately
  await admin.from("restaurant_tables").insert({
    restaurant_id: restaurant.id,
    table_number: "Table 1",
    table_code: "T1",
    capacity: 4,
    is_active: true,
  });

  await admin.from("categories").insert({
    restaurant_id: restaurant.id,
    name: "Signature Dishes",
    description: "Chef recommendations",
    sort_order: 1,
    is_active: true,
  });

  return NextResponse.json({ restaurant }, { status: 201 });
}
