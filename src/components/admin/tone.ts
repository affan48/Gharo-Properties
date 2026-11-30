/** Status → badge tone. Plain module (no "use client") so Server Components can call it. */
export type Tone = "green" | "amber" | "slate" | "blue" | "red";
export const statusTone = (s: string): Tone =>
  (({ published: "green", draft: "amber", archived: "slate", available: "green", "under-offer": "blue", sold: "slate", new: "amber", changed: "amber" }) as Record<string, Tone>)[s] ?? "slate";
