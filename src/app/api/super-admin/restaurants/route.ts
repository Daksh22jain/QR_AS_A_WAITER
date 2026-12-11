import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStaffContext } from "@/lib/auth/staff";

export async function GET() {
  const staffCtx = await getCurrentStaffContext();
  const admin = createAdminClient();
  if (!staffCtx || !staffCtx.isSuperAdmin || !admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data: restaurants, error } = await admin
    .from("restaurants")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ restaurants: restaurants ?? [] });
}

export async function PATCH(request: NextRequest) {
  const staffCtx = await getCurrentStaffContext();
  const admin = createAdminClient();
  if (!staffCtx || !staffCtx.isSuperAdmin || !admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json()) as {
    id?: string;
    status?: "pending" | "active" | "suspended";
  };

  if (
    !body.id ||
    !body.status ||
    !["pending", "active", "suspended"].includes(body.status)
  ) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const { data, error } = await admin
    .from("restaurants")
    .update({ status: body.status })
    .eq("id", body.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ restaurant: data });
}
