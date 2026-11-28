// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { sanitizeHtml } from "../sanitizeHtml";

describe("sanitizeHtml", () => {
  it("strips script, iframe, object, and form elements", () => {
    const dirty = `
      <p>Hello <strong>world</strong></p>
      <script>alert("xss")</script>
      <iframe src="https://evil.example"></iframe>
      <object data="evil.swf"></object>
      <form action="https://evil.example"><input type="text" /></form>
    `;
    const clean = sanitizeHtml(dirty);
    expect(clean).toContain("<p>Hello <strong>world</strong></p>");
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("<iframe");
    expect(clean).not.toContain("<object");
    expect(clean).not.toContain("<form");
  });

  it("removes inline event handler attributes and javascript: URLs", () => {
    const dirty = `
      <img src="cover.png" onerror="alert(1)" />
      <a href="javascript:alert(1)" onclick="steal()">Click</a>
      <a href="  JaVaScRiPt:alert(2)">Obfuscated</a>
      <a href="#chapter-2">Safe Anchor</a>
    `;
    const clean = sanitizeHtml(dirty);
    expect(clean).not.toContain("onerror");
    expect(clean).not.toContain("onclick");
    expect(clean).not.toContain("javascript:");
    expect(clean).not.toContain("JaVaScRiPt:");
    expect(clean).toContain('href="#chapter-2"');
  });

  it("preserves benign EPUB semantic markup", () => {
    const html = `<section id="ch1"><h1>Chapter 1</h1><p class="lead"><em>Text</em> and <a href="#fn1">footnote</a>.</p></section>`;
    const clean = sanitizeHtml(html);
    expect(clean).toContain('id="ch1"');
    expect(clean).toContain("<h1>Chapter 1</h1>");
    expect(clean).toContain('href="#fn1"');
  });
});
