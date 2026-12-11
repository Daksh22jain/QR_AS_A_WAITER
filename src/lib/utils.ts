import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { OrderStatus } from "@/types/database";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(paise: number, currency = "INR"): string {
  const amount = paise / 100;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `₹${amount.toFixed(2)}`;
  }
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function generateOrderNumber(): string {
  const random = Math.floor(1000 + Math.random() * 9000);
  const suffix = Date.now().toString(36).slice(-2).toUpperCase();
  return `ORD-${random}${suffix}`;
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; description: string; stepIndex: number; badgeClass: string }
> = {
  pending_payment: {
    label: "Awaiting Payment",
    description: "Complete online payment to send this order to the kitchen.",
    stepIndex: 0,
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
  },
  placed: {
    label: "Order Placed",
    description: "Sent to kitchen. Waiting for chef confirmation.",
    stepIndex: 1,
    badgeClass: "bg-blue-100 text-blue-800 border-blue-200",
  },
  accepted: {
    label: "Accepted",
    description: "Kitchen accepted your order and queued it.",
    stepIndex: 2,
    badgeClass: "bg-indigo-100 text-indigo-800 border-indigo-200",
  },
  preparing: {
    label: "Preparing",
    description: "Your dishes are being freshly prepared.",
    stepIndex: 3,
    badgeClass: "bg-orange-100 text-orange-800 border-orange-200",
  },
  ready: {
    label: "Ready to Serve",
    description: "Fresh out of the kitchen and heading to your table!",
    stepIndex: 4,
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
  served: {
    label: "Served",
    description: "Enjoy your meal!",
    stepIndex: 5,
    badgeClass: "bg-slate-100 text-slate-800 border-slate-200",
  },
  cancelled: {
    label: "Cancelled",
    description: "This order has been cancelled.",
    stepIndex: -1,
    badgeClass: "bg-red-100 text-red-800 border-red-200",
  },
};
