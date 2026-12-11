import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStaffContext } from "@/lib/auth/staff";
import { tableSchema } from "@/lib/validations";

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
    .from("restaurant_tables")
    .select("*")
    .eq("restaurant_id", staffCtx.restaurant.id)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ tables: data ?? [] });
}

export async function POST(request: NextRequest) {
  const staffCtx = await getCurrentStaffContext();
  const admin = createAdminClient();
  if (!staffCtx || !staffCtx.restaurant || !isAdminRole(staffCtx.role) || !admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = tableSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid table" },
      { status: 400 }
    );
  }

  const { data, error } = await admin
    .from("restaurant_tables")
    .insert({
      restaurant_id: staffCtx.restaurant.id,
      table_number: parsed.data.table_number,
      table_code: parsed.data.table_code.toUpperCase(),
      capacity: parsed.data.capacity,
      is_active: parsed.data.is_active,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ table: data }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const staffCtx = await getCurrentStaffContext();
  const admin = createAdminClient();
  if (!staffCtx || !staffCtx.restaurant || !isAdminRole(staffCtx.role) || !admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Table id required" }, { status: 400 });
  }

  const { error } = await admin
    .from("restaurant_tables")
    .delete()
    .eq("id", id)
    .eq("restaurant_id", staffCtx.restaurant.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
