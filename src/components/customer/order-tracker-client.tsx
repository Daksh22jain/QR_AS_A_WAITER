"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ChefHat,
  Clock,
  Printer,
  RefreshCw,
  Utensils,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPrice, ORDER_STATUS_META } from "@/lib/utils";
import type { Order, Restaurant } from "@/types/database";

const PROGRESS_STEPS = [
  { key: "placed", label: "Order Placed" },
  { key: "accepted", label: "Accepted" },
  { key: "preparing", label: "Preparing" },
  { key: "ready", label: "Ready" },
  { key: "served", label: "Served" },
] as const;

export function OrderTrackerClient({
  slug,
  orderId,
  token,
}: {
  slug: string;
  orderId: string;
  token: string | null;
}) {
  const [order, setOrder] = useState<Order | null>(null);
  const [restaurant, setRestaurant] = useState<Partial<Restaurant> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOrder = useCallback(async () => {
    try {
      const qs = token ? `?token=${encodeURIComponent(token)}` : "";
      const res = await fetch(`/api/orders/${orderId}${qs}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not load order");
      }
      setOrder(data.order);
      setRestaurant(data.restaurant ?? null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch order");
    } finally {
      setLoading(false);
    }
  }, [orderId, token]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const qs = token ? `?token=${encodeURIComponent(token)}` : "";
        const res = await fetch(`/api/orders/${orderId}${qs}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          throw new Error(data.error || "Could not load order");
        }
        setOrder(data.order);
        setRestaurant(data.restaurant ?? null);
        setError(null);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to fetch order");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    const interval = setInterval(() => {
      void load();
    }, 4000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [orderId, token]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Loading your order status...
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <p className="text-sm text-red-600">{error || "Order not found"}</p>
        <Link href={`/r/${slug}`} className="mt-4 inline-block">
          <Button variant="outline">Back to Menu</Button>
        </Link>
      </div>
    );
  }

  const meta = ORDER_STATUS_META[order.status];
  const currency = restaurant?.currency || "INR";

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-6">
      <div className="mx-auto max-w-xl space-y-5">
        <div className="no-print flex items-center justify-between">
          <Link
            href={`/r/${slug}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Menu
          </Link>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={fetchOrder}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.print()}
            >
              <Printer className="h-3.5 w-3.5" />
              Print Bill
            </Button>
          </div>
        </div>

        {/* Live Status Card */}
        <Card>
          <CardHeader className="border-b border-slate-100">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  {restaurant?.name || "Restaurant"} •{" "}
                  {order.table_number_snapshot || "Counter"}
                </p>
                <CardTitle className="mt-1 text-xl">
                  Order {order.order_number}
                </CardTitle>
              </div>
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}
              >
                {meta.label}
              </span>
            </div>
            <p className="text-sm text-slate-600">{meta.description}</p>
          </CardHeader>

          <CardContent className="pt-5">
            {order.status !== "cancelled" ? (
              <div className="space-y-3">
                {PROGRESS_STEPS.map((step, idx) => {
                  const stepNum = idx + 1;
                  const completed = meta.stepIndex >= stepNum;
                  const active = meta.stepIndex === stepNum;
                  return (
                    <div key={step.key} className="flex items-center gap-3">
                      <div
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                          completed
                            ? "border-emerald-600 bg-emerald-600 text-white"
                            : "border-slate-200 bg-slate-50 text-slate-400"
                        }`}
                      >
                        {completed ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          stepNum
                        )}
                      </div>
                      <div className="flex flex-1 items-center justify-between">
                        <span
                          className={`text-sm ${
                            active
                              ? "font-bold text-slate-900"
                              : completed
                                ? "font-medium text-slate-800"
                                : "text-slate-400"
                          }`}
                        >
                          {step.label}
                        </span>
                        {active ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-orange-600">
                            {step.key === "preparing" ? (
                              <ChefHat className="h-3.5 w-3.5" />
                            ) : step.key === "ready" ? (
                              <Utensils className="h-3.5 w-3.5" />
                            ) : (
                              <Clock className="h-3.5 w-3.5" />
                            )}
                            Live
                          </span>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-red-600">
                This order was cancelled. Please speak with restaurant staff if
                you need assistance.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Itemized Bill / Receipt */}
        <Card>
          <CardHeader className="border-b border-slate-100">
            <div className="flex items-center justify-between">
              <CardTitle>Digital Bill & Summary</CardTitle>
              <Badge
                variant={
                  order.payment_status === "paid" ? "success" : "warning"
                }
              >
                {order.payment_method.toUpperCase()} •{" "}
                {order.payment_status.toUpperCase()}
              </Badge>
            </div>
            {restaurant?.address ? (
              <p className="text-xs text-slate-500">{restaurant.address}</p>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <div className="divide-y divide-slate-100">
              {(order.order_items ?? []).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between py-2.5 text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      {item.item_name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatPrice(item.unit_price_paise, currency)} ×{" "}
                      {item.quantity}
                    </p>
                  </div>
                  <span className="font-semibold text-slate-900">
                    {formatPrice(
                      item.unit_price_paise * item.quantity,
                      currency
                    )}
                  </span>
                </div>
              ))}
            </div>

            {order.special_instructions ? (
              <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">Note:</span>{" "}
                {order.special_instructions}
              </div>
            ) : null}

            <div className="space-y-1.5 border-t border-slate-200 pt-3 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatPrice(order.subtotal_paise, currency)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Tax</span>
                <span>{formatPrice(order.tax_paise, currency)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                <span>Total</span>
                <span>{formatPrice(order.total_paise, currency)}</span>
              </div>
            </div>

            <div className="no-print flex justify-between pt-2 text-xs text-slate-500">
              <span>Placed {new Date(order.created_at).toLocaleString()}</span>
              <Link
                href={`/r/${slug}/orders`}
                className="font-medium text-orange-600 hover:underline"
              >
                View All My Bills →
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
