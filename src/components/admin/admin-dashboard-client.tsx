"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BarChart3,
  Plus,
  QrCode,
  Receipt,
  Settings,
  Trash2,
  Upload,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { QrCodeDisplay } from "@/components/qr-code-display";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { formatPrice, ORDER_STATUS_META } from "@/lib/utils";
import type {
  Category,
  MenuItem,
  Order,
  Restaurant,
  RestaurantStaff,
  RestaurantTable,
} from "@/types/database";

type AdminTab = "overview" | "menu" | "qr" | "orders" | "staff" | "settings";

export function AdminDashboardClient({
  initialRestaurant,
  initialCategories,
  initialItems,
  initialTables,
  initialOrders,
  initialStaff,
}: {
  initialRestaurant: Restaurant;
  initialCategories: Category[];
  initialItems: MenuItem[];
  initialTables: RestaurantTable[];
  initialOrders: Order[];
  initialStaff: RestaurantStaff[];
}) {
  const [tab, setTab] = useState<AdminTab>("overview");
  const [restaurant, setRestaurant] = useState<Restaurant>(initialRestaurant);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [items, setItems] = useState<MenuItem[]>(initialItems);
  const [tables, setTables] = useState<RestaurantTable[]>(initialTables);
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [staff, setStaff] = useState<RestaurantStaff[]>(initialStaff);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Forms state
  const [catName, setCatName] = useState("");
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemCategory, setItemCategory] = useState(
    initialCategories[0]?.id || ""
  );
  const [itemDesc, setItemDesc] = useState("");
  const [itemImageUrl, setItemImageUrl] = useState("");
  const [itemVeg, setItemVeg] = useState(true);
  const [itemPrepMins, setItemPrepMins] = useState("15");
  const [uploadingImage, setUploadingImage] = useState(false);

  const [tableNumber, setTableNumber] = useState("");
  const [tableCode, setTableCode] = useState("");
  const [tableCapacity, setTableCapacity] = useState("4");

  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffRole, setStaffRole] = useState<"kitchen" | "admin">("kitchen");

  const [settingsName, setSettingsName] = useState(initialRestaurant.name);
  const [settingsDesc, setSettingsDesc] = useState(
    initialRestaurant.description || ""
  );
  const [settingsAddress, setSettingsAddress] = useState(
    initialRestaurant.address || ""
  );
  const [settingsPhone, setSettingsPhone] = useState(
    initialRestaurant.phone || ""
  );
  const [settingsTax, setSettingsTax] = useState(
    String(initialRestaurant.tax_rate)
  );

  const baseUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  // Analytics Calculations
  const validOrders = useMemo(
    () =>
      orders.filter(
        (o) => o.status !== "cancelled" && o.status !== "pending_payment"
      ),
    [orders]
  );

  const totalRevenuePaise = useMemo(
    () => validOrders.reduce((sum, o) => sum + o.total_paise, 0),
    [validOrders]
  );

  const chartData = useMemo(() => {
    const map = new Map<string, { day: string; revenue: number; orders: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
      map.set(key, { day: label, revenue: 0, orders: 0 });
    }
    for (const o of validOrders) {
      const key = o.created_at.slice(0, 10);
      const entry = map.get(key);
      if (entry) {
        entry.revenue += Math.round(o.total_paise / 100);
        entry.orders += 1;
      }
    }
    return Array.from(map.values());
  }, [validOrders]);

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const supabase = createClient();
    if (!supabase) return;

    setUploadingImage(true);
    try {
      const ext = file.name.split(".").pop() || "jpg";
      const path = `${restaurant.id}/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 7)}.${ext}`;
      const { error } = await supabase.storage
        .from("menu-images")
        .upload(path, file, { upsert: true });

      if (error) throw error;
      const { data } = supabase.storage.from("menu-images").getPublicUrl(path);
      setItemImageUrl(data.publicUrl);
      setFeedback("Image uploaded to Supabase Storage.");
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : "Failed to upload image"
      );
    } finally {
      setUploadingImage(false);
    }
  }

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catName.trim()) return;
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: catName.trim(),
        sort_order: categories.length + 1,
      }),
    });
    const data = await res.json();
    if (res.ok && data.category) {
      setCategories((prev) => [...prev, data.category]);
      if (!itemCategory) setItemCategory(data.category.id);
      setCatName("");
      setFeedback("Category added.");
    } else {
      setFeedback(data.error || "Failed to add category");
    }
  }

  async function deleteCategory(id: string) {
    const res = await fetch(`/api/admin/categories?id=${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setCategories((prev) => prev.filter((c) => c.id !== id));
    }
  }

  async function addMenuItem(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/menu-items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: itemName,
        description: itemDesc,
        category_id: itemCategory || null,
        price_rupees: Number(itemPrice),
        image_url: itemImageUrl || null,
        is_veg: itemVeg,
        is_available: true,
        prep_time_mins: Number(itemPrepMins) || 15,
      }),
    });
    const data = await res.json();
    if (res.ok && data.item) {
      setItems((prev) => [data.item, ...prev]);
      setItemName("");
      setItemPrice("");
      setItemDesc("");
      setItemImageUrl("");
      setFeedback("Menu item added.");
    } else {
      setFeedback(data.error || "Failed to add menu item");
    }
  }

  async function toggleAvailability(item: MenuItem) {
    const res = await fetch("/api/admin/menu-items", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, is_available: !item.is_available }),
    });
    const data = await res.json();
    if (res.ok && data.item) {
      setItems((prev) => prev.map((m) => (m.id === item.id ? data.item : m)));
    }
  }

  async function deleteMenuItem(id: string) {
    const res = await fetch(`/api/admin/menu-items?id=${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setItems((prev) => prev.filter((m) => m.id !== id));
    }
  }

  async function addTable(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/tables", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        table_number: tableNumber,
        table_code: tableCode,
        capacity: Number(tableCapacity) || 4,
      }),
    });
    const data = await res.json();
    if (res.ok && data.table) {
      setTables((prev) => [...prev, data.table]);
      setTableNumber("");
      setTableCode("");
      setFeedback("Table & dynamic QR code created.");
    } else {
      setFeedback(data.error || "Failed to add table");
    }
  }

  async function deleteTable(id: string) {
    const res = await fetch(`/api/admin/tables?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setTables((prev) => prev.filter((t) => t.id !== id));
    }
  }

  async function addStaffMember(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: staffName,
        email: staffEmail,
        role: staffRole,
      }),
    });
    const data = await res.json();
    if (res.ok && data.member) {
      setStaff((prev) => [...prev, data.member]);
      setStaffName("");
      setStaffEmail("");
      setFeedback("Staff member added. They can sign in with this email.");
    } else {
      setFeedback(data.error || "Failed to invite staff");
    }
  }

  async function removeStaffMember(id: string) {
    const res = await fetch(`/api/admin/staff?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setStaff((prev) => prev.filter((s) => s.id !== id));
    }
  }

  async function markCashPaid(orderId: string) {
    const res = await fetch(`/api/staff/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payment_status: "paid" }),
    });
    const data = await res.json();
    if (res.ok && data.order) {
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? data.order : o))
      );
    }
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/restaurant", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: settingsName,
        description: settingsDesc,
        address: settingsAddress,
        phone: settingsPhone,
        tax_rate: Number(settingsTax),
      }),
    });
    const data = await res.json();
    if (res.ok && data.restaurant) {
      setRestaurant(data.restaurant);
      setFeedback("Restaurant settings saved.");
    } else {
      setFeedback(data.error || "Failed to update settings");
    }
  }

  const tabs: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: "overview", label: "Sales & Overview", icon: <BarChart3 className="h-4 w-4" /> },
    { id: "menu", label: "Menu & Items", icon: <UtensilsCrossed className="h-4 w-4" /> },
    { id: "qr", label: "Tables & QR Codes", icon: <QrCode className="h-4 w-4" /> },
    { id: "orders", label: "Orders", icon: <Receipt className="h-4 w-4" /> },
    { id: "staff", label: "Staff", icon: <Users className="h-4 w-4" /> },
    { id: "settings", label: "Settings", icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Button
            key={t.id}
            type="button"
            variant={tab === t.id ? "default" : "outline"}
            size="sm"
            onClick={() => {
              setTab(t.id);
              setFeedback(null);
            }}
          >
            {t.icon}
            {t.label}
          </Button>
        ))}
      </div>

      {feedback ? (
        <div className="mb-5 rounded-xl border border-orange-200 bg-orange-50 px-4 py-2.5 text-sm text-orange-900">
          {feedback}
        </div>
      ) : null}

      {/* OVERVIEW TAB */}
      {tab === "overview" ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Revenue</CardDescription>
                <CardTitle className="text-2xl">
                  {formatPrice(totalRevenuePaise, restaurant.currency)}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Orders</CardDescription>
                <CardTitle className="text-2xl">{validOrders.length}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Menu Items</CardDescription>
                <CardTitle className="text-2xl">{items.length}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Active Tables / QRs</CardDescription>
                <CardTitle className="text-2xl">{tables.length}</CardTitle>
              </CardHeader>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>7-Day Revenue Trend</CardTitle>
              <CardDescription>
                Daily gross sales ({restaurant.currency}) for {restaurant.name}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="day" fontSize={12} stroke="#64748b" />
                    <YAxis fontSize={12} stroke="#64748b" />
                    <Tooltip />
                    <Bar
                      dataKey="revenue"
                      name="Revenue"
                      fill="#ea580c"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* MENU TAB */}
      {tab === "menu" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Categories</CardTitle>
                <CardDescription>Organize your digital menu.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <form onSubmit={addCategory} className="flex gap-2">
                  <Input
                    placeholder="e.g. Starters"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                  />
                  <Button type="submit" size="sm">
                    <Plus className="h-4 w-4" />
                  </Button>
                </form>
                <div className="space-y-2">
                  {categories.map((cat) => (
                    <div
                      key={cat.id}
                      className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-sm"
                    >
                      <span className="font-medium">{cat.name}</span>
                      <button
                        type="button"
                        onClick={() => deleteCategory(cat.id)}
                        className="text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Add Menu Item</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={addMenuItem} className="space-y-3">
                  <div className="space-y-1">
                    <Label>Dish Name</Label>
                    <Input
                      required
                      placeholder="Paneer Tikka"
                      value={itemName}
                      onChange={(e) => setItemName(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label>Price (₹)</Label>
                      <Input
                        required
                        type="number"
                        min="0"
                        step="0.5"
                        placeholder="299"
                        value={itemPrice}
                        onChange={(e) => setItemPrice(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Prep (mins)</Label>
                      <Input
                        type="number"
                        min="1"
                        value={itemPrepMins}
                        onChange={(e) => setItemPrepMins(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Category</Label>
                    <select
                      value={itemCategory}
                      onChange={(e) => setItemCategory(e.target.value)}
                      className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                    >
                      <option value="">Uncategorized</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label>Description</Label>
                    <Textarea
                      placeholder="Char-grilled with spices..."
                      value={itemDesc}
                      onChange={(e) => setItemDesc(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Food Photo (Upload or URL)</Label>
                    <Input
                      placeholder="https://..."
                      value={itemImageUrl}
                      onChange={(e) => setItemImageUrl(e.target.value)}
                    />
                    <label className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-orange-600 cursor-pointer hover:underline">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingImage
                        ? "Uploading..."
                        : "Upload to Supabase Storage"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleImageUpload}
                      />
                    </label>
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={itemVeg}
                      onChange={(e) => setItemVeg(e.target.checked)}
                    />
                    Vegetarian Dish
                  </label>
                  <Button type="submit" className="w-full">
                    Add to Menu
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>All Menu Items ({items.length})</CardTitle>
                <CardDescription>
                  Changes appear immediately when customers scan your existing
                  QR codes.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {item.name}
                        </span>
                        <Badge variant={item.is_veg ? "success" : "danger"}>
                          {item.is_veg ? "Veg" : "Non-Veg"}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500">
                        {formatPrice(item.price_paise, restaurant.currency)} •{" "}
                        {item.prep_time_mins} mins
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={item.is_available ? "outline" : "secondary"}
                        onClick={() => toggleAvailability(item)}
                      >
                        {item.is_available ? "In Stock" : "Sold Out"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-red-600"
                        onClick={() => deleteMenuItem(item.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      {/* TABLES & QR TAB */}
      {tab === "qr" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Add Table & QR</CardTitle>
              <CardDescription>
                QR codes point to your dynamic URL so you never have to
                reprint when menus change.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={addTable} className="space-y-3">
                <div className="space-y-1">
                  <Label>Table Label</Label>
                  <Input
                    required
                    placeholder="Table 5"
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Table Code (used in QR)</Label>
                  <Input
                    required
                    placeholder="T5"
                    value={tableCode}
                    onChange={(e) => setTableCode(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Seating Capacity</Label>
                  <Input
                    type="number"
                    min="1"
                    value={tableCapacity}
                    onChange={(e) => setTableCapacity(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full">
                  Generate Table QR
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
            {/* Master Restaurant QR */}
            <Card>
              <CardHeader className="pb-2 text-center">
                <CardTitle className="text-base">General Menu QR</CardTitle>
                <CardDescription>/r/{restaurant.slug}</CardDescription>
              </CardHeader>
              <CardContent className="flex justify-center">
                <QrCodeDisplay
                  url={`${baseUrl}/r/${restaurant.slug}`}
                  label={restaurant.name}
                  downloadName={`${restaurant.slug}-menu-qr.png`}
                />
              </CardContent>
            </Card>

            {tables.map((table) => {
              const qrUrl = `${baseUrl}/r/${restaurant.slug}?table=${encodeURIComponent(
                table.table_code
              )}`;
              return (
                <Card key={table.id}>
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <div>
                      <CardTitle className="text-base">
                        {table.table_number}
                      </CardTitle>
                      <CardDescription>
                        Code: {table.table_code} • {table.capacity} seats
                      </CardDescription>
                    </div>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="text-red-600"
                      onClick={() => deleteTable(table.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </CardHeader>
                  <CardContent className="flex justify-center">
                    <QrCodeDisplay
                      url={qrUrl}
                      label={table.table_number}
                      downloadName={`${restaurant.slug}-${table.table_code}.png`}
                    />
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* ORDERS TAB */}
      {tab === "orders" ? (
        <Card>
          <CardHeader>
            <CardTitle>Recent Orders ({orders.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {orders.map((order) => {
              const meta = ORDER_STATUS_META[order.status];
              return (
                <div
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">
                        {order.order_number}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-xs font-medium ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {order.table_number_snapshot || "Counter"} •{" "}
                      {new Date(order.created_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge
                      variant={
                        order.payment_status === "paid" ? "success" : "warning"
                      }
                    >
                      {order.payment_method.toUpperCase()} •{" "}
                      {order.payment_status.toUpperCase()}
                    </Badge>
                    <span className="font-bold text-slate-900">
                      {formatPrice(order.total_paise, restaurant.currency)}
                    </span>
                    {order.payment_method === "cash" &&
                    order.payment_status !== "paid" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => markCashPaid(order.id)}
                      >
                        Mark Paid
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}

      {/* STAFF TAB */}
      {tab === "staff" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Add Staff Member</CardTitle>
              <CardDescription>
                They sign in via `/login` with the invited email and are
                automatically linked to {restaurant.name}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={addStaffMember} className="space-y-3">
                <div className="space-y-1">
                  <Label>Full Name</Label>
                  <Input
                    required
                    placeholder="Chef Vikram"
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Email</Label>
                  <Input
                    required
                    type="email"
                    placeholder="chef@restaurant.com"
                    value={staffEmail}
                    onChange={(e) => setStaffEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Role</Label>
                  <select
                    value={staffRole}
                    onChange={(e) =>
                      setStaffRole(e.target.value as "kitchen" | "admin")
                    }
                    className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="kitchen">Kitchen Staff</option>
                    <option value="admin">Restaurant Admin</option>
                  </select>
                </div>
                <Button type="submit" className="w-full">
                  Add Staff Member
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Team Members ({staff.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {staff.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{m.full_name}</p>
                    <p className="text-xs text-slate-500">{m.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge>{m.role.toUpperCase()}</Badge>
                    {m.role !== "owner" ? (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="text-red-600"
                        onClick={() => removeStaffMember(m.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* SETTINGS TAB */}
      {tab === "settings" ? (
        <Card className="max-w-xl">
          <CardHeader>
            <CardTitle>Restaurant Profile & Tax Settings</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveSettings} className="space-y-4">
              <div className="space-y-1">
                <Label>Restaurant Name</Label>
                <Input
                  value={settingsName}
                  onChange={(e) => setSettingsName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Description</Label>
                <Textarea
                  value={settingsDesc}
                  onChange={(e) => setSettingsDesc(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Phone</Label>
                  <Input
                    value={settingsPhone}
                    onChange={(e) => setSettingsPhone(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Tax Rate (%)</Label>
                  <Input
                    type="number"
                    min="0"
                    max="50"
                    step="0.5"
                    value={settingsTax}
                    onChange={(e) => setSettingsTax(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Address</Label>
                <Input
                  value={settingsAddress}
                  onChange={(e) => setSettingsAddress(e.target.value)}
                />
              </div>
              <Button type="submit">Save Changes</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
