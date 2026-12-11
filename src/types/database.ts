export type RestaurantStatus = "pending" | "active" | "suspended";
export type StaffRole = "owner" | "admin" | "kitchen";
export type OrderStatus =
  | "pending_payment"
  | "placed"
  | "accepted"
  | "preparing"
  | "ready"
  | "served"
  | "cancelled";
export type PaymentMethod = "online" | "cash";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";

export interface Restaurant {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  address: string | null;
  phone: string | null;
  logo_url: string | null;
  cover_url: string | null;
  currency: string;
  tax_rate: number;
  status: RestaurantStatus;
  owner_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface RestaurantStaff {
  id: string;
  restaurant_id: string;
  user_id: string | null;
  email: string;
  full_name: string;
  role: StaffRole;
  is_active: boolean;
  created_at: string;
}

export interface RestaurantTable {
  id: string;
  restaurant_id: string;
  table_number: string;
  table_code: string;
  capacity: number;
  is_active: boolean;
  created_at: string;
}

export interface Category {
  id: string;
  restaurant_id: string;
  name: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface MenuItem {
  id: string;
  restaurant_id: string;
  category_id: string | null;
  name: string;
  description: string | null;
  price_paise: number;
  image_url: string | null;
  is_veg: boolean;
  is_available: boolean;
  prep_time_mins: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  restaurant_id: string;
  order_id: string;
  menu_item_id: string | null;
  item_name: string;
  unit_price_paise: number;
  quantity: number;
  notes: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  restaurant_id: string;
  table_id: string | null;
  table_number_snapshot: string | null;
  order_number: string;
  guest_session_id: string;
  customer_name: string | null;
  customer_phone: string | null;
  special_instructions: string | null;
  status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  subtotal_paise: number;
  tax_paise: number;
  total_paise: number;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  created_at: string;
  updated_at: string;
  order_items?: OrderItem[];
}

export interface PaymentRecord {
  id: string;
  restaurant_id: string;
  order_id: string;
  provider: string;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  razorpay_signature: string | null;
  amount_paise: number;
  status: PaymentStatus;
  created_at: string;
}
