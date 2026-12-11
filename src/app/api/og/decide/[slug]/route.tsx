import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { getPublicCard } from "@/lib/quickDisputes/server";
import { getMessages } from "@/lib/i18n/getMessages";
import { createTranslator } from "@/lib/i18n/t";
import { normalizeLocale } from "@/lib/i18n/locales";
import { loadFont } from "@/lib/ogFont";
import { OG_PAGE, OG_TEXT, OG_TONE } from "@/lib/ogTheme";
import { verdictHeadline } from "@/app/decide/VerdictCard";

// The picture a shared «Дредді розсуди» verdict shows in messengers: the question and Dreddi's short answer.
export const runtime = "nodejs";

const SIZE = { width: 1200, height: 630 };
const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const locale = normalizeLocale(new URL(req.url).searchParams.get("locale")) ?? "uk";
  const t = createTranslator(locale, getMessages(locale));
  const card = await getPublicCard(slug);
  if (!card) return new Response("Not found", { status: 404 });

  const question = clip(card.question, 110);
  const answer = clip(card.verdict.short_answer, 160);
  // What the loser owes is the most shareable line: under the answer, once the verdict is final.
  const stakeLine =
    card.stake && card.stakeOutcome?.state === "lost"
      ? clip(
          t("decide.stake.lost", { nickname: card.stakeOutcome.loser === "A" ? card.nicknameA : card.nicknameB, stake: card.stake }),
          110
        )
      : null;
  const headline = verdictHeadline(card.verdict, { A: card.nicknameA, B: card.nicknameB }, t);
  const logo = await readFile(path.join(process.cwd(), "public", "dreddi-logo.svg"), "utf8");
  const logoSrc = `data:image/svg+xml;base64,${Buffer.from(logo).toString("base64")}`;
  const fonts = await Promise.all([loadFont(400), loadFont(600)])
    .then(([regular, bold]) => [
      { name: "Inter", data: regular, weight: 400 as const, style: "normal" as const },
      { name: "Inter", data: bold, weight: 600 as const, style: "normal" as const },
    ])
    .catch(() => undefined);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "60px 72px",
          fontFamily: "Inter",
          ...OG_PAGE,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logoSrc} width={60} height={60} alt="" />
            <span style={{ fontSize: 30, fontWeight: 600 }}>{t("decide.title")}</span>
          </div>
          <span style={{ fontSize: 24, color: OG_TEXT.muted }}>
            {card.nicknameA} · {card.nicknameB}
          </span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <span style={{ fontSize: question.length > 60 ? 44 : 54, fontWeight: 600, lineHeight: 1.15 }}>{question}</span>
          <span style={{ fontSize: 32, lineHeight: 1.3, color: OG_TEXT.body }}>{answer}</span>
          {stakeLine && <span style={{ fontSize: 28, fontWeight: 600, color: OG_TONE.violet.fg }}>{stakeLine}</span>}
        </div>
        <div style={{ display: "flex" }}>
          <span
            style={{
              display: "flex",
              padding: "10px 22px",
              borderRadius: 14,
              fontSize: 26,
              fontWeight: 600,
              background: OG_TONE.green.bg,
              color: OG_TONE.green.fg,
              border: `2px solid ${OG_TONE.green.border}`,
            }}
          >
            {headline}
          </span>
        </div>
      </div>
    ),
    {
      ...SIZE,
      fonts,
      headers: { "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=86400" },
    }
  );
}
