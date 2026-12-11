"use client";

import { useState } from "react";
import Link from "next/link";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPrice } from "@/lib/utils";
import type { Restaurant, RestaurantStatus } from "@/types/database";

export function SuperAdminClient({
  initialRestaurants,
  totalOrdersCount,
  totalPlatformRevenuePaise,
}: {
  initialRestaurants: Restaurant[];
  totalOrdersCount: number;
  totalPlatformRevenuePaise: number;
}) {
  const [restaurants, setRestaurants] =
    useState<Restaurant[]>(initialRestaurants);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function updateStatus(id: string, status: RestaurantStatus) {
    setBusyId(id);
    try {
      const res = await fetch("/api/super-admin/restaurants", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const data = await res.json();
      if (res.ok && data.restaurant) {
        setRestaurants((prev) =>
          prev.map((r) => (r.id === id ? data.restaurant : r))
        );
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Registered Restaurants</CardDescription>
            <CardTitle className="text-2xl">{restaurants.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Platform Orders</CardDescription>
            <CardTitle className="text-2xl">{totalOrdersCount}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Gross Platform Volume</CardDescription>
            <CardTitle className="text-2xl">
              {formatPrice(totalPlatformRevenuePaise)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-purple-600" />
            <CardTitle>All Tenant Restaurants</CardTitle>
          </div>
          <CardDescription>
            Approve, suspend, or inspect every restaurant registered on the SaaS
            platform.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {restaurants.map((rest) => (
            <div
              key={rest.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">{rest.name}</span>
                  <Badge
                    variant={
                      rest.status === "active"
                        ? "success"
                        : rest.status === "pending"
                          ? "warning"
                          : "danger"
                    }
                  >
                    {rest.status.toUpperCase()}
                  </Badge>
                </div>
                <p className="text-xs text-slate-500">
                  Slug: /r/{rest.slug} • Tax: {rest.tax_rate}% • Created{" "}
                  {new Date(rest.created_at).toLocaleDateString()}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/r/${rest.slug}`} target="_blank">
                  <Button type="button" size="sm" variant="outline">
                    <ExternalLink className="h-3.5 w-3.5" />
                    Menu
                  </Button>
                </Link>
                {rest.status !== "active" ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={busyId === rest.id}
                    onClick={() => updateStatus(rest.id, "active")}
                  >
                    Activate
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={busyId === rest.id}
                    onClick={() => updateStatus(rest.id, "suspended")}
                  >
                    Suspend
                  </Button>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
