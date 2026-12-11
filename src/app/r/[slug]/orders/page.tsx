import { Suspense } from "react";
import { OrderHistoryClient } from "@/components/customer/order-history-client";

async function OrderHistoryLoader({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <OrderHistoryClient slug={slug} />;
}

export default function CustomerOrderHistoryPage(props: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
          Loading order history...
        </div>
      }
    >
      <OrderHistoryLoader params={props.params} />
    </Suspense>
  );
}
