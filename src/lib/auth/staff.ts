import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import type { Restaurant, RestaurantStaff, StaffRole } from "@/types/database";

export interface StaffContext {
  user: { id: string; email: string };
  isSuperAdmin: boolean;
  staff: RestaurantStaff | null;
  restaurant: Restaurant | null;
  role: StaffRole | null;
}

export async function getCurrentStaffContext(): Promise<StaffContext | null> {
  if (!hasSupabaseEnv()) {
    return null;
  }

  const supabase = await createClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return null;
  }

  const admin = createAdminClient();
  const db = admin ?? supabase;

  const { data: platformAdmin } = await db
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  let { data: staffRows } = await db
    .from("restaurant_staff")
    .select("*")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .limit(1);

  // Auto-link invited staff record by email on first sign-in
  if ((!staffRows || staffRows.length === 0) && admin) {
    const { data: invitedRow } = await admin
      .from("restaurant_staff")
      .select("*")
      .eq("email", user.email.toLowerCase())
      .is("user_id", null)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();

    if (invitedRow) {
      const { data: linked } = await admin
        .from("restaurant_staff")
        .update({ user_id: user.id })
        .eq("id", invitedRow.id)
        .select("*")
        .maybeSingle();
      if (linked) {
        staffRows = [linked];
      }
    }
  }

  const staff = (staffRows?.[0] as RestaurantStaff | undefined) ?? null;
  let restaurant: Restaurant | null = null;

  if (staff) {
    const { data: rest } = await db
      .from("restaurants")
      .select("*")
      .eq("id", staff.restaurant_id)
      .maybeSingle();
    restaurant = (rest as Restaurant | null) ?? null;
  }

  return {
    user: { id: user.id, email: user.email },
    isSuperAdmin: Boolean(platformAdmin),
    staff,
    restaurant,
    role: staff?.role ?? null,
  };
}
