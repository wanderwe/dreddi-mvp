import { AbsoluteFill, Audio, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, clamp, fade, fontFamily, Label, typed } from "./Reel";
import type { FriendPromiseReel } from "./promises";

// A 27-second vertical video about a promise between two people, in the style of SelfPromise.tsx:
// his «I'll pay you back» sinks in the chat, I put it on Dreddi and he accepts, Dreddi reminds him the day before,
// he marks it done and I confirm (or, with outcomeCheck, Dreddi asks me at the deadline and I confirm), then
// dreddi.com. The other side confirms, not Dreddi. A group chat (chatTitle) shows its name and who wrote what.
// Same safe zones as Reel.tsx: clear of the top 220px, the bottom 300px and the right 140px.

const T = { promise: 8, noise: 80, sink: 160, card: 200, link: 245, accepted: 290, remind: 370, report: 480, reply: 558, kept: 625, cta: 720 };
// The dreddi.com end card stays 5 s (from 2026-12-09; 3 s flew by too fast to read the address).
export const FRIEND_PROMISE_FRAMES = 870;

const TEXT = {
  en: {
    sink: "Promises sink in chats",
    promisedBy: "Promised by",
    deadline: "Deadline",
    status: "Status",
    pending: "Pending acceptance",
    accepted: "Accepted by",
    linkSent: "Invite link sent",
    acceptedLine: "He accepted.",
    acceptedTail: "Now there's a deadline.",
    app: "Dreddi",
    now: "now",
    reminded: "Dreddi reminded him.",
    remindedTail: "You didn't have to.",
    me: "Me",
    kept: "Kept",
    confirmed: "Confirmed",
    cta: "Promises sink in chats. Not on Dreddi",
  },
  uk: {
    sink: "У чатах обіцянки тонуть",
    promisedBy: "Обіцяє",
    deadline: "Дедлайн",
    status: "Статус",
    pending: "Очікує прийняття",
    accepted: "Прийняв",
    linkSent: "Посилання надіслано",
    acceptedLine: "Він прийняв.",
    acceptedTail: "Тепер є дедлайн.",
    app: "Дредді",
    now: "зараз",
    reminded: "Дредді нагадав.",
    remindedTail: "Тобі не довелося.",
    me: "Я",
    kept: "Виконано",
    confirmed: "Підтверджено",
    cta: "У чатах обіцянки тонуть. У Дредді ні",
  },
};

export const FriendPromise = (p: FriendPromiseReel) => {
  const frame = useCurrentFrame();
  const t = TEXT[p.lang ?? "en"];
  const { fps } = useVideoConfig();
  const pop = (at: number) => spring({ frame: frame - at, fps, config: { damping: 14, mass: 0.6 } });

  const chat = fade(frame, -12, T.card + 6);
  const card = fade(frame, T.card, T.remind + 6);
  const remind = fade(frame, T.remind, T.report + 6);
  const done = fade(frame, T.report, T.cta + 6);
  const cta = interpolate(frame, [T.cta, T.cta + 12], [0, 1], clamp);
  const isAccepted = frame >= T.accepted;
  const link = interpolate(frame, [T.link, T.link + 10, T.accepted - 5, T.accepted + 5], [0, 1, 1, 0], clamp);
  const sink = interpolate(frame, [T.sink, T.sink + 12], [0, 1], clamp);

  return (
    <AbsoluteFill style={{ background: C.bg, fontFamily, color: C.text }}>
      <AbsoluteFill style={{ background: `radial-gradient(900px 700px at 50% 30%, ${C.accent}22, transparent 70%)` }} />
      <Sounds noise={p.chatNoise.length} />

      {/* His promise in the chat, buried by what comes after */}
      <AbsoluteFill style={{ opacity: chat }}>
        {p.chatTitle && (
          <div style={{ position: "absolute", top: 220, left: 80, right: 140, display: "flex", alignItems: "center", gap: 24, paddingBottom: 24, borderBottom: `3px solid ${C.line}` }}>
            <div style={{ width: 88, height: 88, borderRadius: 44, background: C.card, border: `3px solid ${C.line}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 48 }}>👥</div>
            <div>
              <div style={{ fontSize: 46, fontWeight: 800 }}>{p.chatTitle}</div>
              <div style={{ fontSize: 34, color: C.muted }}>{p.chatMembers}</div>
            </div>
          </div>
        )}
        <div
          style={{
            position: "absolute",
            top: p.chatTitle ? 360 : 220,
            bottom: 320,
            left: 80,
            right: 140,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            gap: 24,
          }}
        >
          <ChatBubble text={p.chatPromise} from={p.chatTitle ? p.friend : undefined} enter={pop(T.promise)} highlight />
          {p.chatNoise.map((m, i) =>
            frame >= T.noise + i * 12 ? <ChatBubble key={i} me={m.me} from={m.from} text={m.text} image={m.image} enter={pop(T.noise + i * 12)} /> : null,
          )}
        </div>
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: "0 140px 120px 80px", opacity: sink }}>
          <div
            style={{
              fontSize: 84,
              fontWeight: 800,
              lineHeight: 1.1,
              textAlign: "center",
              background: `${C.bg}ee`,
              padding: "40px 48px",
              borderRadius: 32,
              transform: `scale(${0.85 + 0.15 * pop(T.sink)})`,
            }}
          >
            {t.sink}
          </div>
        </AbsoluteFill>
      </AbsoluteFill>

      {/* I put it on Dreddi, he accepts */}
      <AbsoluteFill style={{ opacity: card, padding: "220px 140px 320px 80px", gap: 48, justifyContent: "center" }}>
        <Label color={C.accent}>Dreddi</Label>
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
          <Row name={t.promisedBy} value={p.friend} />
          <Row name={t.deadline} value={p.deadline} />
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <span style={{ fontSize: 42, color: C.muted, width: 230, flexShrink: 0 }}>{t.status}</span>
            <span
              style={{
                fontSize: 40,
                fontWeight: 800,
                padding: "8px 24px",
                borderRadius: 999,
                color: isAccepted ? C.bg : C.muted,
                background: isAccepted ? C.accent : "transparent",
                border: `3px solid ${isAccepted ? C.accent : C.line}`,
                transform: `scale(${isAccepted ? 0.8 + 0.2 * pop(T.accepted) : 1})`,
                transformOrigin: "left center",
                whiteSpace: "nowrap",
              }}
            >
              {isAccepted ? `${t.accepted} ${p.friend} ✓` : t.pending}
            </span>
          </div>
        </div>
        <div style={{ position: "relative", height: 160 }}>
          <div
            style={{
              position: "absolute",
              display: "flex",
              alignItems: "center",
              gap: 18,
              fontSize: 46,
              fontWeight: 600,
              color: C.b,
              opacity: link,
              transform: `translateX(${interpolate(frame, [T.link, T.accepted], [0, 260], clamp)}px)`,
            }}
          >
            <LinkIcon /> {t.linkSent}
          </div>
          <div style={{ position: "absolute", fontSize: 60, fontWeight: 600, lineHeight: 1.25, opacity: interpolate(frame, [T.accepted + 25, T.accepted + 40], [0, 1], clamp) }}>
            {t.acceptedLine} <span style={{ color: C.accent }}>{t.acceptedTail}</span>
          </div>
        </div>
      </AbsoluteFill>

      {/* Dreddi reminds him the day before */}
      <AbsoluteFill style={{ opacity: remind, padding: "220px 140px 320px 80px", gap: 48, justifyContent: "center" }}>
        <Label color={C.accent}>{p.dayBefore}</Label>
        <div
          style={{
            background: "#1c2433",
            borderRadius: 40,
            padding: "32px 36px",
            display: "flex",
            gap: 28,
            alignItems: "flex-start",
            boxShadow: "0 30px 80px #0008",
            opacity: pop(T.remind + 10),
            transform: `translateY(${(1 - pop(T.remind + 10)) * -160}px)`,
          }}
        >
          <div style={{ width: 96, height: 96, borderRadius: 24, background: C.accent, color: C.bg, fontSize: 60, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            D
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 38, color: C.muted }}>
              <span style={{ fontWeight: 800, color: C.text }}>{t.app}</span>
              <span>{t.now}</span>
            </div>
            <div style={{ fontSize: 48, lineHeight: 1.25, marginTop: 8 }}>{p.reminder}</div>
          </div>
        </div>
        <div style={{ fontSize: 60, fontWeight: 600, lineHeight: 1.25, opacity: interpolate(frame, [T.remind + 40, T.remind + 55], [0, 1], clamp) }}>
          {t.reminded} <span style={{ color: C.accent }}>{t.remindedTail}</span>
        </div>
      </AbsoluteFill>

      {/* He marks it done, I confirm */}
      <AbsoluteFill style={{ opacity: done, padding: "220px 140px 320px 80px", gap: 40, justifyContent: "center" }}>
        <Label color={C.accent}>{p.deadline}</Label>
        <Bubble who={p.friend} color={C.b} text={typed(p.report, frame, T.report + 12)} full={p.report} enter={pop(T.report)} />
        {p.outcomeCheck ? (
          <>
            {/* At the deadline Dreddi asks me, and I confirm on the promise page */}
            <Notice app={t.app} now={t.now} title={p.outcomeCheck.title} body={p.outcomeCheck.body} enter={pop(T.reply)} />
            <div
              style={{
                alignSelf: "flex-start",
                fontSize: 46,
                fontWeight: 800,
                color: C.bg,
                background: C.accent,
                padding: "22px 44px",
                borderRadius: 28,
                opacity: pop(T.reply + 20),
                transform: `scale(${frame >= T.kept - 14 && frame < T.kept - 4 ? 0.92 : 1})`,
              }}
            >
              {p.outcomeCheck.button}
            </div>
          </>
        ) : (
          <Bubble who={t.me} color={C.a} text={typed(p.reply, frame, T.reply + 12)} full={p.reply} enter={pop(T.reply)} />
        )}
        <div style={{ display: "flex", alignItems: "center", gap: 28, marginTop: 20, opacity: pop(T.kept), transform: `scale(${0.5 + 0.5 * pop(T.kept)})`, transformOrigin: "left center" }}>
          <CheckMark size={130} />
          <div>
            <div style={{ fontSize: 104, fontWeight: 800, color: C.accent, lineHeight: 1 }}>{t.kept}</div>
            <div style={{ fontSize: 40, color: C.muted, marginTop: 10 }}>{t.confirmed} · {p.reputation}</div>
          </div>
        </div>
      </AbsoluteFill>

      {/* The call to action */}
      <AbsoluteFill style={{ opacity: cta, alignItems: "center", justifyContent: "center", gap: 56, padding: "0 140px 300px 80px", textAlign: "center" }}>
        <CheckMark size={220} />
        <div style={{ fontSize: 80, fontWeight: 800, lineHeight: 1.1 }}>{t.cta}</div>
        <div style={{ fontSize: 64, fontWeight: 800, color: C.bg, background: C.accent, padding: "22px 56px", borderRadius: 28, transform: `scale(${pop(T.cta + 15)})` }}>
          dreddi.com
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Sounds = ({ noise }: { noise: number }) => {
  const at = (from: number, file: string, volume: number, frames?: number) => (
    <Sequence key={`${file}-${from}`} from={from} durationInFrames={frames} layout="none">
      <Audio src={staticFile(`sfx/${file}.wav`)} volume={volume} />
    </Sequence>
  );
  return (
    <>
      {at(T.promise, "whoosh", 0.35)}
      {Array.from({ length: noise }, (_, i) => at(T.noise + i * 12, "whoosh", 0.18, 10))}
      {at(T.card, "whoosh", 0.5)}
      {at(T.link, "whoosh", 0.4)}
      {at(T.accepted, "chime", 0.35)}
      {at(T.remind + 10, "chime", 0.5)}
      {at(T.report, "whoosh", 0.5)}
      {at(T.reply, "whoosh", 0.5)}
      {at(T.kept, "gavel", 1)}
      {at(T.cta + 15, "chime", 0.45)}
    </>
  );
};

const ChatBubble = (props: { text?: string; from?: string; image?: boolean | string; me?: boolean; enter: number; highlight?: boolean }) => (
  <div
    style={{
      alignSelf: props.me ? "flex-end" : "flex-start",
      maxWidth: "80%",
      flexShrink: 0,
      background: props.me ? "#1f3a5f" : C.card,
      border: `3px solid ${props.highlight ? C.a : C.line}`,
      borderRadius: 36,
      padding: props.image ? 0 : "26px 36px",
      fontSize: 50,
      lineHeight: 1.25,
      opacity: props.enter,
      transform: `translateY(${(1 - props.enter) * 60}px)`,
      overflow: "hidden",
    }}
  >
    {props.from && !props.me && (
      <div style={{ fontSize: 34, fontWeight: 700, color: C.b, padding: props.image ? "18px 28px 12px" : 0, marginBottom: props.image ? 0 : 6 }}>{props.from}</div>
    )}
    {typeof props.image === "string" ? (
      <Img src={staticFile(props.image)} style={{ width: 520, height: 360, objectFit: "cover", display: "block" }} />
    ) : props.image ? (
      <div style={{ width: 520, height: 360, background: `linear-gradient(135deg, #334155, #1e293b)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 120 }}>
        🖼️
      </div>
    ) : (
      props.text
    )}
  </div>
);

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

const LinkIcon = () => (
  <svg width={52} height={52} viewBox="0 0 24 24" fill="none" stroke={C.b} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
    <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
    <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
  </svg>
);

const CheckMark = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none" stroke={C.accent} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round">
    <circle cx={50} cy={50} r={42} />
    <path d="M30 51 L44 65 L71 37" />
  </svg>
);

// A phone notification from Dreddi, as in the reminder scene.
const Notice = (props: { app: string; now: string; title: string; body: string; enter: number }) => (
  <div
    style={{
      background: "#1c2433",
      borderRadius: 40,
      padding: "28px 32px",
      display: "flex",
      gap: 24,
      alignItems: "flex-start",
      boxShadow: "0 30px 80px #0008",
      opacity: props.enter,
      transform: `translateY(${(1 - props.enter) * -120}px)`,
    }}
  >
    <div style={{ width: 84, height: 84, borderRadius: 22, background: C.accent, color: C.bg, fontSize: 52, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      D
    </div>
    <div style={{ flex: 1 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 34, color: C.muted }}>
        <span style={{ fontWeight: 800, color: C.text }}>{props.app}</span>
        <span>{props.now}</span>
      </div>
      <div style={{ fontSize: 42, fontWeight: 700, marginTop: 6 }}>{props.title}</div>
      <div style={{ fontSize: 38, lineHeight: 1.25, marginTop: 4, color: C.text }}>{props.body}</div>
    </div>
  </div>
);
