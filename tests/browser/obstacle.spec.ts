/** The Lab's obstacle controls must disappear with the obstacle itself. */
import { expect, test } from "@playwright/test";
import { openPausedScreen } from "./pausedSim.js";

test("no obstacle removes its handle from keyboard interaction and restores it when selected again", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });
  const hasAdapter = await openPausedScreen(page, "lab");
  test.skip(!hasAdapter, "no WebGPU adapter available");

  const handle = page.locator('div[tabindex="0"]').filter({ hasText: /^Obstacle position$/ });
  const shapeButton = page.getByRole("button", { name: /Obstacle shape/ });
  await expect(handle).toBeVisible();
  await shapeButton.press("Enter");
  await page.getByRole("option", { name: "None", exact: true }).press("Enter");
  await expect(handle).toBeHidden();

  // The hidden node must leave the traversal order, not merely stop drawing.
  await page
    .locator('div[tabindex="0"]')
    .filter({ hasText: /^Fluid channel$/ })
    .focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Measuring tape", exact: true })).toBeFocused();

  await shapeButton.press("Enter");
  await page.getByRole("option", { name: "Ellipse", exact: true }).press("Enter");
  await expect(handle).toBeVisible();
  await handle.focus();
  await expect(handle).toBeFocused();
  expect(errors, "the paused offscreen sim starts and handles input without errors").toEqual([]);
});
