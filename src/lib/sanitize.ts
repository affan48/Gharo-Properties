import "server-only";
import sanitizeHtml from "sanitize-html";

/**
 * Allow-list sanitiser for admin rich text (policy pages). Applied when content is saved AND when it is
 * rendered, so even content written directly into the database cannot inject scripts.
 * Allowed: h2, h3, p, br, strong/b, em/i, ul, ol, li, a[href] (http/https/mailto/tel and site-relative).
 */
export function sanitizeRichText(html: string) {
  return sanitizeHtml(String(html ?? ""), {
    allowedTags: ["h2", "h3", "p", "br", "strong", "b", "em", "i", "ul", "ol", "li", "a"],
    allowedAttributes: { a: ["href", "target", "rel"] },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesAppliedToAttributes: ["href"],
    allowProtocolRelative: false,
    disallowedTagsMode: "discard",
    // headings from pasted content collapse to the two allowed levels
    transformTags: {
      h1: "h2",
      h4: "h3",
      h5: "h3",
      h6: "h3",
      a: (tagName, attribs) => {
        const href = (attribs.href ?? "").trim();
        const external = /^https?:\/\//i.test(href);
        const out: sanitizeHtml.Attributes = external ? { href, target: "_blank", rel: "noopener noreferrer" } : { href };
        return { tagName, attribs: out };
      },
    },
    exclusiveFilter: (frame) => frame.tag === "a" && !frame.attribs.href,
  }).trim();
}
