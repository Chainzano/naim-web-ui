import { expect, test } from "@playwright/test";
import { installApiFixtures } from "./apiFixtures.js";

const planePath = "/api/v1/planes/chat-test";
const streamPath = `${planePath}/interaction/chat/completions/stream`;
const plane = {
  name: "chat-test",
  state: "running",
  plane_mode: "llm",
  generation: 1,
  applied_generation: 1,
  desired_state: { plane_name: "chat-test", plane_mode: "llm", instances: [] },
};

test.beforeEach(async ({ page }) => {
  await installApiFixtures(page);
  await page.route("**/api/v1/planes**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/v1/planes") {
      return route.fulfill({ json: { items: [plane] } });
    }
    if (path === planePath) {
      return route.fulfill({ json: plane });
    }
    if (path === `${planePath}/interaction/status`) {
      return route.fulfill({ json: { ready: true } });
    }
    return route.fallback();
  });
});

async function send(page, text) {
  await page.getByPlaceholder("Ask the running model a question").fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
}

test("late frames from a stopped reply do not end the next chat request", async ({ page }) => {
  await page.addInitScript((path) => {
    const fetch = window.fetch.bind(window);
    window.testChatResponses = [];
    window.testChatClosed = 0;
    window.fetch = (input, options) => {
      if (new URL(input, location.origin).pathname !== path) {
        return fetch(input, options);
      }
      // Deliver a late response even after the operator stops the fetch.
      return new Promise((resolve) => {
        window.testChatResponses.push((body) => {
          resolve(new Response(new ReadableStream({
            start(controller) {
              controller.enqueue(new TextEncoder().encode(body));
            },
            cancel() {
              window.testChatClosed += 1;
            },
          })));
        });
      });
    };
  }, streamPath);
  await page.goto("/planes/chat-test?tab=interaction");
  const stop = page.getByRole("button", { name: "Stop", exact: true });
  await send(page, "First prompt");
  await expect(stop).toBeEnabled();
  await stop.click();
  await expect(page.getByText("Stream stopped by operator.")).toBeVisible();

  await send(page, "Second prompt");
  await expect.poll(() => page.evaluate(() => window.testChatResponses.length)).toBe(2);

  const publicReply = (text) => `event: response.completed\ndata: ${JSON.stringify({
    completion_status: "completed", text,
  })}\n\ndata: [DONE]\n\n`;
  await page.evaluate((body) => window.testChatResponses[0](body), publicReply("Stale reply"));
  await expect.poll(() => page.evaluate(() => window.testChatClosed)).toBe(1);
  await expect(stop).toBeEnabled();
  await expect(page.getByText("Stale reply")).toHaveCount(0);

  await page.evaluate((body) => window.testChatResponses[1](body), publicReply("Current reply"));
  await expect(page.getByText("Current reply")).toBeVisible();
  await expect(stop).toBeDisabled();
});

test("an early EOF leaves the reply marked failed", async ({ page }) => {
  await page.route(`**${streamPath}`, (route) => route.fulfill({
    contentType: "text/event-stream",
    body: 'event: delta\ndata: {"delta":"Partial answer"}\n\n',
  }));
  await page.goto("/planes/chat-test?tab=interaction");
  await send(page, "Prompt");
  await expect(page.getByText("Partial answer")).toBeVisible();
  await expect(page.getByText("session failed", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Stop", exact: true })).toBeDisabled();
});

test("a native reply can provide the answer in its completion event", async ({ page }) => {
  await page.route(`**${streamPath}`, (route) => route.fulfill({
    contentType: "text/event-stream",
    body: 'event: complete\ndata: {"completion_status":"completed","message":{"content":"Only final text"}}\n\ndata: [DONE]\n\n',
  }));
  await page.goto("/planes/chat-test?tab=interaction");
  await send(page, "Prompt");
  await expect(page.getByText("Only final text")).toBeVisible();
});
