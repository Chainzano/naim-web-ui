import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import GoalResult from "./GoalResult.jsx";

function render(markdown) {
  return renderToStaticMarkup(<GoalResult text={markdown} />);
}

const remoteImage = "https://images.example.test/model-result.png";
const localImage = "/assets/model-result.png";

test.each([
  ["inline image with an external URL", remoteImage, false],
  ["inline image with a local URL", localImage, false],
  ["reference image with an external URL", remoteImage, true],
  ["reference image with a local URL", localImage, true],
])("renders only alt text for %s", (_kind, imageUrl, reference) => {
  for (const alt of ["Chart summary", ""]) {
    const markdown = reference
      ? `Before![${alt}][result]After\n\n[result]: ${imageUrl}`
      : `Before![${alt}](${imageUrl})After`;
    const html = render(markdown);
    expect(html).toContain(`<p>Before${alt}After</p>`);
    expect(html).not.toContain("<img");
    expect(html).not.toContain(imageUrl);
  }
});

test("keeps the ordinary link destination when its label contains an image", () => {
  const page = "https://docs.example.test/report";
  const html = render(`[![Report chart](${remoteImage})](${page})`);
  expect(html).toContain(`href="${page}"`);
  expect(html).toContain(">Report chart</a>");
  expect(html).not.toContain("<img");
  expect(html).not.toContain(remoteImage);
});

test("preserves the attributes of an ordinary link", () => {
  const html = render('[Read the report](/reports/latest "Report details")');
  expect(html).toContain('href="/reports/latest"');
  expect(html).toContain('title="Report details"');
  expect(html).toContain('target="_blank"');
  expect(html).toContain('rel="noreferrer noopener"');
  expect(html).toContain(">Read the report</a>");
});
