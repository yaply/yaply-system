import DOMPurify from "dompurify";

export function sanitizeComment(content: string): string {
  return DOMPurify.sanitize(content, {
    ALLOWED_TAGS: ["a"],
    ALLOWED_ATTR: ["href", "target", "rel", "class"],
    FORBID_TAGS: ["img", "script", "style"],
    FORBID_ATTR: ["style", "onclick"],
    RETURN_DOM: false,
    RETURN_TRUSTED_TYPE: false,
    // Custom hook to filter <a> tags
    hook: {
      uponSanitizeElement(node, data) {
        if (data.tagName === "a") {
          const href = node.getAttribute("href") || "";
          if (!href.startsWith("/u/")) {
            node.remove(); // remove disallowed anchor
          }
        }
      }
    }
  });
}