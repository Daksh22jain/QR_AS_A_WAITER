"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseAnonKey, getSupabaseUrl, hasSupabaseEnv } from "./env";

export function createClient() {
  if (!hasSupabaseEnv()) {
    return null;
  }
  return createBrowserClient(getSupabaseUrl()!, getSupabaseAnonKey()!);
}
