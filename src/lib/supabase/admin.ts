import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import {
  getSupabaseServiceKey,
  getSupabaseUrl,
  hasSupabaseAdminEnv,
} from "./env";

export function createAdminClient() {
  if (!hasSupabaseAdminEnv()) {
    return null;
  }

  return createSupabaseClient(getSupabaseUrl()!, getSupabaseServiceKey()!, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
