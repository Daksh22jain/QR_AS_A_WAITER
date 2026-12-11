"use client";

import { useEffect, useMemo, useState } from "react";
import { Banknote, Check, ChefHat, Clock, RefreshCw, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPrice, ORDER_STATUS_META } from "@/lib/utils";
import type { Order, OrderStatus } from "@/types/database";

export function KitchenBoardClient({
  restaurantId,
  currency,
  initialOrders,
}: {
  restaurantId: string;
  currency: string;
  initialOrders: Order[];
}) {
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [filter, setFilter] = useState<"active" | "completed">("active");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  async function refreshOrders() {
    const supabase = createClient();
    if (!supabase) return;
    const { data } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .eq("restaurant_id", restaurantId)
      .neq("status", "pending_payment")
      .order("created_at", { ascending: false })
      .limit(60);
    if (data) setOrders(data as Order[]);
  }

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    const channel = supabase
      .channel(`kitchen-orders-${restaurantId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => {
          refreshOrders();
        }
      )
      .subscribe((status) => {
        setRealtimeConnected(status === "SUBSCRIBED");
      });

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurantId]);

  async function updateOrder(
    orderId: string,
    payload: { status?: OrderStatus; payment_status?: "paid" }
  ) {
    setUpdatingId(orderId);
    try {
      const res = await fetch(`/api/staff/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.order) {
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? data.order : o))
        );
      }
    } finally {
      setUpdatingId(null);
    }
  }

  const visibleOrders = useMemo(() => {
    return orders.filter((o) => {
      if (o.status === "pending_payment") return false;
      if (filter === "active") {
        return ["placed", "accepted", "preparing", "ready"].includes(o.status);
      }
      return ["served", "cancelled"].includes(o.status);
    });
  }, [orders, filter]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant={filter === "active" ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter("active")}
          >
            Active Kitchen Queue (
            {
              orders.filter((o) =>
                ["placed", "accepted", "preparing", "ready"].includes(o.status)
              ).length
            }
            )
          </Button>
          <Button
            type="button"
            variant={filter === "completed" ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter("completed")}
          >
            Served & Cancelled
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant={realtimeConnected ? "success" : "warning"}>
            {realtimeConnected ? "Realtime Live" : "Connecting Realtime..."}
          </Badge>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={refreshOrders}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sync
          </Button>
        </div>
      </div>

      {visibleOrders.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <ChefHat className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-600">
              No {filter === "active" ? "active" : "completed"} orders right now.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleOrders.map((order) => {
            const meta = ORDER_STATUS_META[order.status];
            const busy = updatingId === order.id;

            return (
              <Card key={order.id} className="flex flex-col justify-between">
                <CardHeader className="border-b border-slate-100 pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-orange-600">
                        {order.table_number_snapshot || "Counter"}
                      </p>
                      <CardTitle className="mt-0.5 text-lg">
                        {order.order_number}
                      </CardTitle>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(order.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    {order.customer_name ? (
                      <span>• {order.customer_name}</span>
                    ) : null}
                    <Badge
                      variant={
                        order.payment_status === "paid" ? "success" : "warning"
                      }
                    >
                      {order.payment_method.toUpperCase()} •{" "}
                      {order.payment_status.toUpperCase()}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-4">
                  <div className="space-y-2">
                    {(order.order_items ?? []).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between text-sm"
                      >
                        <span className="font-medium text-slate-800">
                          <span className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded bg-slate-100 text-xs font-bold text-slate-900">
                            {item.quantity}
                          </span>
                          {item.item_name}
                        </span>
                      </div>
                    ))}

                    {order.special_instructions ? (
                      <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
                        Note: {order.special_instructions}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Bill Total</span>
                      <span className="text-sm font-bold text-slate-900">
                        {formatPrice(order.total_paise, currency)}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {order.status === "placed" ? (
                        <Button
                          type="button"
                          size="sm"
                          className="flex-1"
                          disabled={busy}
                          onClick={() =>
                            updateOrder(order.id, { status: "accepted" })
                          }
                        >
                          <Check className="h-3.5 w-3.5" />
                          Accept Order
                        </Button>
                      ) : null}

                      {order.status === "accepted" ? (
                        <Button
                          type="button"
                          size="sm"
                          className="flex-1"
                          disabled={busy}
                          onClick={() =>
                            updateOrder(order.id, { status: "preparing" })
                          }
                        >
                          <ChefHat className="h-3.5 w-3.5" />
                          Start Preparing
                        </Button>
                      ) : null}

                      {order.status === "preparing" ? (
                        <Button
                          type="button"
                          size="sm"
                          className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                          disabled={busy}
                          onClick={() =>
                            updateOrder(order.id, { status: "ready" })
                          }
                        >
                          Mark Ready
                        </Button>
                      ) : null}

                      {order.status === "ready" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="flex-1"
                          disabled={busy}
                          onClick={() =>
                            updateOrder(order.id, { status: "served" })
                          }
                        >
                          Mark Served
                        </Button>
                      ) : null}

                      {order.payment_method === "cash" &&
                      order.payment_status !== "paid" &&
                      order.status !== "cancelled" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() =>
                            updateOrder(order.id, { payment_status: "paid" })
                          }
                        >
                          <Banknote className="h-3.5 w-3.5" />
                          Cash Paid
                        </Button>
                      ) : null}

                      {["placed", "accepted"].includes(order.status) ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                          disabled={busy}
                          onClick={() =>
                            updateOrder(order.id, { status: "cancelled" })
                          }
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
