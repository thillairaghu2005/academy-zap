import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("katex/dist/katex.min.css", () => ({}));
vi.mock("../ide.module.css", () => ({
  default: {
    markdown: "markdown",
    statementCodeBlock: "statementCodeBlock",
    inlineCode: "inlineCode",
    statementTableWrap: "statementTableWrap",
  },
}));

import { MarkdownRenderer } from "@/components/ide/statement/MarkdownRenderer";

describe("MarkdownRenderer rendering safety", () => {
  it("renders fenced code blocks with HTML and script payloads as escaped text when colorizeCode is absent", () => {
    const payload = [
      "```html",
      "<script>alert('xss')</script>",
      '<img src="x" onerror="alert(1)" />',
      "<svg onload=\"alert(2)\"></svg>",
      "```",
    ].join("\n");

    const html = renderToStaticMarkup(
      React.createElement(MarkdownRenderer, { content: payload }),
    );

    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<svg");
    expect(html).toContain("&lt;script&gt;alert(&#x27;xss&#x27;)&lt;/script&gt;");
    expect(html).toContain("&lt;img src=&quot;x&quot; onerror=&quot;alert(1)&quot; /&gt;");
  });

  it("strips raw HTML and script tags in markdown prose via rehype-sanitize", () => {
    const payload = [
      "Hello <script>alert('xss')</script> world",
      "",
      "<img src=x onerror=alert(1) />",
      "",
      "[click](javascript:alert(1))",
    ].join("\n");

    const html = renderToStaticMarkup(
      React.createElement(MarkdownRenderer, { content: payload }),
    );

    expect(html).not.toContain("<script>");
    expect(html).not.toContain("onerror=");
    expect(html).not.toContain("javascript:");
  });

  it("renders inline KaTeX math without stripping KaTeX spans or MathML", () => {
    const html = renderToStaticMarkup(
      React.createElement(MarkdownRenderer, { content: "Energy formula: $E = mc^2$" }),
    );

    expect(html).toContain('class="katex"');
    expect(html).toContain("<math");
  });
});
