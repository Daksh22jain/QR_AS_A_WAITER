import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getExistingGuestSessionId, verifyOrderToken } from "@/lib/auth/guest";
import { getCurrentStaffContext } from "@/lib/auth/staff";
import { DEMO_RESTAURANTS } from "@/lib/demo-data";
import { getDemoOrderStore } from "@/lib/demo-store";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const token = request.nextUrl.searchParams.get("token");
  const guestSessionId = await getExistingGuestSessionId();

  const admin = createAdminClient();

  if (!admin) {
    const demoOrder = getDemoOrderStore().get(id);
    if (!demoOrder) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    const authorized =
      verifyOrderToken(id, token) ||
      (guestSessionId && demoOrder.guest_session_id === guestSessionId);
    if (!authorized) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }
    const restaurant = DEMO_RESTAURANTS.find(
      (r) => r.id === demoOrder.restaurant_id
    );
    return NextResponse.json({ order: demoOrder, restaurant });
  }

  const { data: order, error } = await admin
    .from("orders")
    .select("*, order_items(*)")
    .eq("id", id)
    .maybeSingle();

  if (error || !order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  let authorized =
    verifyOrderToken(id, token) ||
    (Boolean(guestSessionId) && order.guest_session_id === guestSessionId);

  if (!authorized) {
    const staffCtx = await getCurrentStaffContext();
    if (
      staffCtx &&
      (staffCtx.isSuperAdmin ||
        staffCtx.staff?.restaurant_id === order.restaurant_id)
    ) {
      authorized = true;
    }
  }

  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { data: restaurant } = await admin
    .from("restaurants")
    .select("id, name, slug, address, phone, currency, tax_rate")
    .eq("id", order.restaurant_id)
    .maybeSingle();

  return NextResponse.json({ order, restaurant });
}
