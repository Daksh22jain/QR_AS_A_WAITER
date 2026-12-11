import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  try {
    const event = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            amount?: number;
            notes?: { order_id?: string };
          };
        };
      };
    };

    if (event.event === "payment.captured" || event.event === "order.paid") {
      const entity = event.payload?.payment?.entity;
      const razorpayOrderId = entity?.order_id;
      const razorpayPaymentId = entity?.id;

      if (razorpayOrderId) {
        const { data: order } = await admin
          .from("orders")
          .select("*")
          .eq("razorpay_order_id", razorpayOrderId)
          .maybeSingle();

        if (order) {
          const nextStatus =
            order.status === "pending_payment" ? "placed" : order.status;

          await admin
            .from("orders")
            .update({
              payment_status: "paid",
              status: nextStatus,
              razorpay_payment_id: razorpayPaymentId ?? order.razorpay_payment_id,
            })
            .eq("id", order.id);

          if (razorpayPaymentId) {
            await admin.from("payments").upsert(
              {
                restaurant_id: order.restaurant_id,
                order_id: order.id,
                provider: "razorpay",
                razorpay_order_id: razorpayOrderId,
                razorpay_payment_id: razorpayPaymentId,
                amount_paise: entity?.amount ?? order.total_paise,
                status: "paid",
                raw_payload: event,
              },
              { onConflict: "razorpay_payment_id" }
            );
          }
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Webhook error";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
