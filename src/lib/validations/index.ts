import { z } from "zod";

export const createOrderSchema = z.object({
  restaurantSlug: z.string().min(1, "Restaurant slug is required"),
  tableCode: z.string().optional().nullable(),
  customerName: z.string().trim().max(80).optional().nullable(),
  customerPhone: z.string().trim().max(20).optional().nullable(),
  specialInstructions: z.string().trim().max(300).optional().nullable(),
  paymentMethod: z.enum(["cash", "online"]),
  items: z
    .array(
      z.object({
        menuItemId: z.string().uuid("Invalid menu item ID"),
        quantity: z.number().int().min(1).max(50),
        notes: z.string().trim().max(150).optional().nullable(),
      })
    )
    .min(1, "Cart cannot be empty"),
});

export const verifyRazorpaySchema = z.object({
  orderId: z.string().uuid(),
  orderToken: z.string().min(1),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

export const orderStatusUpdateSchema = z.object({
  status: z
    .enum(["accepted", "preparing", "ready", "served", "cancelled"])
    .optional(),
  payment_status: z.enum(["pending", "paid", "failed", "refunded"]).optional(),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Category name is required").max(60),
  description: z.string().trim().max(200).optional().nullable(),
  sort_order: z.coerce.number().int().min(0).max(999).default(0),
  is_active: z.boolean().default(true),
});

export const menuItemSchema = z.object({
  name: z.string().trim().min(2, "Dish name is required").max(100),
  description: z.string().trim().max(400).optional().nullable(),
  category_id: z.string().uuid().optional().nullable(),
  price_rupees: z.coerce.number().min(0, "Price must be 0 or higher").max(100000),
  image_url: z
    .string()
    .trim()
    .url("Must be a valid URL")
    .optional()
    .or(z.literal(""))
    .nullable(),
  is_veg: z.boolean().default(true),
  is_available: z.boolean().default(true),
  prep_time_mins: z.coerce.number().int().min(1).max(180).default(15),
});

export const tableSchema = z.object({
  table_number: z.string().trim().min(1, "Table name/number is required").max(30),
  table_code: z
    .string()
    .trim()
    .min(1, "Table code is required")
    .max(20)
    .regex(/^[A-Za-z0-9_-]+$/, "Use only letters, numbers, - or _"),
  capacity: z.coerce.number().int().min(1).max(30).default(4),
  is_active: z.boolean().default(true),
});

export const staffInviteSchema = z.object({
  full_name: z.string().trim().min(2, "Name is required").max(80),
  email: z.string().trim().email("Valid email required"),
  role: z.enum(["admin", "kitchen"]),
});

export const restaurantOnboardingSchema = z.object({
  name: z.string().trim().min(2, "Restaurant name is required").max(80),
  slug: z
    .string()
    .trim()
    .min(2, "URL slug is required")
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers, and hyphens"),
  description: z.string().trim().max(300).optional().nullable(),
  address: z.string().trim().max(200).optional().nullable(),
  phone: z.string().trim().max(25).optional().nullable(),
  tax_rate: z.coerce.number().min(0).max(50).default(5),
});
