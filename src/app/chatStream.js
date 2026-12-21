import { consumeEventStream } from "./api.js";

export async function consumeChatStream(response, onEvent) {
  let done = false;
  let terminal;
  await consumeEventStream(response, ({ event, data }) => {
    if (data === "[DONE]") {
      done = true;
      return false;
    }
    if (!data || event === "session_complete") {
      return;
    }
    const payload = JSON.parse(data);
    switch (event) {
      case "response.started":
        onEvent("session_started", payload);
        break;
      case "response.delta":
        onEvent("delta", payload);
        break;
      case "complete":
      case "response.completed":
        if (terminal?.event !== "session_failed") {
          terminal = { event, payload };
        }
        break;
      case "error":
      case "session_failed":
      case "response.failed":
      case "response.tool_required":
        if (terminal?.event !== "session_failed") {
          const message = event === "response.tool_required"
            ? "This reply needs a tool that Web chat cannot run."
            : payload.message || payload.error?.message || payload.error?.code
              || "The plane could not answer.";
          terminal = { event: "session_failed", payload: { ...payload, message } };
        }
        break;
      default:
        onEvent(event, payload);
    }
  });
  if (terminal?.event === "session_failed") {
    onEvent(terminal.event, terminal.payload);
    return;
  }
  if (!done || !terminal) {
    throw new Error("The chat stream ended before the reply was complete.");
  }
  const status = terminal.payload?.completion_status;
  if (status !== "completed" &&
      !(terminal.event === "complete" && status === "incomplete_due_to_limits")) {
    throw new Error("The plane did not report a valid completion status.");
  }
  if (terminal.event === "response.completed" && typeof terminal.payload.text !== "string") {
    throw new Error("The plane did not send the completed reply text.");
  }
  onEvent(terminal.event, terminal.payload);
}
