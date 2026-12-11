import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  GUEST_COOKIE_NAME,
  createSignedGuestSessionId,
  getExistingGuestSessionId,
  signOrderToken,
} from "@/lib/auth/guest";
import { createOrderSchema } from "@/lib/validations";
import { generateOrderNumber } from "@/lib/utils";
import {
  DEMO_MENU_ITEMS,
  DEMO_RESTAURANTS,
  DEMO_TABLES,
} from "@/lib/demo-data";
import { getDemoOrderStore } from "@/lib/demo-store";
import type { Order, OrderItem } from "@/types/database";

export async function GET(request: NextRequest) {
  const restaurantSlug = request.nextUrl.searchParams.get("restaurantSlug");
  const guestSessionId = await getExistingGuestSessionId();

  if (!guestSessionId) {
    return NextResponse.json({ orders: [] });
  }

  const admin = createAdminClient();
  if (!admin) {
    const store = getDemoOrderStore();
    const restaurant = restaurantSlug
      ? DEMO_RESTAURANTS.find((r) => r.slug === restaurantSlug)
      : null;

    const orders = Array.from(store.values())
      .filter((o) => {
        if (o.guest_session_id !== guestSessionId) return false;
        if (restaurant && o.restaurant_id !== restaurant.id) return false;
        return true;
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((o) => ({ ...o, orderToken: signOrderToken(o.id) }));

    return NextResponse.json({ orders });
  }

  let restaurantId: string | null = null;
  if (restaurantSlug) {
    const { data: rest } = await admin
      .from("restaurants")
      .select("id")
      .eq("slug", restaurantSlug)
      .maybeSingle();
    restaurantId = rest?.id ?? null;
    if (!restaurantId) {
      return NextResponse.json({ orders: [] });
    }
  }

  let query = admin
    .from("orders")
    .select("*, order_items(*)")
    .eq("guest_session_id", guestSessionId)
    .order("created_at", { ascending: false })
    .limit(30);

  if (restaurantId) {
    query = query.eq("restaurant_id", restaurantId);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const orders = (data ?? []).map((order) => ({
    ...order,
    orderToken: signOrderToken(order.id),
  }));

  return NextResponse.json({ orders });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order payload" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const existingSession = await getExistingGuestSessionId();
    const createdSession = existingSession
      ? null
      : createSignedGuestSessionId();
    const guestSessionId = existingSession ?? createdSession!.sessionId;

    const admin = createAdminClient();

    // Demo Mode fallback when Supabase service role env is not configured
    if (!admin) {
      const restaurant = DEMO_RESTAURANTS.find(
        (r) => r.slug === input.restaurantSlug && r.status === "active"
      );
      if (!restaurant) {
        return NextResponse.json(
          { error: "Restaurant not found or inactive" },
          { status: 404 }
        );
      }

      const table = input.tableCode
        ? DEMO_TABLES.find(
            (t) =>
              t.restaurant_id === restaurant.id &&
              t.table_code.toLowerCase() === input.tableCode!.toLowerCase()
          )
        : null;

      let subtotalPaise = 0;
      const orderId = crypto.randomUUID();
      const orderItems: OrderItem[] = [];

      for (const reqItem of input.items) {
        const menuItem = DEMO_MENU_ITEMS.find(
          (m) =>
            m.id === reqItem.menuItemId &&
            m.restaurant_id === restaurant.id &&
            m.is_available
        );
        if (!menuItem) {
          return NextResponse.json(
            { error: "One or more selected items are unavailable" },
            { status: 400 }
          );
        }
        subtotalPaise += menuItem.price_paise * reqItem.quantity;
        orderItems.push({
          id: crypto.randomUUID(),
          restaurant_id: restaurant.id,
          order_id: orderId,
          menu_item_id: menuItem.id,
          item_name: menuItem.name,
          unit_price_paise: menuItem.price_paise,
          quantity: reqItem.quantity,
          notes: reqItem.notes ?? null,
          created_at: new Date().toISOString(),
        });
      }

      const taxPaise = Math.round((subtotalPaise * restaurant.tax_rate) / 100);
      const totalPaise = subtotalPaise + taxPaise;
      const now = new Date().toISOString();

      const demoOrder: Order = {
        id: orderId,
        restaurant_id: restaurant.id,
        table_id: table?.id ?? null,
        table_number_snapshot: table?.table_number ?? (input.tableCode || "Takeaway / Counter"),
        order_number: generateOrderNumber(),
        guest_session_id: guestSessionId,
        customer_name: input.customerName ?? null,
        customer_phone: input.customerPhone ?? null,
        special_instructions: input.specialInstructions ?? null,
        status: input.paymentMethod === "cash" ? "placed" : "pending_payment",
        payment_method: input.paymentMethod,
        payment_status: "pending",
        subtotal_paise: subtotalPaise,
        tax_paise: taxPaise,
        total_paise: totalPaise,
        razorpay_order_id: null,
        razorpay_payment_id: null,
        created_at: now,
        updated_at: now,
        order_items: orderItems,
      };

      getDemoOrderStore().set(orderId, demoOrder);

      const response = NextResponse.json(
        {
          order: demoOrder,
          orderToken: signOrderToken(orderId),
          demoMode: true,
        },
        { status: 201 }
      );

      if (createdSession) {
        response.cookies.set(GUEST_COOKIE_NAME, createdSession.cookieValue, {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24 * 30,
        });
      }
      return response;
    }

    // Production Supabase Flow
    const { data: restaurant, error: restError } = await admin
      .from("restaurants")
      .select("id, name, slug, currency, tax_rate, status")
      .eq("slug", input.restaurantSlug)
      .eq("status", "active")
      .maybeSingle();

    if (restError || !restaurant) {
      return NextResponse.json(
        { error: "Restaurant not found or currently inactive" },
        { status: 404 }
      );
    }

    let tableId: string | null = null;
    let tableNumberSnapshot: string = input.tableCode || "Counter / Takeaway";

    if (input.tableCode) {
      const { data: table } = await admin
        .from("restaurant_tables")
        .select("id, table_number")
        .eq("restaurant_id", restaurant.id)
        .ilike("table_code", input.tableCode)
        .eq("is_active", true)
        .maybeSingle();

      if (table) {
        tableId = table.id;
        tableNumberSnapshot = table.table_number;
      }
    }

    const itemIds = input.items.map((i) => i.menuItemId);
    const { data: menuItems, error: menuErr } = await admin
      .from("menu_items")
      .select("id, name, price_paise, is_available")
      .eq("restaurant_id", restaurant.id)
      .in("id", itemIds);

    if (menuErr || !menuItems) {
      return NextResponse.json(
        { error: "Failed to validate menu items" },
        { status: 500 }
      );
    }

    const menuMap = new Map(menuItems.map((m) => [m.id, m]));
    let subtotalPaise = 0;

    const preparedItems = input.items.map((reqItem) => {
      const dbItem = menuMap.get(reqItem.menuItemId);
      if (!dbItem || !dbItem.is_available) {
        throw new Error(`Item unavailable: ${reqItem.menuItemId}`);
      }
      subtotalPaise += dbItem.price_paise * reqItem.quantity;
      return {
        restaurant_id: restaurant.id,
        menu_item_id: dbItem.id,
        item_name: dbItem.name,
        unit_price_paise: dbItem.price_paise,
        quantity: reqItem.quantity,
        notes: reqItem.notes ?? null,
      };
    });

    const taxPaise = Math.round(
      (subtotalPaise * Number(restaurant.tax_rate)) / 100
    );
    const totalPaise = subtotalPaise + taxPaise;

    const { data: createdOrder, error: orderErr } = await admin
      .from("orders")
      .insert({
        restaurant_id: restaurant.id,
        table_id: tableId,
        table_number_snapshot: tableNumberSnapshot,
        order_number: generateOrderNumber(),
        guest_session_id: guestSessionId,
        customer_name: input.customerName ?? null,
        customer_phone: input.customerPhone ?? null,
        special_instructions: input.specialInstructions ?? null,
        status: input.paymentMethod === "cash" ? "placed" : "pending_payment",
        payment_method: input.paymentMethod,
        payment_status: "pending",
        subtotal_paise: subtotalPaise,
        tax_paise: taxPaise,
        total_paise: totalPaise,
      })
      .select("*")
      .single();

    if (orderErr || !createdOrder) {
      return NextResponse.json(
        { error: orderErr?.message || "Failed to create order" },
        { status: 500 }
      );
    }

    const { data: insertedItems, error: itemsErr } = await admin
      .from("order_items")
      .insert(
        preparedItems.map((item) => ({
          ...item,
          order_id: createdOrder.id,
        }))
      )
      .select("*");

    if (itemsErr) {
      await admin.from("orders").delete().eq("id", createdOrder.id);
      return NextResponse.json(
        { error: "Failed to save order items" },
        { status: 500 }
      );
    }

    const response = NextResponse.json(
      {
        order: { ...createdOrder, order_items: insertedItems ?? [] },
        orderToken: signOrderToken(createdOrder.id),
      },
      { status: 201 }
    );

    if (createdSession) {
      response.cookies.set(GUEST_COOKIE_NAME, createdSession.cookieValue, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }

    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Order failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
