import type { Order } from "@/types/database";

declare global {
  var __qrDemoOrders: Map<string, Order> | undefined;
}

export function getDemoOrderStore(): Map<string, Order> {
  if (!globalThis.__qrDemoOrders) {
    globalThis.__qrDemoOrders = new Map<string, Order>();
  }
  return globalThis.__qrDemoOrders;
}
