export function getSupabaseUrl(): string | undefined {
  return process.env.NEXT_PUBLIC_SUPABASE_URL;
}

export function getSupabaseAnonKey(): string | undefined {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function getSupabaseServiceKey(): string | undefined {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY
  );
}

export function hasSupabaseEnv(): boolean {
  const url = getSupabaseUrl();
  const key = getSupabaseAnonKey();
  return Boolean(
    url &&
      key &&
      url.startsWith("http") &&
      !url.includes("YOUR_PROJECT_REF")
  );
}

export function hasSupabaseAdminEnv(): boolean {
  const serviceKey = getSupabaseServiceKey();
  return (
    hasSupabaseEnv() &&
    Boolean(serviceKey && !serviceKey.includes("your-supabase"))
  );
}

export function hasRazorpayEnv(): boolean {
  const keyId =
    process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  return Boolean(
    keyId &&
      secret &&
      !keyId.includes("xxxxxxxx") &&
      !secret.includes("your-razorpay")
  );
}
