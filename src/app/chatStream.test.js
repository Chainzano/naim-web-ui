import { describe, expect, it, vi } from "vitest";
import { consumeChatStream } from "./chatStream.js";

const done = "data: [DONE]\n\n";
const frame = (event, payload) => `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;

describe("chat SSE", () => {
  it("uses the native terminal event and keeps an incomplete result marked incomplete", async () => {
    const delta = { delta: "Partial text" };
    const terminal = { completion_status: "incomplete_due_to_limits" };
    const onEvent = vi.fn();
    await consumeChatStream(new Response(
      frame("delta", delta) +
      frame("session_complete", { session: { status: terminal.completion_status } }) +
      frame("complete", terminal) + done,
    ), onEvent);
    expect(onEvent.mock.calls).toEqual([["delta", delta], ["complete", terminal]]);
  });

  it("delivers the public draft reset and completed text in order", async () => {
    const terminal = { completion_status: "completed", text: "The complete reply" };
    const onEvent = vi.fn();
    await consumeChatStream(new Response(
      frame("response.started", {}) +
      frame("response.delta", { delta: "Discard this draft" }) +
      frame("response.reset", { text: "" }) +
      frame("response.delta", { delta: "The complete reply" }) +
      frame("response.completed", terminal) + done,
    ), onEvent);
    expect(onEvent.mock.calls).toEqual([
      ["session_started", {}],
      ["delta", { delta: "Discard this draft" }],
      ["response.reset", { text: "" }],
      ["delta", { delta: "The complete reply" }],
      ["response.completed", terminal],
    ]);
  });

  it("closes a live response after the final marker", async () => {
    const terminal = { completion_status: "completed" };
    const cancel = vi.fn();
    const response = new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(frame("complete", terminal) + done));
      },
      cancel,
    }));
    const onEvent = vi.fn();
    await consumeChatStream(response, onEvent);
    expect(cancel).toHaveBeenCalledOnce();
    expect(onEvent).toHaveBeenCalledWith("complete", terminal);
  });

  it.each([
    ["complete without a marker", frame("complete", { completion_status: "completed" })],
    ["marker without complete", done],
    ["session summary without complete", frame("session_complete", { session: { status: "completed" } }) + done],
    ["missing completion status", frame("complete", {}) + done],
    ["public completion without final text", frame("response.completed", { completion_status: "completed" }) + done],
  ])("rejects %s", async (_, body) => {
    const onEvent = vi.fn();
    await expect(consumeChatStream(new Response(body), onEvent)).rejects.toThrow();
    expect(onEvent).not.toHaveBeenCalled();
  });

  it.each([
    ["session_failed", { message: "The native run failed.", status: "failed" }, "The native run failed."],
    ["error", { error: { message: "The upstream failed." } }, "The upstream failed."],
    ["response.failed", { error: { code: "upstream_failed" } }, "upstream_failed"],
    ["response.tool_required", {}, "This reply needs a tool that Web chat cannot run."],
  ])("reports %s as a session failure", async (event, payload, message) => {
    const onEvent = vi.fn();
    await consumeChatStream(new Response(frame(event, payload) + done), onEvent);
    expect(onEvent.mock.calls).toEqual([["session_failed", { ...payload, message }]]);
  });
});
