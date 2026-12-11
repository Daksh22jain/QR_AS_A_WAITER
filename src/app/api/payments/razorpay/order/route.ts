import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getExistingGuestSessionId, verifyOrderToken } from "@/lib/auth/guest";
import { getRazorpayInstance } from "@/lib/razorpay";
import { getDemoOrderStore } from "@/lib/demo-store";
import { DEMO_RESTAURANTS } from "@/lib/demo-data";

export async function POST(request: NextRequest) {
  try {
    const { orderId, orderToken } = (await request.json()) as {
      orderId?: string;
      orderToken?: string;
    };

    if (!orderId) {
      return NextResponse.json({ error: "orderId is required" }, { status: 400 });
    }

    const guestSessionId = await getExistingGuestSessionId();
    const admin = createAdminClient();
    const razorpay = getRazorpayInstance();

    if (!admin) {
      const demoOrder = getDemoOrderStore().get(orderId);
      if (!demoOrder) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 });
      }
      const authorized =
        verifyOrderToken(orderId, orderToken) ||
        (guestSessionId && demoOrder.guest_session_id === guestSessionId);
      if (!authorized) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
      }
      const restaurant = DEMO_RESTAURANTS.find(
        (r) => r.id === demoOrder.restaurant_id
      );
      return NextResponse.json({
        simulatedRazorpay: true,
        keyId: "rzp_test_demo",
        razorpayOrderId: `order_demo_${orderId.slice(0, 8)}`,
        amount: demoOrder.total_paise,
        currency: restaurant?.currency ?? "INR",
        restaurantName: restaurant?.name ?? "Demo Restaurant",
      });
    }

    const { data: order, error } = await admin
      .from("orders")
      .select("*")
      .eq("id", orderId)
      .maybeSingle();

    if (error || !order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const authorized =
      verifyOrderToken(orderId, orderToken) ||
      (guestSessionId && order.guest_session_id === guestSessionId);

    if (!authorized) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    if (order.payment_status === "paid") {
      return NextResponse.json(
        { error: "Order is already paid" },
        { status: 400 }
      );
    }

    const { data: restaurant } = await admin
      .from("restaurants")
      .select("name, currency")
      .eq("id", order.restaurant_id)
      .single();

    if (!razorpay) {
      return NextResponse.json(
        {
          error:
            "Razorpay keys are not configured in .env.local. Use Cash payment or configure RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET.",
        },
        { status: 503 }
      );
    }

    const rpOrder = await razorpay.orders.create({
      amount: order.total_paise,
      currency: restaurant?.currency || "INR",
      receipt: order.order_number,
      notes: {
        order_id: order.id,
        restaurant_id: order.restaurant_id,
      },
    });

    await admin
      .from("orders")
      .update({ razorpay_order_id: rpOrder.id })
      .eq("id", order.id);

    return NextResponse.json({
      keyId:
        process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID,
      razorpayOrderId: rpOrder.id,
      amount: rpOrder.amount,
      currency: rpOrder.currency,
      restaurantName: restaurant?.name || "Restaurant",
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to initialize payment";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
