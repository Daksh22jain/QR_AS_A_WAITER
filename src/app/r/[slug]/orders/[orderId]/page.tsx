import { Suspense } from "react";
import { OrderTrackerClient } from "@/components/customer/order-tracker-client";

async function OrderTrackerLoader({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; orderId: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { slug, orderId } = await params;
  const { token } = await searchParams;
  return (
    <OrderTrackerClient
      slug={slug}
      orderId={orderId}
      token={token ?? null}
    />
  );
}

export default function CustomerOrderPage(props: {
  params: Promise<{ slug: string; orderId: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
          Loading order...
        </div>
      }
    >
      <OrderTrackerLoader
        params={props.params}
        searchParams={props.searchParams}
      />
    </Suspense>
  );
}
