"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChefHat, ExternalLink, LayoutDashboard, LogOut, QrCode, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function PortalNav({
  title,
  subtitle,
  roleLabel,
  restaurantSlug,
  showKitchen = false,
  showAdmin = false,
  showSuperAdmin = false,
}: {
  title: string;
  subtitle?: string;
  roleLabel: string;
  restaurantSlug?: string;
  showKitchen?: boolean;
  showAdmin?: boolean;
  showSuperAdmin?: boolean;
}) {
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-600 text-white"
          >
            <QrCode className="h-5 w-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-slate-900">{title}</h1>
              <Badge variant="outline">{roleLabel}</Badge>
            </div>
            {subtitle ? (
              <p className="text-xs text-slate-500">{subtitle}</p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showKitchen ? (
            <Link href="/kitchen">
              <Button variant="outline" size="sm">
                <ChefHat className="h-3.5 w-3.5" />
                Kitchen
              </Button>
            </Link>
          ) : null}
          {showAdmin ? (
            <Link href="/admin">
              <Button variant="outline" size="sm">
                <LayoutDashboard className="h-3.5 w-3.5" />
                Admin
              </Button>
            </Link>
          ) : null}
          {showSuperAdmin ? (
            <Link href="/super-admin">
              <Button variant="outline" size="sm">
                <ShieldCheck className="h-3.5 w-3.5" />
                Super Admin
              </Button>
            </Link>
          ) : null}
          {restaurantSlug ? (
            <Link href={`/r/${restaurantSlug}`} target="_blank">
              <Button variant="outline" size="sm">
                <ExternalLink className="h-3.5 w-3.5" />
                Public Menu
              </Button>
            </Link>
          ) : null}
          <Button type="button" variant="ghost" size="sm" onClick={handleSignOut}>
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </Button>
        </div>
      </div>
    </header>
  );
}
