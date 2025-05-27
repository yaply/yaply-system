import DOMPurify from "dompurify";

// This function should only run on the client
export function sanitizeComment(rawHtml: string): string {
  if (typeof window === 'undefined') return rawHtml; // Return rawHtml or an empty string for SSR, but ensure it's handled

  const purify = DOMPurify(window);

  // The user link replacement should ideally happen *after* sanitization if /u/ is user-generated,
  // or ensure the replacement doesn't introduce XSS vulnerabilities.
  // For now, keeping your order:
  const replaced = rawHtml.replace(/\/u\//g, `${process.env.NEXT_PUBLIC_LANDING_PAGE_URL}/user/`);

  return purify.sanitize(replaced, {
    // Add all tags you want to allow from Markdown processing + your custom tag
    ALLOWED_TAGS: [
      "a", 
      "p", 
      "strong", 
      "em", 
      "ul", 
      "ol", 
      "li", 
      "blockquote", 
      "code", 
      "pre", // Often used for code blocks
      "hr", 
      "br", // Line breaks
      "span", // Often used by Markdown processors or for styling
      "div",  // Sometimes used for structure
      "inline-spoiler",
      "custom-underline" // Your custom tag
    ],
    ALLOWED_ATTR: [
      "href", 
      "target", 
      "rel", 
      "class", 
      "id", // Often useful
      "title", // For your spoiler
      "style" // If your inline-spoiler component relies on inline styles passed as props (though it seems to use classes primarily)
    ], 
    FORBID_TAGS: ["script"], // "style" tag might be needed if you allow inline style attributes and want to forbid <style> blocks
    // ADD_ATTR: ["rel"], // This is redundant if "rel" is already in ALLOWED_ATTR
  });
}