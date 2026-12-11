import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStaffContext } from "@/lib/auth/staff";
import { orderStatusUpdateSchema } from "@/lib/validations";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const staffCtx = await getCurrentStaffContext();
  const admin = createAdminClient();

  if (!staffCtx || !staffCtx.restaurant || !admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = orderStatusUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update payload" },
      { status: 400 }
    );
  }

  const { data: existing } = await admin
    .from("orders")
    .select("id, restaurant_id")
    .eq("id", id)
    .maybeSingle();

  if (!existing || existing.restaurant_id !== staffCtx.restaurant.id) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const updates: Record<string, string> = {};
  if (parsed.data.status) updates.status = parsed.data.status;
  if (parsed.data.payment_status) updates.payment_status = parsed.data.payment_status;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No updates supplied" }, { status: 400 });
  }

  const { data: updated, error } = await admin
    .from("orders")
    .update(updates)
    .eq("id", id)
    .eq("restaurant_id", staffCtx.restaurant.id)
    .select("*, order_items(*)")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ order: updated });
}
