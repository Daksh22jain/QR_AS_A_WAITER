import { test, expect } from "@playwright/test";

test.describe("QR Restaurant SaaS", () => {
  test("landing page renders and links to multi-tenant demo menus", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Digital Waiter/i })
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Try Demo Customer Menu/i })
    ).toBeVisible();
  });

  test("multi-tenant menu isolation between Spice Garden and Urban Bistro", async ({
    page,
  }) => {
    await page.goto("/r/spice-garden?table=T1");
    await expect(page.getByText("Spice Garden Kitchen")).toBeVisible();
    await expect(page.getByText("Paneer Tikka Angara")).toBeVisible();
    await expect(page.getByText("Margherita Classica")).not.toBeVisible();

    await page.goto("/r/urban-bistro?table=P1");
    await expect(page.getByText("Urban Woodfire Bistro")).toBeVisible();
    await expect(page.getByText("Margherita Classica")).toBeVisible();
    await expect(page.getByText("Paneer Tikka Angara")).not.toBeVisible();
  });

  test("customer can scan QR URL, add items, place cash order, view live tracker and bills", async ({
    page,
  }) => {
    await page.goto("/r/spice-garden?table=T1");

    // Add first item to cart
    const addButtons = page.getByRole("button", { name: /^Add$/ });
    await addButtons.first().click();

    await expect(page.getByText(/1 item in cart/i)).toBeVisible();
    await page.getByRole("button", { name: /View Cart & Checkout/i }).click();

    await page.getByLabel(/Your Name/i).fill("Test Guest");
    await page.getByRole("button", { name: /Place Cash Order/i }).click();

    await page.waitForURL(/\/r\/spice-garden\/orders\/.+/);
    await expect(page.getByText(/Digital Bill & Summary/i)).toBeVisible();
    await expect(page.getByText(/Order Placed/i).first()).toBeVisible();

    // Check order history page
    await page.goto("/r/spice-garden/orders");
    await expect(page.getByText("My Orders & Bills")).toBeVisible();
    await expect(page.getByRole("button", { name: /Track \/ View Bill/i }).first()).toBeVisible();
  });
});
