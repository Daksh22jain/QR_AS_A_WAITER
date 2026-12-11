import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyOrderToken } from "@/lib/auth/guest";
import { verifyRazorpayCheckoutSignature } from "@/lib/razorpay";
import { verifyRazorpaySchema } from "@/lib/validations";
import { getDemoOrderStore } from "@/lib/demo-store";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Demo mode simulation support
    const admin = createAdminClient();
    if (!admin && body?.simulated && body?.orderId) {
      const demoOrder = getDemoOrderStore().get(body.orderId);
      if (!demoOrder || !verifyOrderToken(body.orderId, body.orderToken)) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
      }
      demoOrder.payment_status = "paid";
      demoOrder.status = "placed";
      demoOrder.razorpay_order_id = `order_demo_${body.orderId.slice(0, 8)}`;
      demoOrder.razorpay_payment_id = `pay_demo_${Date.now()}`;
      demoOrder.updated_at = new Date().toISOString();
      return NextResponse.json({ ok: true, order: demoOrder });
    }

    const parsed = verifyRazorpaySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payment verification payload" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    if (!verifyOrderToken(input.orderId, input.orderToken)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const isValidSig = verifyRazorpayCheckoutSignature({
      razorpayOrderId: input.razorpay_order_id,
      razorpayPaymentId: input.razorpay_payment_id,
      razorpaySignature: input.razorpay_signature,
    });

    if (!isValidSig) {
      return NextResponse.json(
        { error: "Invalid Razorpay signature" },
        { status: 400 }
      );
    }

    if (!admin) {
      return NextResponse.json(
        { error: "Database not configured" },
        { status: 503 }
      );
    }

    const { data: order, error: fetchErr } = await admin
      .from("orders")
      .select("*")
      .eq("id", input.orderId)
      .maybeSingle();

    if (fetchErr || !order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    if (order.razorpay_order_id && order.razorpay_order_id !== input.razorpay_order_id) {
      return NextResponse.json(
        { error: "Razorpay order mismatch" },
        { status: 400 }
      );
    }

    const nextStatus =
      order.status === "pending_payment" ? "placed" : order.status;

    const { data: updatedOrder, error: updateErr } = await admin
      .from("orders")
      .update({
        payment_status: "paid",
        status: nextStatus,
        razorpay_order_id: input.razorpay_order_id,
        razorpay_payment_id: input.razorpay_payment_id,
      })
      .eq("id", order.id)
      .select("*")
      .single();

    if (updateErr) {
      return NextResponse.json(
        { error: updateErr.message },
        { status: 500 }
      );
    }

    await admin.from("payments").upsert(
      {
        restaurant_id: order.restaurant_id,
        order_id: order.id,
        provider: "razorpay",
        razorpay_order_id: input.razorpay_order_id,
        razorpay_payment_id: input.razorpay_payment_id,
        razorpay_signature: input.razorpay_signature,
        amount_paise: order.total_paise,
        status: "paid",
      },
      { onConflict: "razorpay_payment_id" }
    );

    return NextResponse.json({ ok: true, order: updatedOrder });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Verification failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
