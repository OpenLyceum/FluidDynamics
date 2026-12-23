/** Opens a screen with the solver paused, for specs about the controls rather than the flow. */
import { expect, type Page } from "@playwright/test";

/**
 * Loads a screen paused before its first frame, so a software adapter does not
 * accumulate solver work, and without canvas presentation, which loses the device
 * in headless Chromium under WSL2. Only those two things are changed: the view,
 * the solver and the input handling are the real ones.
 *
 * Returns whether there is a WebGPU adapter; without one the handles are hidden.
 */
export async function openPausedScreen(page: Page, screen: "intro" | "lab", locale = "en"): Promise<boolean> {
  const model = screen === "lab" ? "src/lab/model/LabModel.ts" : "src/intro/model/IntroModel.ts";
  await page.route(`**/${model}`, async (route) => {
    const response = await route.fetch();
    const source = await response.text();
    expect(source).toContain("initiallyPlaying: true");
    await route.fulfill({
      response,
      body: source.replace("initiallyPlaying: true", "initiallyPlaying: false"),
    });
  });
  await page.route("**/src/common/gpu/WebGPUFluidEngine.ts", async (route) => {
    const response = await route.fetch();
    const source = await response.text();
    expect(source).toContain("options?.presentToCanvas ?? true");
    await route.fulfill({ response, body: source.replace("options?.presentToCanvas ?? true", "false") });
  });
  await page.goto(`/?screens=${screen === "lab" ? 2 : 1}&locale=${locale}`);
  await page.waitForSelector("#sim");
  return page.evaluate(async () => !!(await navigator.gpu?.requestAdapter()));
}
