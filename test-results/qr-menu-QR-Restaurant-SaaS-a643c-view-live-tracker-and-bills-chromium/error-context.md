# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: qr-menu.spec.ts >> QR Restaurant SaaS >> customer can scan QR URL, add items, place cash order, view live tracker and bills
- Location: tests\qr-menu.spec.ts:30:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText(/1 item in cart/i)
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText(/1 item in cart/i) with timeout 5000ms
  - waiting for getByText(/1 item in cart/i)

```

```yaml
- banner:
  - heading "Spice Garden Kitchen" [level=1]
  - text: Table 1
  - paragraph: Modern Indian comfort food crafted fresh from stone-ground spices.
  - link "My Orders & Bills":
    - /url: /r/spice-garden/orders
    - button "My Orders & Bills"
  - text: Demo Preview Mode — orders work locally in-memory until Supabase keys are configured in
  - code: .env.local
  - text: .
  - textbox "Search dishes..."
  - button "Veg Only"
  - button "All Items (4)"
  - button "Starters"
  - button "Mains & Curries"
  - button "Breads & Rice"
- main:
  - heading "Paneer Tikka Angara" [level=2]
  - paragraph: Char-grilled cottage cheese marinated in smoked yogurt and Kashmiri chilli.
  - text: ₹299 15m
  - button "Add"
  - heading "Smoked Dal Makhani" [level=2]
  - paragraph: 24-hour slow-cooked black lentils finished with white butter and cream.
  - text: ₹349 18m
  - button "Add"
  - heading "Old Delhi Butter Chicken" [level=2]
  - paragraph: Tandoor-roasted chicken tikka simmered in velvety tomato makhani gravy.
  - text: ₹429 20m
  - button "Add"
  - heading "Garlic Butter Naan" [level=2]
  - paragraph: Blistered clay-oven flatbread brushed with roasted garlic butter.
  - text: ₹89 8m
  - button "Add"
```

# Test source

```ts
  1  | import { test, expect } from "@playwright/test";
  2  | 
  3  | test.describe("QR Restaurant SaaS", () => {
  4  |   test("landing page renders and links to multi-tenant demo menus", async ({
  5  |     page,
  6  |   }) => {
  7  |     await page.goto("/");
  8  |     await expect(
  9  |       page.getByRole("heading", { name: /Digital Waiter/i })
  10 |     ).toBeVisible();
  11 |     await expect(
  12 |       page.getByRole("link", { name: /Try Demo Customer Menu/i })
  13 |     ).toBeVisible();
  14 |   });
  15 | 
  16 |   test("multi-tenant menu isolation between Spice Garden and Urban Bistro", async ({
  17 |     page,
  18 |   }) => {
  19 |     await page.goto("/r/spice-garden?table=T1");
  20 |     await expect(page.getByText("Spice Garden Kitchen")).toBeVisible();
  21 |     await expect(page.getByText("Paneer Tikka Angara")).toBeVisible();
  22 |     await expect(page.getByText("Margherita Classica")).not.toBeVisible();
  23 | 
  24 |     await page.goto("/r/urban-bistro?table=P1");
  25 |     await expect(page.getByText("Urban Woodfire Bistro")).toBeVisible();
  26 |     await expect(page.getByText("Margherita Classica")).toBeVisible();
  27 |     await expect(page.getByText("Paneer Tikka Angara")).not.toBeVisible();
  28 |   });
  29 | 
  30 |   test("customer can scan QR URL, add items, place cash order, view live tracker and bills", async ({
  31 |     page,
  32 |   }) => {
  33 |     await page.goto("/r/spice-garden?table=T1");
  34 | 
  35 |     // Add first item to cart
  36 |     const addButtons = page.getByRole("button", { name: /^Add$/ });
  37 |     await addButtons.first().click();
  38 | 
> 39 |     await expect(page.getByText(/1 item in cart/i)).toBeVisible();
     |                                                     ^ Error: expect(locator).toBeVisible() failed
  40 |     await page.getByRole("button", { name: /View Cart & Checkout/i }).click();
  41 | 
  42 |     await page.getByLabel(/Your Name/i).fill("Test Guest");
  43 |     await page.getByRole("button", { name: /Place Cash Order/i }).click();
  44 | 
  45 |     await page.waitForURL(/\/r\/spice-garden\/orders\/.+/);
  46 |     await expect(page.getByText(/Digital Bill & Summary/i)).toBeVisible();
  47 |     await expect(page.getByText(/Order Placed/i).first()).toBeVisible();
  48 | 
  49 |     // Check order history page
  50 |     await page.goto("/r/spice-garden/orders");
  51 |     await expect(page.getByText("My Orders & Bills")).toBeVisible();
  52 |     await expect(page.getByRole("button", { name: /Track \/ View Bill/i }).first()).toBeVisible();
  53 |   });
  54 | });
  55 | 
```