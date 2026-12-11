import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStaffContext } from "@/lib/auth/staff";
import { staffInviteSchema } from "@/lib/validations";

function isAdminRole(role: string | null): boolean {
  return role === "owner" || role === "admin";
}

export async function GET() {
  const staffCtx = await getCurrentStaffContext();
  const admin = createAdminClient();
  if (!staffCtx || !staffCtx.restaurant || !isAdminRole(staffCtx.role) || !admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data, error } = await admin
    .from("restaurant_staff")
    .select("*")
    .eq("restaurant_id", staffCtx.restaurant.id)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ staff: data ?? [] });
}

export async function POST(request: NextRequest) {
  const staffCtx = await getCurrentStaffContext();
  const admin = createAdminClient();
  if (!staffCtx || !staffCtx.restaurant || !isAdminRole(staffCtx.role) || !admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = staffInviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid staff details" },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();

  // Check if auth user already exists to link immediately
  const { data: usersPage } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  const matchedUser = usersPage?.users?.find(
    (u) => u.email?.toLowerCase() === email
  );

  const { data, error } = await admin
    .from("restaurant_staff")
    .insert({
      restaurant_id: staffCtx.restaurant.id,
      user_id: matchedUser?.id ?? null,
      email,
      full_name: parsed.data.full_name,
      role: parsed.data.role,
      is_active: true,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ member: data }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const staffCtx = await getCurrentStaffContext();
  const admin = createAdminClient();
  if (!staffCtx || !staffCtx.restaurant || !isAdminRole(staffCtx.role) || !admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Staff id required" }, { status: 400 });
  }

  const { error } = await admin
    .from("restaurant_staff")
    .delete()
    .eq("id", id)
    .eq("restaurant_id", staffCtx.restaurant.id)
    .neq("role", "owner");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
