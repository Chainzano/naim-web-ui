import { describe, expect, it } from "vitest";
import {
  nodeNameFromPath,
  pageKeyFromPath,
  planeEditorPath,
  planeNameFromPath,
  planePagePath,
  settingsSectionFromPath,
} from "./routes.js";

describe("operator routes", () => {
  it("maps paths to navigation pages", () => {
    expect(pageKeyFromPath("/")).toBe("overview");
    expect(pageKeyFromPath("/planes/alpha/edit")).toBe("planes");
    expect(pageKeyFromPath("/models/add")).toBe("models");
    expect(pageKeyFromPath("/nodes/diagnostics")).toBe("nodes");
    expect(pageKeyFromPath("/unknown")).toBe("overview");
  });

  it("reads the plane of plane detail and editor routes", () => {
    expect(planeNameFromPath("/planes")).toBe("");
    expect(planeNameFromPath("/planes/new")).toBe("");
    expect(planeNameFromPath("/planes/market%20demo")).toBe("market demo");
    expect(planeNameFromPath("/planes/alpha/edit")).toBe("alpha");
  });

  it("builds plane paths that round-trip", () => {
    expect(planePagePath("market demo")).toBe("/planes/market%20demo");
    expect(planeNameFromPath(planePagePath("a/b"))).toBe("a/b");
    expect(planeEditorPath("new")).toBe("/planes/new");
    expect(planeEditorPath("edit", "alpha", "model")).toBe("/planes/alpha/edit?step=model");
  });

  it("reads settings sections and node detail routes", () => {
    expect(settingsSectionFromPath("/settings")).toBe("general");
    expect(settingsSectionFromPath("/settings/training")).toBe("training");
    expect(settingsSectionFromPath("/settings/mcp")).toBe("general");
    expect(nodeNameFromPath("/nodes/compute-b")).toBe("compute-b");
    expect(nodeNameFromPath("/nodes/diagnostics")).toBe("");
  });
});
