import { loadFont } from "@remotion/google-fonts/Geist";
import { AbsoluteFill, Audio, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { ReelDispute } from "../disputes";

// A 27-second vertical video: question, both sides, Dreddi checking, the verdict, then dreddi.com.
// Content stays clear of the top 220px (profile name and music), the bottom 300px and the right 140px,
// where TikTok, Reels and Shorts draw their own interface. No logo header: the profile name is already there.

export const { fontFamily } = loadFont("normal", { weights: ["400", "600", "800"], subsets: ["latin", "cyrillic"] });

type Winner = "A" | "B" | "both" | "neither" | "undecidable";
export type ReelProps = ReelDispute & {
  verdict: { winner: Winner; short_answer: string; explanation: string };
};

export const C = {
  bg: "#070a10",
  card: "#0f1623",
  line: "#1e293b",
  text: "#f1f5f9",
  muted: "#94a3b8",
  accent: "#34d399",
  a: "#fbbf24",
  b: "#38bdf8",
};

// Timeline, in frames at 30 fps.
const T = { cardA: 45, cardB: 195, check: 345, verdict: 425, cta: 720 };
// The dreddi.com end card stays 5 s (from 2026-12-09; 3 s flew by too fast to read the address).
export const REEL_FRAMES = 870;
// The «vote» ending (from 2026-12-09): Dreddi weighs it, the gavel, a verdict card with its text hidden,
// then «А ти як думаєш?» and dreddi.com/vote for 5 s: the verdict is only on the site.
const VOTE_CTA = 485;
export const VOTE_REEL_FRAMES = VOTE_CTA + 150;

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const fade = (frame: number, from: number, to: number) => interpolate(frame, [from, from + 12, to - 10, to], [0, 1, 1, 0], clamp);

export const typed = (text: string, frame: number, start: number, cps = 32) =>
  text.slice(0, Math.max(0, Math.floor(((frame - start) / 30) * cps)));

// Keeps hyphenated words such as «хот-дог» on one line (a word joiner after the hyphen).
const keepHyphens = (text: string) => text.replace(/(\p{L})-(\p{L})/gu, "$1-\u2060$2");

const firstSentence = (text: string) => text.split(/(?<=[.!?]["”]?)\s+/)[0];

const TEXT = {
  en: {
    whosRight: "Who's right?",
    checking: "Dreddi is reaching a verdict",
    right: (name: string, _female?: boolean) => `${name} is right`,
    both: "Both have a point",
    neither: "Neither is right",
    undecidable: "No single right answer",
    cta: "Got a dispute?",
    ctaText: "Let Dreddi hear both sides and decide",
    voteAsk: "What do you think?",
    voteHint: "See Dreddi's verdict and everyone's votes",
    sealed: "The verdict is in",
    fullHint: "Full verdict and everyone's votes",
  },
  uk: {
    whosRight: "Хто правий?",
    checking: "Дредді виносить вердикт",
    right: (name: string, female?: boolean) => `${name} ${female ? "права" : "правий"}`,
    both: "Обидва мають рацію",
    neither: "Ніхто не правий",
    undecidable: "Однозначної відповіді немає",
    cta: "Є суперечка?",
    ctaText: "Нехай Дредді вислухає обидві сторони і вирішить",
    voteAsk: "А ти як гадаєш?",
    voteHint: "Дивись вердикт Дредді та голоси інших",
    sealed: "Вердикт готовий",
    fullHint: "Повний вердикт і голоси інших",
  },
};

const verdictLabel = (p: ReelProps) => {
  const t = TEXT[p.lang ?? "en"];
  return {
    A: t.right(p.nicknameA, p.femaleA),
    B: t.right(p.nicknameB, p.femaleB),
    both: t.both,
    neither: t.neither,
    undecidable: t.undecidable,
  }[p.verdict.winner];
};

export const Reel = (raw: ReelProps) => {
  const p: ReelProps = {
    ...raw,
    question: keepHyphens(raw.question),
    positionA: keepHyphens(raw.positionA),
    positionB: keepHyphens(raw.positionB),
    verdict: { ...raw.verdict, short_answer: keepHyphens(raw.verdict.short_answer), explanation: keepHyphens(raw.verdict.explanation) },
  };
  const frame = useCurrentFrame();
  const t = TEXT[p.lang ?? "en"];
  const { fps } = useVideoConfig();
  const pop = (at: number) => spring({ frame: frame - at, fps, config: { damping: 14, mass: 0.6 } });

  const voteEnd = p.ending === "vote";
  // «full»: the verdict as usual, then the end card sends to dreddi.com/vote for the whole of it.
  const fullEnd = p.ending === "full";
  const debate = fade(frame, -12, T.check + 10);
  const checking = fade(frame, T.check, T.verdict + 6);
  const verdict = voteEnd ? 0 : fade(frame, T.verdict, T.cta + 6);
  const sealed = voteEnd ? fade(frame, T.verdict, VOTE_CTA + 6) : 0;
  const cta = voteEnd ? 0 : interpolate(frame, [T.cta, T.cta + 12], [0, 1], clamp);
  const voteCta = voteEnd ? interpolate(frame, [VOTE_CTA, VOTE_CTA + 12], [0, 1], clamp) : 0;

  const tilt = { A: -14, B: 14, both: 0, neither: 0, undecidable: 0 }[p.verdict.winner];
  const scaleTilt =
    frame < T.verdict
      ? Math.sin(frame / 5) * 8
      : interpolate(spring({ frame: frame - T.verdict, fps, config: { damping: 8 } }), [0, 1], [0, tilt]);

  return (
    <AbsoluteFill style={{ background: C.bg, fontFamily, color: C.text }}>
      <AbsoluteFill
        style={{ background: `radial-gradient(900px 700px at 50% 30%, ${C.accent}22, transparent 70%)` }}
      />
      <Sounds voteEnd={voteEnd} />

      {/* The question and both sides */}
      <AbsoluteFill style={{ opacity: debate, padding: "220px 140px 320px 80px", gap: 44, justifyContent: "center" }}>
        <Label color={C.accent}>{t.whosRight}</Label>
        <div style={{ fontSize: 80, fontWeight: 800, lineHeight: 1.12, transform: `scale(${0.9 + 0.1 * pop(0)})` }}>
          {p.question}
        </div>
        <Side
          name={p.nicknameA}
          color={C.a}
          text={typed(p.positionA, frame, T.cardA + 10)}
          full={p.positionA}
          enter={pop(T.cardA)}
          from={-1}
        />
        <Side
          name={p.nicknameB}
          color={C.b}
          text={typed(p.positionB, frame, T.cardB + 10)}
          full={p.positionB}
          enter={pop(T.cardB)}
          from={1}
        />
      </AbsoluteFill>

      {/* Dreddi checks */}
      <AbsoluteFill style={{ opacity: checking, alignItems: "center", justifyContent: "center", gap: 60, padding: "0 140px 200px 80px", textAlign: "center" }}>
        <Scales tilt={scaleTilt} size={420} />
        <div style={{ fontSize: 56, fontWeight: 600, color: C.muted }}>
          {t.checking}{".".repeat(1 + (Math.floor(frame / 8) % 3))}
        </div>
      </AbsoluteFill>

      {/* The verdict */}
      <AbsoluteFill style={{ opacity: verdict, padding: "220px 140px 320px 80px", gap: 40, justifyContent: "center" }}>
        <div style={{ fontSize: 46, fontWeight: 600, color: C.muted, lineHeight: 1.25 }}>{p.question}</div>
        <div style={{ display: "flex", justifyContent: "center", margin: "10px 0" }}>
          <Scales tilt={scaleTilt} size={340} />
        </div>
        <div
          style={{
            fontSize: 88,
            fontWeight: 800,
            color: C.accent,
            lineHeight: 1.05,
            transform: `scale(${0.6 + 0.4 * pop(T.verdict + 10)})`,
            transformOrigin: "left center",
          }}
        >
          {verdictLabel(p)}
        </div>
        <div style={{ fontSize: 56, fontWeight: 600, lineHeight: 1.25, opacity: interpolate(frame, [T.verdict + 30, T.verdict + 45], [0, 1], clamp) }}>
          {p.verdict.short_answer}
        </div>
        <div style={{ fontSize: 42, color: C.muted, lineHeight: 1.35, opacity: interpolate(frame, [T.verdict + 150, T.verdict + 165], [0, 1], clamp) }}>
          {firstSentence(p.verdict.explanation)}
        </div>
      </AbsoluteFill>

      {/* The call to action */}
      <AbsoluteFill style={{ opacity: cta, alignItems: "center", justifyContent: "center", gap: 56, padding: "0 140px 300px 80px", textAlign: "center" }}>
        <Scales tilt={0} size={260} />
        <div style={{ fontSize: 80, fontWeight: 800, lineHeight: 1.1 }}>{fullEnd ? t.voteAsk : t.cta}</div>
        {!fullEnd && <div style={{ fontSize: 52, color: C.muted, lineHeight: 1.3 }}>{t.ctaText}</div>}
        <div
          style={{
            fontSize: 64,
            fontWeight: 800,
            color: C.bg,
            background: C.accent,
            padding: "22px 56px",
            borderRadius: 28,
            transform: `scale(${pop(T.cta + 15)})`,
          }}
        >
          {fullEnd ? "dreddi.com/vote" : "dreddi.com"}
        </div>
        {fullEnd && <div style={{ fontSize: 52, color: C.muted, lineHeight: 1.3 }}>{t.fullHint}</div>}
      </AbsoluteFill>

      {/* The «vote» ending: the verdict card lands with the gavel, its text hidden */}
      {voteEnd && (
        <AbsoluteFill style={{ opacity: sealed, padding: "220px 140px 320px 80px", gap: 40, justifyContent: "center" }}>
          <Label color={C.accent}>{t.sealed}</Label>
          <div
            style={{
              background: C.card,
              border: `4px solid ${C.accent}`,
              borderRadius: 36,
              padding: "48px 44px",
              display: "flex",
              flexDirection: "column",
              gap: 28,
              transform: `scale(${0.6 + 0.4 * pop(T.verdict + 10)})`,
            }}
          >
            <Scales tilt={0} size={160} />
            {[100, 88, 94, 62].map((width, i) => (
              <div key={i} style={{ height: 34, width: `${width}%`, borderRadius: 17, background: C.line, filter: "blur(2px)" }} />
            ))}
          </div>
        </AbsoluteFill>
      )}

      {/* The «vote» ending: the question to the viewer and where the verdict and the votes are */}
      {voteEnd && (
        <AbsoluteFill style={{ opacity: voteCta, alignItems: "center", justifyContent: "center", gap: 56, padding: "0 140px 300px 80px", textAlign: "center" }}>
          <Scales tilt={Math.sin(frame / 5) * 8} size={260} />
          <div style={{ fontSize: 92, fontWeight: 800, lineHeight: 1.1 }}>{t.voteAsk}</div>
          <div
            style={{
              fontSize: 64,
              fontWeight: 800,
              color: C.bg,
              background: C.accent,
              padding: "22px 56px",
              borderRadius: 28,
              transform: `scale(${pop(VOTE_CTA + 15)})`,
            }}
          >
            dreddi.com/vote
          </div>
          <div style={{ fontSize: 52, color: C.muted, lineHeight: 1.3 }}>{t.voteHint}</div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

// Sound effects made by sfx.mjs, on the same timeline as the pictures. Music is added in the app when posting.
const Sounds = ({ voteEnd }: { voteEnd: boolean }) => {
  const at = (from: number, file: string, volume: number, frames?: number) => (
    <Sequence from={from} durationInFrames={frames} layout="none">
      <Audio src={staticFile(`sfx/${file}.wav`)} volume={volume} />
    </Sequence>
  );
  return (
    <>
      {at(T.cardA, "whoosh", 0.5)}
      {at(T.cardB, "whoosh", 0.5)}
      {at(T.check + 8, "ticks", 0.55, T.verdict - T.check - 2)}
      {at(T.verdict + 10, "gavel", 1)}
      {at((voteEnd ? VOTE_CTA : T.cta) + 15, "chime", 0.45)}
    </>
  );
};

export const Label = ({ color, children }: { color: string; children: string }) => (
  <div style={{ fontSize: 40, fontWeight: 800, color, textTransform: "uppercase", letterSpacing: 4 }}>{children}</div>
);

const Side = (props: { name: string; color: string; text: string; full: string; enter: number; from: -1 | 1 }) => (
  <div
    style={{
      background: C.card,
      border: `3px solid ${C.line}`,
      borderLeft: `10px solid ${props.color}`,
      borderRadius: 32,
      padding: "34px 40px",
      opacity: props.enter,
      transform: `translateX(${(1 - props.enter) * 300 * props.from}px)`,
    }}
  >
    <div style={{ fontSize: 42, fontWeight: 800, color: props.color, marginBottom: 14 }}>{props.name}</div>
    {/* The full text keeps the card's height while it is being typed. */}
    <div style={{ position: "relative", fontSize: 52, lineHeight: 1.3 }}>
      <span style={{ visibility: "hidden" }}>{props.full}</span>
      <span style={{ position: "absolute", inset: 0 }}>{props.text}</span>
    </div>
  </div>
);

// Simple balance scales; the beam tilts toward the side that is right.
const Scales = ({ tilt, size }: { tilt: number; size: number }) => {
  const r = (tilt * Math.PI) / 180;
  const half = 60;
  const left = { x: 100 - half * Math.cos(r), y: 50 - half * Math.sin(r) };
  const right = { x: 100 + half * Math.cos(r), y: 50 + half * Math.sin(r) };
  const pan = (x: number, y: number) => (
    <g>
      <line x1={x} y1={y} x2={x - 26} y2={y + 70} />
      <line x1={x} y1={y} x2={x + 26} y2={y + 70} />
      <path d={`M ${x - 34} ${y + 70} Q ${x} ${y + 104} ${x + 34} ${y + 70} Z`} fill={C.accent} />
    </g>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" fill="none" stroke={C.accent} strokeWidth={7} strokeLinecap="round">
      <line x1={100} y1={40} x2={100} y2={180} />
      <line x1={60} y1={182} x2={140} y2={182} />
      <circle cx={100} cy={34} r={9} fill={C.accent} />
      <line x1={left.x} y1={left.y} x2={right.x} y2={right.y} />
      {pan(left.x, left.y)}
      {pan(right.x, right.y)}
    </svg>
  );
};
