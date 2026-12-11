import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStaffContext } from "@/lib/auth/staff";
import { categorySchema } from "@/lib/validations";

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
    .from("categories")
    .select("*")
    .eq("restaurant_id", staffCtx.restaurant.id)
    .order("sort_order", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ categories: data ?? [] });
}

export async function POST(request: NextRequest) {
  const staffCtx = await getCurrentStaffContext();
  const admin = createAdminClient();
  if (!staffCtx || !staffCtx.restaurant || !isAdminRole(staffCtx.role) || !admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = categorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid category" },
      { status: 400 }
    );
  }

  const { data, error } = await admin
    .from("categories")
    .insert({
      restaurant_id: staffCtx.restaurant.id,
      ...parsed.data,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ category: data }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const staffCtx = await getCurrentStaffContext();
  const admin = createAdminClient();
  if (!staffCtx || !staffCtx.restaurant || !isAdminRole(staffCtx.role) || !admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Category id required" }, { status: 400 });
  }

  const { error } = await admin
    .from("categories")
    .delete()
    .eq("id", id)
    .eq("restaurant_id", staffCtx.restaurant.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
