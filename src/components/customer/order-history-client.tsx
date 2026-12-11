"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPrice, ORDER_STATUS_META } from "@/lib/utils";
import type { Order } from "@/types/database";

type OrderWithToken = Order & { orderToken?: string };

export function OrderHistoryClient({ slug }: { slug: string }) {
  const [orders, setOrders] = useState<OrderWithToken[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch(`/api/orders?restaurantSlug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
    })
      .then((res) => res.json())
      .then((data) => {
        if (active) setOrders(data.orders ?? []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-6">
      <div className="mx-auto max-w-xl space-y-4">
        <div className="flex items-center justify-between">
          <Link
            href={`/r/${slug}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Menu
          </Link>
          <h1 className="text-lg font-bold text-slate-900">
            My Orders & Bills
          </h1>
        </div>

        {loading ? (
          <p className="py-12 text-center text-sm text-slate-500">
            Loading your order history...
          </p>
        ) : orders.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Receipt className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-2 text-sm font-medium text-slate-700">
                You haven&apos;t placed any orders in this session yet.
              </p>
              <Link href={`/r/${slug}`} className="mt-4 inline-block">
                <Button>Browse Menu</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => {
              const meta = ORDER_STATUS_META[order.status];
              return (
                <Card key={order.id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-base">
                          {order.order_number}
                        </CardTitle>
                        <p className="text-xs text-slate-500">
                          {order.table_number_snapshot || "Counter"} •{" "}
                          {new Date(order.created_at).toLocaleString()}
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between border-t border-slate-100 pt-3">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold text-slate-900">
                        {formatPrice(order.total_paise)}
                      </span>
                      <Badge
                        variant={
                          order.payment_status === "paid"
                            ? "success"
                            : "warning"
                        }
                      >
                        {order.payment_method.toUpperCase()} •{" "}
                        {order.payment_status.toUpperCase()}
                      </Badge>
                    </div>
                    <Link
                      href={`/r/${slug}/orders/${order.id}${
                        order.orderToken
                          ? `?token=${encodeURIComponent(order.orderToken)}`
                          : ""
                      }`}
                    >
                      <Button size="sm" variant="outline">
                        Track / View Bill
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
