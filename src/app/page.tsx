import Link from "next/link";
import {
  ChefHat,
  CreditCard,
  LayoutDashboard,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { hasRazorpayEnv, hasSupabaseEnv } from "@/lib/supabase/env";

export default function HomePage() {
  const supabaseReady = hasSupabaseEnv();
  const razorpayReady = hasRazorpayEnv();

  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-50/60 via-white to-slate-50">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-600 text-white shadow-sm">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-slate-900">
                TableTap
              </span>
              <span className="ml-1.5 rounded-md bg-orange-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-orange-700">
                QR SaaS
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <Link href="/r/spice-garden?table=T1" className="hover:text-orange-600">
              Live Demo Menu
            </Link>
            <Link href="/kitchen" className="hover:text-orange-600">
              Kitchen KDS
            </Link>
            <Link href="/admin" className="hover:text-orange-600">
              Restaurant Admin
            </Link>
            <Link href="/super-admin" className="hover:text-orange-600">
              Super Admin
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="outline" size="sm">
                Staff Login
              </Button>
            </Link>
            <Link href="/onboarding">
              <Button size="sm">Launch Restaurant</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pb-14 pt-14 sm:px-6 md:pt-20">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3.5 py-1 text-xs font-medium text-orange-800">
            <Sparkles className="h-3.5 w-3.5" />
            Multi-Tenant QR Ordering, Live Kitchen Display & Razorpay SaaS
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl md:text-6xl">
            Every Table QR Code Becomes Your{" "}
            <span className="text-orange-600">Digital Waiter</span>
          </h1>
          <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
            Customers scan with their camera — no app download required. They
            browse your dynamic menu, pay via Razorpay or Cash, and track orders
            live while your Kitchen Display & Admin Dashboard stay completely
            isolated per restaurant.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/r/spice-garden?table=T1">
              <Button size="lg" className="gap-2">
                <Smartphone className="h-4 w-4" />
                Try Demo Customer Menu (Spice Garden)
              </Button>
            </Link>
            <Link href="/r/urban-bistro?table=P1">
              <Button size="lg" variant="outline" className="gap-2">
                <Store className="h-4 w-4" />
                Second Tenant Demo (Urban Bistro)
              </Button>
            </Link>
          </div>

          {/* Environment Readiness Pills */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs">
            <Badge variant={supabaseReady ? "success" : "warning"}>
              {supabaseReady
                ? "Supabase Connected"
                : "Demo Preview Mode (Add .env.local for Supabase)"}
            </Badge>
            <Badge variant={razorpayReady ? "success" : "outline"}>
              {razorpayReady ? "Razorpay Keys Configured" : "Razorpay Test/Demo Ready"}
            </Badge>
          </div>
        </div>

        {/* Role Portals Grid */}
        <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="transition-shadow hover:shadow-md">
            <CardHeader>
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
                <Smartphone className="h-5 w-5" />
              </div>
              <CardTitle>Dynamic QR Menu</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-600">
              <p>
                Update dishes, prices, or availability anytime without ever
                reprinting table QR codes.
              </p>
              <Link
                href="/r/spice-garden?table=T1"
                className="inline-flex font-semibold text-orange-600 hover:underline"
              >
                Open Customer Menu →
              </Link>
            </CardContent>
          </Card>

          <Card className="transition-shadow hover:shadow-md">
            <CardHeader>
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
                <ChefHat className="h-5 w-5" />
              </div>
              <CardTitle>Kitchen Display (KDS)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-600">
              <p>
                Real-time Supabase order stream. Accept, cook, mark ready, and
                serve in one tap.
              </p>
              <Link
                href="/kitchen"
                className="inline-flex font-semibold text-blue-600 hover:underline"
              >
                Open Kitchen Board →
              </Link>
            </CardContent>
          </Card>

          <Card className="transition-shadow hover:shadow-md">
            <CardHeader>
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
                <LayoutDashboard className="h-5 w-5" />
              </div>
              <CardTitle>Restaurant Admin</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-600">
              <p>
                Manage menus, food images, tables, downloadable QR codes, staff
                roles, and sales charts.
              </p>
              <Link
                href="/admin"
                className="inline-flex font-semibold text-emerald-600 hover:underline"
              >
                Open Admin Console →
              </Link>
            </CardContent>
          </Card>

          <Card className="transition-shadow hover:shadow-md">
            <CardHeader>
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-purple-100 text-purple-600">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <CardTitle>Super Admin SaaS</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-600">
              <p>
                Platform-wide control over all registered restaurants with
                strict PostgreSQL RLS isolation.
              </p>
              <Link
                href="/super-admin"
                className="inline-flex font-semibold text-purple-600 hover:underline"
              >
                Open Super Admin →
              </Link>
            </CardContent>
          </Card>
        </div>

        {/* Feature Highlights */}
        <div className="mt-14 grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:grid-cols-3">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-orange-600" />
            <div>
              <h3 className="font-semibold text-slate-900">
                Database-Level Multi-Tenancy
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Every row is scoped by `restaurant_id` and enforced with
                PostgreSQL Row Level Security.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-orange-600" />
            <div>
              <h3 className="font-semibold text-slate-900">
                Razorpay + Cash Checkout
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Server-computed totals, HMAC signature verification, and webhook
                confirmation.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Zap className="mt-0.5 h-5 w-5 shrink-0 text-orange-600" />
            <div>
              <h3 className="font-semibold text-slate-900">
                Live Status & Digital Bills
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Customers follow prep progress live and can view or print
                tax-itemized receipts anytime.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
