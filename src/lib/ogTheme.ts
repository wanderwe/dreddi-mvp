// Colors of the share pictures (/api/og/*): the site's dark theme, near-black with its emerald and blue
// glows, so a link pasted in a messenger looks like the site it opens.

export const OG_PAGE = {
  color: "#f8fafc",
  backgroundColor: "#070a10",
  backgroundImage:
    "radial-gradient(circle at 12% 18%, rgba(16,185,129,0.22), transparent 45%), radial-gradient(circle at 92% 90%, rgba(59,130,246,0.18), transparent 50%)",
};

export const OG_TEXT = {
  body: "#cbd5e1",
  muted: "#94a3b8",
  faint: "#64748b",
  accent: "#6ee7b7",
};

// Pills and boxes: a tinted fill, the color for its text and a border.
export type OgTone = { bg: string; fg: string; border: string };
export const OG_TONE: Record<"green" | "red" | "violet" | "gold" | "neutral", OgTone> = {
  green: { bg: "rgba(16,185,129,0.14)", fg: "#6ee7b7", border: "rgba(110,231,183,0.45)" },
  red: { bg: "rgba(244,63,94,0.14)", fg: "#fda4af", border: "rgba(253,164,175,0.45)" },
  violet: { bg: "rgba(139,92,246,0.16)", fg: "#c4b5fd", border: "rgba(196,181,253,0.45)" },
  gold: { bg: "rgba(251,191,36,0.14)", fg: "#fde68a", border: "rgba(252,211,77,0.55)" },
  neutral: { bg: "rgba(255,255,255,0.05)", fg: "#e2e8f0", border: "rgba(255,255,255,0.12)" },
};
