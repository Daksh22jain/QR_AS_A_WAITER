-- ============================================================================
-- Seed Data for Local Development & Testing (Two Separate Tenants)
-- ============================================================================

-- Tenant 1: Spice Garden
insert into public.restaurants (id, name, slug, description, address, phone, currency, tax_rate, status)
values (
  '11111111-1111-4111-8111-111111111111',
  'Spice Garden Kitchen',
  'spice-garden',
  'Modern Indian comfort food crafted fresh from stone-ground spices.',
  '42 MG Road, Bengaluru',
  '+91 98765 43210',
  'INR',
  5.00,
  'active'
)
on conflict (id) do nothing;

-- Tenant 2: Urban Bistro (proves multi-tenant separation)
insert into public.restaurants (id, name, slug, description, address, phone, currency, tax_rate, status)
values (
  '22222222-2222-4222-8222-222222222222',
  'Urban Woodfire Bistro',
  'urban-bistro',
  'Neapolitan sourdough pizzas, artisanal pastas, and craft coolers.',
  '18 Indiranagar 100ft Road, Bengaluru',
  '+91 98765 00001',
  'INR',
  5.00,
  'active'
)
on conflict (id) do nothing;

-- Tables for Spice Garden
insert into public.restaurant_tables (id, restaurant_id, table_number, table_code, capacity)
values
  ('11111111-aaaa-4111-8111-000000000001', '11111111-1111-4111-8111-111111111111', 'Table 1', 'T1', 2),
  ('11111111-aaaa-4111-8111-000000000002', '11111111-1111-4111-8111-111111111111', 'Table 2', 'T2', 4),
  ('11111111-aaaa-4111-8111-000000000003', '11111111-1111-4111-8111-111111111111', 'Table 3', 'T3', 6)
on conflict (id) do nothing;

-- Tables for Urban Bistro
insert into public.restaurant_tables (id, restaurant_id, table_number, table_code, capacity)
values
  ('22222222-aaaa-4222-8222-000000000001', '22222222-2222-4222-8222-222222222222', 'Patio 1', 'P1', 4),
  ('22222222-aaaa-4222-8222-000000000002', '22222222-2222-4222-8222-222222222222', 'Booth 2', 'B2', 4)
on conflict (id) do nothing;

-- Categories for Spice Garden
insert into public.categories (id, restaurant_id, name, description, sort_order)
values
  ('11111111-bbbb-4111-8111-000000000001', '11111111-1111-4111-8111-111111111111', 'Starters', 'Crisp small plates & tandoor bites', 1),
  ('11111111-bbbb-4111-8111-000000000002', '11111111-1111-4111-8111-111111111111', 'Mains & Curries', 'Slow-simmered classics & signature bowls', 2),
  ('11111111-bbbb-4111-8111-000000000003', '11111111-1111-4111-8111-111111111111', 'Breads & Rice', 'Tandoori naan & fragrant basmati', 3),
  ('11111111-bbbb-4111-8111-000000000004', '11111111-1111-4111-8111-111111111111', 'Beverages', 'Refreshing coolers & masala chai', 4)
on conflict (id) do nothing;

-- Categories for Urban Bistro
insert into public.categories (id, restaurant_id, name, description, sort_order)
values
  ('22222222-bbbb-4222-8222-000000000001', '22222222-2222-4222-8222-222222222222', 'Woodfire Pizzas', '48-hour fermented sourdough pies', 1),
  ('22222222-bbbb-4222-8222-000000000002', '22222222-2222-4222-8222-222222222222', 'Artisan Pasta', 'Hand-rolled pasta tossed to order', 2)
on conflict (id) do nothing;

-- Menu Items for Spice Garden (prices in paise: 24900 = Rs 249.00)
insert into public.menu_items (id, restaurant_id, category_id, name, description, price_paise, is_veg, is_available, prep_time_mins, sort_order)
values
  ('11111111-cccc-4111-8111-000000000001', '11111111-1111-4111-8111-111111111111', '11111111-bbbb-4111-8111-000000000001', 'Paneer Tikka Angara', 'Char-grilled cottage cheese marinated in smoked yogurt and Kashmiri chilli.', 29900, true, true, 15, 1),
  ('11111111-cccc-4111-8111-000000000002', '11111111-1111-4111-8111-111111111111', '11111111-bbbb-4111-8111-000000000001', 'Crispy Lotus Stem', 'Tossed with honey, toasted sesame, and crushed black pepper.', 26900, true, true, 12, 2),
  ('11111111-cccc-4111-8111-000000000003', '11111111-1111-4111-8111-111111111111', '11111111-bbbb-4111-8111-000000000002', 'Smoked Dal Makhani', '24-hour slow-cooked black lentils finished with white butter and cream.', 34900, true, true, 18, 1),
  ('11111111-cccc-4111-8111-000000000004', '11111111-1111-4111-8111-111111111111', '11111111-bbbb-4111-8111-000000000002', 'Old Delhi Butter Chicken', 'Tandoor-roasted chicken tikka simmered in velvety tomato makhani gravy.', 42900, false, true, 20, 2),
  ('11111111-cccc-4111-8111-000000000005', '11111111-1111-4111-8111-111111111111', '11111111-bbbb-4111-8111-000000000003', 'Garlic Butter Naan', 'Blistered clay-oven flatbread brushed with roasted garlic butter.', 8900, true, true, 8, 1),
  ('11111111-cccc-4111-8111-000000000006', '11111111-1111-4111-8111-111111111111', '11111111-bbbb-4111-8111-000000000003', 'Subz Dum Biryani', 'Layered saffron basmati rice with seasonal vegetables and mint raita.', 37900, true, true, 22, 2),
  ('11111111-cccc-4111-8111-000000000007', '11111111-1111-4111-8111-111111111111', '11111111-bbbb-4111-8111-000000000004', 'Mango Mint Lassi', 'Chilled Alphonso mango yogurt cooler topped with fresh mint.', 14900, true, true, 5, 1)
on conflict (id) do nothing;

-- Menu Items for Urban Bistro
insert into public.menu_items (id, restaurant_id, category_id, name, description, price_paise, is_veg, is_available, prep_time_mins, sort_order)
values
  ('22222222-cccc-4222-8222-000000000001', '22222222-2222-4222-8222-222222222222', '22222222-bbbb-4222-8222-000000000001', 'Margherita Classica', 'San Marzano tomatoes, fior di latte mozzarella, fresh basil, EVOO.', 44900, true, true, 14, 1),
  ('22222222-cccc-4222-8222-000000000002', '22222222-2222-4222-8222-222222222222', '22222222-bbbb-4222-8222-000000000002', 'Truffle Wild Mushroom Fettuccine', 'Creamy porcini reduction, aged parmesan, and black truffle oil.', 52900, true, true, 16, 1)
on conflict (id) do nothing;
