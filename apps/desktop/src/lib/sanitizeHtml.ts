/**
 * Sanitizes untrusted EPUB/HTML chapter markup before injecting into the DOM.
 * Uses native DOMParser to strip executable elements, inline event handlers,
 * and dangerous URI schemes without introducing external runtime dependencies.
 */

const BLOCKED_TAGS = new Set([
  "script",
  "iframe",
  "object",
  "embed",
  "applet",
  "base",
  "meta",
  "link",
  "form",
  "noscript",
]);

const URL_ATTRS = new Set(["href", "src", "xlink:href", "action", "formaction", "poster"]);

function isSafeUrl(raw: string): boolean {
  // eslint-disable-next-line no-control-regex
  const trimmed = raw.replace(/[\u0000-\u001f\u007f\s]+/g, "").toLowerCase();
  if (
    trimmed.startsWith("javascript:") ||
    trimmed.startsWith("vbscript:") ||
    trimmed.startsWith("data:text/html")
  ) {
    return false;
  }
  return true;
}

export function sanitizeHtml(dirtyHtml: string): string {
  if (!dirtyHtml) return "";
  if (typeof DOMParser === "undefined") {
    // Safe fallback for non-DOM environments (e.g., Node test runners without jsdom)
    return dirtyHtml
      .replace(/<\s*(script|iframe|object|embed|applet|base|meta|link|form|noscript)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
      .replace(/<\s*(script|iframe|object|embed|applet|base|meta|link|form|noscript)\b[^>]*\/?>/gi, "")
      .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
      .replace(/\s+(href|src|xlink:href|action|formaction|poster)\s*=\s*(?:"\s*(?:javascript|vbscript|data:text\/html)[^"]*"|'\s*(?:javascript|vbscript|data:text\/html)[^']*')/gi, "");
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(dirtyHtml, "text/html");
  const body = doc.body;
  if (!body) return "";

  const walk = (root: Element) => {
    const children = Array.from(root.children);
    for (const el of children) {
      const tag = el.tagName.toLowerCase();
      if (BLOCKED_TAGS.has(tag)) {
        el.remove();
        continue;
      }

      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        if (name.startsWith("on") || name === "srcdoc") {
          el.removeAttribute(attr.name);
          continue;
        }
        if (URL_ATTRS.has(name) && !isSafeUrl(attr.value)) {
          el.removeAttribute(attr.name);
        }
      }

      walk(el);
    }
  };

  walk(body);
  return body.innerHTML;
}
