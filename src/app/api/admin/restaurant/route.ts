import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStaffContext } from "@/lib/auth/staff";

export async function PATCH(request: NextRequest) {
  const staffCtx = await getCurrentStaffContext();
  const admin = createAdminClient();
  if (
    !staffCtx ||
    !staffCtx.restaurant ||
    (staffCtx.role !== "owner" && staffCtx.role !== "admin") ||
    !admin
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json()) as {
    name?: string;
    description?: string | null;
    address?: string | null;
    phone?: string | null;
    tax_rate?: number;
  };

  const updates: Record<string, unknown> = {};
  if (body.name?.trim()) updates.name = body.name.trim();
  if (body.description !== undefined) updates.description = body.description;
  if (body.address !== undefined) updates.address = body.address;
  if (body.phone !== undefined) updates.phone = body.phone;
  if (typeof body.tax_rate === "number" && body.tax_rate >= 0 && body.tax_rate <= 50) {
    updates.tax_rate = body.tax_rate;
  }

  const { data, error } = await admin
    .from("restaurants")
    .update(updates)
    .eq("id", staffCtx.restaurant.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ restaurant: data });
}
