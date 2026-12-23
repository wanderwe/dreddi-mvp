"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Volume2, VolumeX, X } from "lucide-react";
import { DreddiLogoMark } from "@/app/components/DreddiLogo";
import { LocalizedLink } from "@/app/components/LocalizedLink";
import { Tooltip } from "@/app/components/ui/Tooltip";
import { useSignedIn } from "@/app/decide/shared";
import { funnelRef, track, visitorId } from "@/lib/events/client";
import { useLocale, useT } from "@/lib/i18n/I18nProvider";
import { courtCaseFor, type CourtSide, type CourtState } from "@/lib/court/cases";
import { CourtScene, type GavelState, type HallLayout } from "./CourtScene";
import "./court.css";

// The courtroom for one case: the doors, both sides' speeches one by one, then a vote. The verdict is not
// built yet: the page promises it here once enough votes are in, so it must be added before the case is closed.

const PANEL = 188;
const MIN_HEIGHT = 770;
const COLOR = { A: "#5fe0ae", B: "#7cb5ff" } as const;
const SIDES = ["A", "B"] as const;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Phase = "door" | "enter" | "intro" | "hear" | "vote" | "sent";

// The scene is drawn for a 390 px wide stage and scaled to the screen; the gaps between its parts take the rest.
function fit(width: number, height: number) {
  const k = Math.min(width / 390, height / MIN_HEIGHT, 1.5);
  const h = height / k;
  const s = h - PANEL;
  const extra = s - 582;
  const at: HallLayout = { s, judge: -56 + extra * 0.6 + Math.max(0, 22 - extra * 0.4), parties: -64 + extra * 0.82, jury: s - 660 };
  return { k, h, at };
}

// Viewers are counted from vote_seen, so a browser sends it once, on entering the hall.
function countViewer(caseId: string) {
  const key = `dreddi_court_seen_${caseId}`;
  try {
    if (window.localStorage.getItem(key)) return;
    window.localStorage.setItem(key, "1");
    track("vote_seen", caseId);
  } catch {
    // Without storage every visit would count as a new viewer: not counted at all.
  }
}

export function CourtHall() {
  const t = useT();
  const locale = useLocale();
  const signedIn = useSignedIn();
  const lang = locale === "en" ? "en" : "uk";
  const text = courtCaseFor(lang);
  const { names, speeches } = text;

  const viewRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState(() => fit(390, MIN_HEIGHT));
  const [phase, setPhase] = useState<Phase>("door");
  const [doors, setDoors] = useState(true);
  const [lit, setLit] = useState(false);
  const [seated, setSeated] = useState(false);
  const [gavel, setGavel] = useState<GavelState>("");
  const [step, setStep] = useState(0);
  const [choice, setChoice] = useState<CourtSide | null>(null);
  const [busy, setBusy] = useState(false);
  const [wanted, setWanted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sound, setSound] = useState(true);
  const [court, setCourt] = useState<CourtState>({ mine: null, viewers: null, voted: null });

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const measure = () => setSize(fit(view.clientWidth, view.clientHeight));
    const observer = new ResizeObserver(measure);
    observer.observe(view);
    // The page under the hall must not scroll.
    const { overflow } = document.documentElement.style;
    document.documentElement.style.overflow = "hidden";
    return () => {
      observer.disconnect();
      document.documentElement.style.overflow = overflow;
    };
  }, []);

  useEffect(() => {
    if (signedIn !== null) track("vote_view", `court-${lang}-${funnelRef(signedIn)}`.slice(0, 64));
  }, [signedIn, lang]);

  useEffect(() => {
    const visitor = visitorId();
    void fetch(`/api/court?lang=${lang}${visitor ? `&visitor=${visitor}` : ""}`)
      .then((res) => (res.ok ? (res.json() as Promise<CourtState>) : null))
      .then((state) => state && setCourt((now) => ({ ...state, mine: now.mine ?? state.mine })))
      .catch(() => undefined);
  }, [lang]);

  const audio = useRef<AudioContext | null>(null);
  const soundOn = useRef(true);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      void audio.current?.close().catch(() => undefined);
      audio.current = null;
    };
  }, []);
  const tone = useCallback((freq: number, length: number, volume: number, type: OscillatorType = "triangle") => {
    if (!soundOn.current || !alive.current) return;
    try {
      const ctx = (audio.current ??= new AudioContext());
      void ctx.resume();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * 1.8, now);
      osc.frequency.exponentialRampToValueAtTime(freq, now + 0.04);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + length);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + length);
    } catch {
      // No sound is fine.
    }
  }, []);

  const enter = async () => {
    if (phase !== "door") return;
    setPhase("enter");
    countViewer(text.id);
    // Someone who has voted comes back to their seat: no call to order, no gavel, just how the case stands.
    const back = court.mine !== null;
    if (back) setSeated(true);
    tone(48, 1.4, 0.5, "sine");
    await pause(1500);
    setDoors(false);
    setLit(true);
    if (back) {
      setPhase("intro");
      return;
    }
    tone(90, 0.3, 0.6);
    await pause(700);
    setSeated(true);
    await pause(700);
    for (let i = 0; i < 2; i++) {
      setGavel("up");
      await pause(340);
      setGavel("hit");
      await pause(65);
      tone(70, 0.45, 0.9);
      tone(190, 0.09, 0.5, "square");
      await pause(200);
      setGavel("");
      await pause(140);
    }
    // Eyes are on the gavel while it strikes: time to read the call to order.
    await pause(1000);
    setPhase("intro");
  };

  const hear = (index: number) => {
    setStep(index);
    setPhase("hear");
    tone(speeches[index].side === "A" ? 300 : 200, 0.1, 0.12, "sine");
  };

  const toVote = () => {
    setPhase("vote");
    // Tells people who left during the speeches from those who heard both sides and did not vote.
    track("vote_seen", `court-ballot-${lang}`);
  };

  const pick = (side: CourtSide) => {
    if (phase !== "vote" || busy) return;
    setFailed(false);
    setChoice(side);
    tone(420, 0.12, 0.2, "sine");
  };

  const send = async () => {
    const visitor = visitorId();
    if (!choice || busy) return;
    setBusy(true);
    setFailed(false);
    const res = visitor
      ? await fetch("/api/court", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lang, side: choice, visitor }),
        }).catch(() => null)
      : null;
    setBusy(false);
    if (!res?.ok) {
      track("vote_error", res ? String(res.status) : "network");
      setFailed(true);
      return;
    }
    track("vote_cast", text.id);
    setCourt((await res.json()) as CourtState);
    tone(150, 0.2, 0.4);
    setPhase("sent");
  };

  // Someone who voted before finds the hall open and the vote counted, not a second ballot.
  const sent = phase === "sent" || ((phase === "enter" || phase === "intro") && court.mine !== null);
  const speech = phase === "hear" ? speeches[step] : null;
  const last = step === speeches.length - 1;

  let tag = t("court.judge");
  let color: string = COLOR.A;
  let line = t("court.order");
  let actions: ReactNode = null;
  if (sent) {
    // A jury for one's own dispute does not exist yet: the button measures who wants it and then says so, instead of
    // leading to the form, where people looked for jurors and found none.
    line = t(wanted ? "court.wanted" : "court.counted");
    actions = (
      <>
        <LocalizedLink href="/vote?from=court" onClick={() => track("vote_cta", `court-more-${lang}`)} className="btn quiet slim">
          {t("court.more")}
        </LocalizedLink>
        {wanted ? (
          <LocalizedLink href="/decide/new" onClick={() => track("vote_cta", `court-${text.id}`)} className="btn">
            {t("court.withDreddi")}
          </LocalizedLink>
        ) : (
          <button
            type="button"
            className="btn"
            onClick={() => {
              track("vote_cta", `court-want-${lang}`);
              setWanted(true);
            }}
          >
            {t("court.want")}
          </button>
        )}
      </>
    );
  } else if (phase === "intro") {
    line = t("court.intro");
    actions = (
      <button type="button" className="btn" onClick={() => hear(0)}>
        {t("court.hear", { name: text.hear[speeches[0].side] })}
      </button>
    );
  } else if (speech) {
    tag = names[speech.side];
    color = COLOR[speech.side];
    line = speech.text;
    actions = (
      <button type="button" className="btn" onClick={() => (last ? toVote() : hear(step + 1))}>
        {last ? t("court.toVote") : t("court.hear", { name: text.hear[speeches[step + 1].side] })}
      </button>
    );
  } else if (phase === "vote") {
    tag = t("court.yourVote");
    color = choice ? COLOR[choice] : "#fff";
    line = failed ? t("court.failed") : choice ? t("court.chosen", { name: names[choice] }) : t("court.ask");
    actions = (
      <>
        {SIDES.map((side) => (
          <button
            key={side}
            type="button"
            aria-pressed={choice === side}
            className={`btn pick quiet ${choice === side ? "on" : ""}`}
            style={{ "--c": COLOR[side] } as CSSProperties}
            onClick={() => pick(side)}
          >
            {names[side]}
          </button>
        ))}
        {choice && (
          <button type="button" className="btn" disabled={busy} onClick={() => void send()}>
            {t("court.send")}
          </button>
        )}
      </>
    );
  }

  const counts = [
    court.viewers !== null && t("court.viewers", { n: court.viewers }),
    court.voted !== null && t("court.voted", { n: court.voted }),
  ].filter(Boolean);
  const stage = { transform: `scale(${size.k}) translateX(-50%)` };
  const soundLabel = t(sound ? "court.soundOff" : "court.soundOn");
  // Before the doors open there is no hall to leave yet.
  const leaveLabel = t(phase === "door" ? "court.home" : "court.leave");
  const SoundIcon = sound ? Volume2 : VolumeX;

  return (
    <main className="court">
      <div ref={viewRef} className="view">
        <div className="stage" style={{ ...stage, height: size.h }}>
          <CourtScene
            at={size.at}
            names={names}
            lit={lit}
            seated={seated}
            talking={speech?.side ?? null}
            voting={phase === "vote"}
            choice={phase === "vote" ? choice : null}
            gavel={gavel}
            me={t("court.me")}
            onPick={pick}
          />
          {!doors && (
            <>
              <h1 className="question">{text.question}</h1>
              <section className="panel">
                <div className="panel-top">
                  <span className="tag" style={{ color }}>
                    {tag}
                  </span>
                  {phase === "vote" ? (
                    <button type="button" className="again" onClick={() => hear(0)}>
                      {t("court.again")}
                    </button>
                  ) : (
                    counts.length > 0 && <span className="counts">{counts.join(" · ")}</span>
                  )}
                </div>
                <p className="line" aria-live="polite">
                  {line}
                </p>
                <div className={`actions ${sent ? "end" : ""}`}>{actions}</div>
              </section>
            </>
          )}
        </div>
        <div className="stage bar-stage" style={stage}>
          <div className="bar">
            <span>{t("arbitration.caseNumber", { number: text.number })}</span>
            <span className="bar-buttons">
              <Tooltip label={soundLabel}>
                <button
                  type="button"
                  className="icon"
                  aria-label={soundLabel}
                  onClick={() => {
                    soundOn.current = !sound;
                    setSound(!sound);
                  }}
                >
                  <SoundIcon className="h-5 w-5" aria-hidden />
                </button>
              </Tooltip>
              <Tooltip label={leaveLabel}>
                <LocalizedLink href="/" className="icon" aria-label={leaveLabel}>
                  <X className="h-5 w-5" aria-hidden />
                </LocalizedLink>
              </Tooltip>
            </span>
          </div>
        </div>
      </div>
      {doors && (
        <div className={`doors ${phase === "door" ? "" : "open"}`}>
          <div className="leaf l" />
          <div className="leaf r" />
          <div className="summons">
            <DreddiLogoMark className="mx-auto h-[68px] w-[68px]" />
            <h2>{t("court.doorTitle")}</h2>
            <p>{text.question}</p>
            <button type="button" className="btn" onClick={() => void enter()}>
              {t("court.enter")}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
