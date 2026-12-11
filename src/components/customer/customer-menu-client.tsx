"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Banknote,
  Clock,
  CreditCard,
  Minus,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Textarea } from "@/components/ui/input";
import { formatPrice } from "@/lib/utils";
import type {
  Category,
  MenuItem,
  Restaurant,
  RestaurantTable,
} from "@/types/database";

const checkoutFormSchema = z.object({
  tableCode: z.string().optional(),
  customerName: z.string().trim().max(80).optional(),
  customerPhone: z.string().trim().max(20).optional(),
  specialInstructions: z.string().trim().max(300).optional(),
  paymentMethod: z.enum(["cash", "online"]),
});

type CheckoutFormValues = z.infer<typeof checkoutFormSchema>;

interface CartEntry {
  item: MenuItem;
  quantity: number;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CustomerMenuClient({
  restaurant,
  categories,
  items,
  tables,
  initialTableCode,
  isDemoMode,
}: {
  restaurant: Restaurant;
  categories: Category[];
  items: MenuItem[];
  tables: RestaurantTable[];
  initialTableCode: string | null;
  isDemoMode: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [vegOnly, setVegOnly] = useState(false);
  const [cart, setCart] = useState<Record<string, CartEntry>>({});
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
    defaultValues: {
      tableCode: initialTableCode || tables[0]?.table_code || "",
      customerName: "",
      customerPhone: "",
      specialInstructions: "",
      paymentMethod: "cash",
    },
  });

  const activeTableCode = useWatch({ control: form.control, name: "tableCode" });
  const activePaymentMethod = useWatch({
    control: form.control,
    name: "paymentMethod",
  });

  const matchedTable = useMemo(
    () =>
      tables.find(
        (t) =>
          t.table_code.toLowerCase() === (activeTableCode || "").toLowerCase()
      ),
    [tables, activeTableCode]
  );

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedCategory !== "all" && item.category_id !== selectedCategory) {
        return false;
      }
      if (vegOnly && !item.is_veg) return false;
      if (
        search.trim() &&
        !`${item.name} ${item.description ?? ""}`
          .toLowerCase()
          .includes(search.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [items, selectedCategory, vegOnly, search]);

  const cartList = Object.values(cart);
  const totalCount = cartList.reduce((acc, entry) => acc + entry.quantity, 0);
  const subtotalPaise = cartList.reduce(
    (acc, entry) => acc + entry.item.price_paise * entry.quantity,
    0
  );
  const taxPaise = Math.round(
    (subtotalPaise * Number(restaurant.tax_rate)) / 100
  );
  const grandTotalPaise = subtotalPaise + taxPaise;

  function updateQuantity(item: MenuItem, delta: number) {
    setCart((prev) => {
      const existing = prev[item.id];
      const nextQty = (existing?.quantity ?? 0) + delta;
      if (nextQty <= 0) {
        const clone = { ...prev };
        delete clone[item.id];
        return clone;
      }
      return { ...prev, [item.id]: { item, quantity: nextQty } };
    });
  }

  async function onCheckout(values: CheckoutFormValues) {
    if (cartList.length === 0) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const orderRes = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantSlug: restaurant.slug,
          tableCode: values.tableCode || null,
          customerName: values.customerName || null,
          customerPhone: values.customerPhone || null,
          specialInstructions: values.specialInstructions || null,
          paymentMethod: values.paymentMethod,
          items: cartList.map((c) => ({
            menuItemId: c.item.id,
            quantity: c.quantity,
          })),
        }),
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        throw new Error(orderData.error || "Could not place order");
      }

      const orderId: string = orderData.order.id;
      const orderToken: string = orderData.orderToken;

      if (values.paymentMethod === "cash") {
        setCart({});
        router.push(
          `/r/${restaurant.slug}/orders/${orderId}?token=${encodeURIComponent(orderToken)}`
        );
        return;
      }

      // Online payment via Razorpay
      const rpOrderRes = await fetch("/api/payments/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, orderToken }),
      });
      const rpOrderData = await rpOrderRes.json();

      if (!rpOrderRes.ok) {
        throw new Error(
          rpOrderData.error || "Unable to initiate online payment"
        );
      }

      if (rpOrderData.simulatedRazorpay) {
        const verifyRes = await fetch("/api/payments/razorpay/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            simulated: true,
            orderId,
            orderToken,
          }),
        });
        if (!verifyRes.ok) throw new Error("Simulated payment verification failed");
        setCart({});
        router.push(
          `/r/${restaurant.slug}/orders/${orderId}?token=${encodeURIComponent(orderToken)}`
        );
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error("Razorpay Checkout script failed to load");
      }

      const rzp = new window.Razorpay({
        key: rpOrderData.keyId,
        amount: rpOrderData.amount,
        currency: rpOrderData.currency,
        name: rpOrderData.restaurantName,
        description: `Order ${orderData.order.order_number}`,
        order_id: rpOrderData.razorpayOrderId,
        prefill: {
          name: values.customerName || undefined,
          contact: values.customerPhone || undefined,
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch("/api/payments/razorpay/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              orderId,
              orderToken,
              ...response,
            }),
          });
          if (verifyRes.ok) {
            setCart({});
            router.push(
              `/r/${restaurant.slug}/orders/${orderId}?token=${encodeURIComponent(orderToken)}`
            );
          } else {
            setSubmitError("Payment verification failed. Contact staff.");
          }
        },
        theme: { color: "#ea580c" },
      });

      rzp.open();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to submit order"
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-28">
      {/* Restaurant Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-lg font-bold text-slate-900 sm:text-xl">
                {restaurant.name}
              </h1>
              {matchedTable ? (
                <Badge variant="success">{matchedTable.table_number}</Badge>
              ) : activeTableCode ? (
                <Badge variant="outline">Table {activeTableCode}</Badge>
              ) : null}
            </div>
            {restaurant.description ? (
              <p className="truncate text-xs text-slate-500">
                {restaurant.description}
              </p>
            ) : null}
          </div>

          <Link href={`/r/${restaurant.slug}/orders`}>
            <Button variant="outline" size="sm" className="shrink-0">
              <Receipt className="h-4 w-4" />
              <span className="hidden sm:inline">My Orders & Bills</span>
              <span className="sm:hidden">Bills</span>
            </Button>
          </Link>
        </div>

        {isDemoMode ? (
          <div className="border-t border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs text-amber-800">
            Demo Preview Mode — orders work locally in-memory until Supabase keys
            are configured in <code>.env.local</code>.
          </div>
        ) : null}

        {/* Search & Veg Filter */}
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 pb-3 pt-1">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dishes..."
              className="pl-9"
            />
          </div>
          <Button
            type="button"
            variant={vegOnly ? "default" : "outline"}
            size="sm"
            onClick={() => setVegOnly((v) => !v)}
            className="h-10 shrink-0"
          >
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
            Veg Only
          </Button>
        </div>

        {/* Category Pills */}
        <div className="mx-auto flex max-w-3xl gap-2 overflow-x-auto px-4 pb-3">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              selectedCategory === "all"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            All Items ({items.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                selectedCategory === cat.id
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </header>

      {/* Menu Grid */}
      <main className="mx-auto max-w-3xl px-4 py-5">
        {filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <UtensilsCrossed className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              No dishes match your filter.
            </p>
          </div>
        ) : (
          <div className="grid gap-3.5">
            {filteredItems.map((item) => {
              const qty = cart[item.id]?.quantity ?? 0;
              return (
                <div
                  key={item.id}
                  data-testid={`menu-item-${item.id}`}
                  className="flex items-stretch justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          aria-label={item.is_veg ? "Vegetarian" : "Non-vegetarian"}
                          className={`inline-flex h-4 w-4 items-center justify-center rounded-sm border ${
                            item.is_veg
                              ? "border-emerald-600"
                              : "border-red-600"
                          }`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${
                              item.is_veg ? "bg-emerald-600" : "bg-red-600"
                            }`}
                          />
                        </span>
                        <h2 className="truncate text-base font-semibold text-slate-900">
                          {item.name}
                        </h2>
                      </div>
                      {item.description ? (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">
                          {item.description}
                        </p>
                      ) : null}
                    </div>

                    <div className="mt-3 flex items-center gap-3">
                      <span className="text-base font-bold text-slate-900">
                        {formatPrice(item.price_paise, restaurant.currency)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <Clock className="h-3 w-3" />
                        {item.prep_time_mins}m
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end justify-between gap-2">
                    {item.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.image_url}
                        alt={item.name}
                        className="h-20 w-24 rounded-xl object-cover"
                      />
                    ) : (
                      <div className="flex h-20 w-24 items-center justify-center rounded-xl bg-orange-50 text-orange-400">
                        <UtensilsCrossed className="h-6 w-6" />
                      </div>
                    )}

                    {!item.is_available ? (
                      <Badge variant="outline">Sold Out</Badge>
                    ) : qty === 0 ? (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => updateQuantity(item, 1)}
                        className="w-24"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add
                      </Button>
                    ) : (
                      <div className="flex h-8 w-24 items-center justify-between rounded-md bg-orange-600 px-1.5 text-white shadow-xs">
                        <button
                          type="button"
                          aria-label={`Remove one ${item.name}`}
                          onClick={() => updateQuantity(item, -1)}
                          className="p-1 hover:opacity-80 cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="text-xs font-bold">{qty}</span>
                        <button
                          type="button"
                          aria-label={`Add one ${item.name}`}
                          onClick={() => updateQuantity(item, 1)}
                          className="p-1 hover:opacity-80 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Sticky Cart Bar */}
      {totalCount > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 p-3 backdrop-blur-md">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500">
                {totalCount} {totalCount === 1 ? "item" : "items"} in cart
              </p>
              <p className="text-base font-bold text-slate-900">
                {formatPrice(grandTotalPaise, restaurant.currency)}{" "}
                <span className="text-xs font-normal text-slate-500">
                  (incl. {restaurant.tax_rate}% tax)
                </span>
              </p>
            </div>
            <Button
              type="button"
              size="lg"
              onClick={() => setDrawerOpen(true)}
              className="gap-2"
            >
              <ShoppingBag className="h-4 w-4" />
              View Cart & Checkout
            </Button>
          </div>
        </div>
      ) : null}

      {/* Slide-over Cart & Checkout Drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Your Order</h2>
                <p className="text-xs text-slate-500">{restaurant.name}</p>
              </div>
              <button
                type="button"
                aria-label="Close cart"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={form.handleSubmit(onCheckout)}
              className="flex flex-1 flex-col overflow-y-auto"
            >
              <div className="flex-1 space-y-5 p-5">
                {/* Cart Items */}
                <div className="space-y-3">
                  {cartList.map(({ item, quantity }) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {item.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatPrice(item.price_paise, restaurant.currency)} ×{" "}
                          {quantity}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item, -1)}
                          className="rounded-md border border-slate-200 bg-white p-1 hover:bg-slate-100 cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-5 text-center text-xs font-bold">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item, 1)}
                          className="rounded-md border border-slate-200 bg-white p-1 hover:bg-slate-100 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Table Selection */}
                <div className="space-y-1.5">
                  <Label htmlFor="tableCode">Table</Label>
                  {tables.length > 0 ? (
                    <select
                      id="tableCode"
                      {...form.register("tableCode")}
                      className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900"
                    >
                      <option value="">Counter / Takeaway</option>
                      {tables.map((t) => (
                        <option key={t.id} value={t.table_code}>
                          {t.table_number} ({t.table_code})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <Input
                      id="tableCode"
                      placeholder="e.g. T1"
                      {...form.register("tableCode")}
                    />
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="customerName">Your Name (Optional)</Label>
                    <Input
                      id="customerName"
                      placeholder="Riya"
                      {...form.register("customerName")}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="customerPhone">Phone (Optional)</Label>
                    <Input
                      id="customerPhone"
                      placeholder="9876543210"
                      {...form.register("customerPhone")}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="specialInstructions">
                    Kitchen Notes (Optional)
                  </Label>
                  <Textarea
                    id="specialInstructions"
                    placeholder="Less spicy, no onions..."
                    {...form.register("specialInstructions")}
                  />
                </div>

                {/* Payment Method */}
                <div className="space-y-2">
                  <Label>Payment Method</Label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => form.setValue("paymentMethod", "cash")}
                      className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                        activePaymentMethod === "cash"
                          ? "border-orange-600 bg-orange-50 ring-1 ring-orange-600"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <Banknote className="h-5 w-5 text-orange-600" />
                      <span className="text-sm font-semibold text-slate-900">
                        Pay Cash
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Pay at table or counter
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => form.setValue("paymentMethod", "online")}
                      className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                        activePaymentMethod === "online"
                          ? "border-orange-600 bg-orange-50 ring-1 ring-orange-600"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <CreditCard className="h-5 w-5 text-orange-600" />
                      <span className="text-sm font-semibold text-slate-900">
                        Pay Online
                      </span>
                      <span className="text-[11px] text-slate-500">
                        UPI, Cards via Razorpay
                      </span>
                    </button>
                  </div>
                </div>

                {/* Bill Breakdown */}
                <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>{formatPrice(subtotalPaise, restaurant.currency)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Tax ({restaurant.tax_rate}%)</span>
                    <span>{formatPrice(taxPaise, restaurant.currency)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                    <span>Grand Total</span>
                    <span>
                      {formatPrice(grandTotalPaise, restaurant.currency)}
                    </span>
                  </div>
                </div>

                {submitError ? (
                  <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {submitError}
                  </p>
                ) : null}
              </div>

              <div className="border-t border-slate-200 p-4">
                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={submitting || cartList.length === 0}
                >
                  {submitting
                    ? "Placing Order..."
                    : activePaymentMethod === "online"
                      ? `Pay ${formatPrice(grandTotalPaise, restaurant.currency)} & Order`
                      : `Place Cash Order • ${formatPrice(grandTotalPaise, restaurant.currency)}`}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
