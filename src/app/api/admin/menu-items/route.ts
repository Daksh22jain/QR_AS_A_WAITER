import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStaffContext } from "@/lib/auth/staff";
import { menuItemSchema } from "@/lib/validations";

function isAdminRole(role: string | null): boolean {
  return role === "owner" || role === "admin";
}

export async function GET() {
  const staffCtx = await getCurrentStaffContext();
  const admin = createAdminClient();
  if (!staffCtx || !staffCtx.restaurant || !admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await admin
    .from("menu_items")
    .select("*")
    .eq("restaurant_id", staffCtx.restaurant.id)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ items: data ?? [] });
}

export async function POST(request: NextRequest) {
  const staffCtx = await getCurrentStaffContext();
  const admin = createAdminClient();
  if (!staffCtx || !staffCtx.restaurant || !isAdminRole(staffCtx.role) || !admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = menuItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid menu item" },
      { status: 400 }
    );
  }

  const { price_rupees, ...rest } = parsed.data;
  const price_paise = Math.round(price_rupees * 100);

  const { data, error } = await admin
    .from("menu_items")
    .insert({
      restaurant_id: staffCtx.restaurant.id,
      name: rest.name,
      description: rest.description || null,
      category_id: rest.category_id || null,
      price_paise,
      image_url: rest.image_url || null,
      is_veg: rest.is_veg,
      is_available: rest.is_available,
      prep_time_mins: rest.prep_time_mins,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ item: data }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const staffCtx = await getCurrentStaffContext();
  const admin = createAdminClient();
  if (!staffCtx || !staffCtx.restaurant || !isAdminRole(staffCtx.role) || !admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json()) as {
    id?: string;
    is_available?: boolean;
    price_rupees?: number;
    name?: string;
    description?: string | null;
  };

  if (!body.id) {
    return NextResponse.json({ error: "Item id is required" }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (typeof body.is_available === "boolean") updates.is_available = body.is_available;
  if (typeof body.price_rupees === "number") {
    updates.price_paise = Math.round(body.price_rupees * 100);
  }
  if (typeof body.name === "string" && body.name.trim()) updates.name = body.name.trim();
  if (body.description !== undefined) updates.description = body.description;

  const { data, error } = await admin
    .from("menu_items")
    .update(updates)
    .eq("id", body.id)
    .eq("restaurant_id", staffCtx.restaurant.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ item: data });
}

export async function DELETE(request: NextRequest) {
  const staffCtx = await getCurrentStaffContext();
  const admin = createAdminClient();
  if (!staffCtx || !staffCtx.restaurant || !isAdminRole(staffCtx.role) || !admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Item id required" }, { status: 400 });
  }

  const { error } = await admin
    .from("menu_items")
    .delete()
    .eq("id", id)
    .eq("restaurant_id", staffCtx.restaurant.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
