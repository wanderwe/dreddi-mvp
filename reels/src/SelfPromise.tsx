import { AbsoluteFill, Audio, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, clamp, fade, fontFamily, Label, typed } from "./Reel";
import type { SelfPromiseReel } from "./promises";

// A 27-second vertical video about a promise to yourself, in the same style as the dispute reels:
// the January resolution, the public promise card, time passing, the report and Dreddi closing it, then dreddi.com.
// Same safe zones as Reel.tsx: clear of the top 220px, the bottom 300px and the right 140px.

const T = { card: 120, months: 345, report: 435, reply: 520, kept: 600, cta: 720 };
// The dreddi.com end card stays 5 s (from 2026-12-09; 3 s flew by too fast to read the address).
export const SELF_PROMISE_FRAMES = 870;

const TEXT = {
  en: {
    resolution: "New Year's resolution",
    toMyself: "Promise to myself",
    deadline: "Deadline",
    status: "Status",
    active: "Active",
    visibleTo: "Visible to",
    everyone: "Everyone",
    onlyMe: "Only me",
    seen: "Everyone can see it.",
    noQuit: "No quietly giving up.",
    months: ["Jan 1", "Jan 15", "Feb 1", "Feb 15", "Mar 1"],
    me: "Me",
    dreddi: "Dreddi",
    kept: "Kept",
    checked: "Checked by Dreddi",
    cta: "Make a promise you can't quietly drop",
  },
  uk: {
    resolution: "Новорічна обіцянка",
    toMyself: "Обіцянка собі",
    deadline: "Дедлайн",
    status: "Статус",
    active: "Активна",
    visibleTo: "Бачать",
    everyone: "Усі",
    onlyMe: "Тільки я",
    seen: "Це бачать усі.",
    noQuit: "Тихо злитися не вийде.",
    months: ["1 січ", "15 січ", "1 лют", "15 лют", "1 бер"],
    me: "Я",
    dreddi: "Дредді",
    kept: "Виконано",
    checked: "Перевірено Дредді",
    cta: "Обіцянка, від якої тихо не відмовишся",
  },
};

export const SelfPromise = (p: SelfPromiseReel) => {
  const frame = useCurrentFrame();
  const t = TEXT[p.lang ?? "en"];
  const MONTHS = t.months;
  const { fps } = useVideoConfig();
  const pop = (at: number) => spring({ frame: frame - at, fps, config: { damping: 14, mass: 0.6 } });

  const hook = fade(frame, -12, T.card + 6);
  const card = fade(frame, T.card, T.months + 6);
  const months = fade(frame, T.months, T.report + 6);
  const check = fade(frame, T.report, T.cta + 6);
  const cta = interpolate(frame, [T.cta, T.cta + 12], [0, 1], clamp);
  const month = MONTHS[Math.min(MONTHS.length - 1, Math.floor(((frame - T.months) / (T.report - T.months - 15)) * MONTHS.length))];
  const isPublic = frame >= T.card + 60;

  return (
    <AbsoluteFill style={{ background: C.bg, fontFamily, color: C.text }}>
      <AbsoluteFill style={{ background: `radial-gradient(900px 700px at 50% 30%, ${C.accent}22, transparent 70%)` }} />
      <Sounds />

      {/* What everyone says in January */}
      <AbsoluteFill style={{ opacity: hook, padding: "220px 140px 320px 80px", gap: 48, justifyContent: "center" }}>
        <Label color={C.accent}>{t.resolution}</Label>
        <div style={{ fontSize: 96, fontWeight: 800, lineHeight: 1.1, transform: `scale(${0.9 + 0.1 * pop(0)})`, transformOrigin: "left center" }}>
          {p.hook}
        </div>
        <div style={{ fontSize: 96, fontWeight: 800, color: C.a, opacity: pop(55), transform: `scale(${0.6 + 0.4 * pop(55)})`, transformOrigin: "left center" }}>
          {p.hookTail}
        </div>
      </AbsoluteFill>

      {/* The promise, written down and public */}
      <AbsoluteFill style={{ opacity: card, padding: "220px 140px 320px 80px", gap: 48, justifyContent: "center" }}>
        <Label color={C.accent}>{t.toMyself}</Label>
        <div
          style={{
            background: C.card,
            border: `3px solid ${C.line}`,
            borderLeft: `10px solid ${C.accent}`,
            borderRadius: 32,
            padding: "40px 44px",
            display: "flex",
            flexDirection: "column",
            gap: 26,
            opacity: pop(T.card),
            transform: `translateY(${(1 - pop(T.card)) * 120}px)`,
          }}
        >
          <div style={{ fontSize: 80, fontWeight: 800, lineHeight: 1.1 }}>{p.title}</div>
          <Row name={t.deadline} value={p.deadline} />
          <Row name={t.status} value={t.active} />
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <span style={{ fontSize: 42, color: C.muted, width: 230 }}>{t.visibleTo}</span>
            <span
              style={{
                fontSize: 42,
                fontWeight: 800,
                padding: "8px 24px",
                borderRadius: 999,
                color: isPublic ? C.bg : C.muted,
                background: isPublic ? C.accent : "transparent",
                border: `3px solid ${isPublic ? C.accent : C.line}`,
                transform: `scale(${isPublic ? 0.8 + 0.2 * pop(T.card + 60) : 1})`,
              }}
            >
              {isPublic ? t.everyone : t.onlyMe}
            </span>
          </div>
        </div>
        <div style={{ fontSize: 60, fontWeight: 600, lineHeight: 1.25, opacity: interpolate(frame, [T.card + 90, T.card + 105], [0, 1], clamp) }}>
          {t.seen} <span style={{ color: C.accent }}>{t.noQuit}</span>
        </div>
      </AbsoluteFill>

      {/* Time passes */}
      <AbsoluteFill style={{ opacity: months, alignItems: "center", justifyContent: "center", gap: 40, padding: "0 140px 200px 80px", textAlign: "center" }}>
        <div style={{ fontSize: 56, fontWeight: 600, color: C.muted }}>{p.title}</div>
        <div style={{ fontSize: 170, fontWeight: 800, letterSpacing: -4 }}>{month}</div>
        <div style={{ width: 640, height: 18, borderRadius: 9, background: C.line, overflow: "hidden" }}>
          <div
            style={{
              height: "100%",
              background: C.accent,
              width: `${interpolate(frame, [T.months + 5, T.report - 15], [0, 100], clamp)}%`,
            }}
          />
        </div>
      </AbsoluteFill>

      {/* The report and Dreddi closing the promise */}
      <AbsoluteFill style={{ opacity: check, padding: "220px 140px 320px 80px", gap: 40, justifyContent: "center" }}>
        <Label color={C.accent}>{p.deadline}</Label>
        <Bubble who={t.me} color={C.a} text={typed(p.report, frame, T.report + 12)} full={p.report} enter={pop(T.report)} />
        <Bubble who={t.dreddi} color={C.accent} text={typed(p.dreddi, frame, T.reply + 12)} full={p.dreddi} enter={pop(T.reply)} />
        <div style={{ display: "flex", alignItems: "center", gap: 28, marginTop: 20, opacity: pop(T.kept), transform: `scale(${0.5 + 0.5 * pop(T.kept)})`, transformOrigin: "left center" }}>
          <CheckMark size={130} />
          <div>
            <div style={{ fontSize: 104, fontWeight: 800, color: C.accent, lineHeight: 1 }}>{t.kept}</div>
            <div style={{ fontSize: 40, color: C.muted, marginTop: 10 }}>{t.checked} · {p.checkedOn}</div>
          </div>
        </div>
      </AbsoluteFill>

      {/* The call to action */}
      <AbsoluteFill style={{ opacity: cta, alignItems: "center", justifyContent: "center", gap: 56, padding: "0 140px 300px 80px", textAlign: "center" }}>
        <CheckMark size={220} />
        <div style={{ fontSize: 80, fontWeight: 800, lineHeight: 1.1 }}>{t.cta}</div>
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
          dreddi.com
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Sounds = () => {
  const at = (from: number, file: string, volume: number, frames?: number) => (
    <Sequence from={from} durationInFrames={frames} layout="none">
      <Audio src={staticFile(`sfx/${file}.wav`)} volume={volume} />
    </Sequence>
  );
  return (
    <>
      {at(55, "whoosh", 0.4)}
      {at(T.card, "whoosh", 0.5)}
      {at(T.months, "ticks", 0.55, T.report - T.months - 10)}
      {at(T.report, "whoosh", 0.5)}
      {at(T.reply, "whoosh", 0.5)}
      {at(T.kept, "gavel", 1)}
      {at(T.cta + 15, "chime", 0.45)}
    </>
  );
};

const Row = ({ name, value }: { name: string; value: string }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
    <span style={{ fontSize: 42, color: C.muted, width: 230 }}>{name}</span>
    <span style={{ fontSize: 46, fontWeight: 600 }}>{value}</span>
  </div>
);

const Bubble = (props: { who: string; color: string; text: string; full: string; enter: number }) => (
  <div
    style={{
      background: C.card,
      border: `3px solid ${C.line}`,
      borderLeft: `10px solid ${props.color}`,
      borderRadius: 32,
      padding: "30px 40px",
      opacity: props.enter,
      transform: `translateY(${(1 - props.enter) * 80}px)`,
    }}
  >
    <div style={{ fontSize: 40, fontWeight: 800, color: props.color, marginBottom: 12 }}>{props.who}</div>
    <div style={{ position: "relative", fontSize: 52, lineHeight: 1.3 }}>
      <span style={{ visibility: "hidden" }}>{props.full}</span>
      <span style={{ position: "absolute", inset: 0 }}>{props.text}</span>
    </div>
  </div>
);

const CheckMark = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none" stroke={C.accent} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round">
    <circle cx={50} cy={50} r={42} />
    <path d="M30 51 L44 65 L71 37" />
  </svg>
);
