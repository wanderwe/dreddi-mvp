"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ArrowDown, ArrowLeft, ArrowUp, Volume2, VolumeX, X } from "lucide-react";
import { DreddiLogoMark } from "@/app/components/DreddiLogo";
import { LocalizedLink } from "@/app/components/LocalizedLink";
import { Tooltip } from "@/app/components/ui/Tooltip";
import { useSignedIn } from "@/app/decide/shared";
import { funnelRef, track, visitorId } from "@/lib/events/client";
import { useLocale, useT } from "@/lib/i18n/I18nProvider";
import { COURT_CASES, isAnnounced, verdictWhen, type CourtCase, type CourtSide, type CourtState } from "@/lib/court/cases";
import { CourtScene, type GavelState, type HallLayout } from "./CourtScene";
import "./court.css";

// The courtroom: the doors, both sides' speeches one by one, then a vote. The next case is a swipe up away, as in
// a feed, without the doors. The ruling opens by itself at the case's verdictAt: jurors see it at once, a newcomer may hear both sides and vote first (not counted).

const PANEL = 188;
const MIN_HEIGHT = 770;
const COLOR = { A: "#5fe0ae", B: "#7cb5ff" } as const;
const SIDES = ["A", "B"] as const;
// The next case follows the finger and the two halls pass as frames of one strip, with a gap between them.
const SLIDE = 420;
const GAP = 16;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Phase = "door" | "enter" | "order" | "intro" | "hear" | "vote" | "sent" | "strike" | "ruling";

// The time of the announcement passes while the page is open: it asks again then. Longer waits do not fit a timer.
const MAX_WAIT = 24 * 60 * 60 * 1000;
// Locally «/court?ruling=4-7» opens the ruling with made-up votes; the server ignores it anywhere else.
const rulingParam = () => {
  const sample = process.env.NODE_ENV === "development" ? new URLSearchParams(window.location.search).get("ruling") : null;
  return sample ? `&ruling=${sample}` : "";
};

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

// One sound for the whole visit: turned off in one case, it stays off in the next.
function useCourtSound() {
  const [on, setOn] = useState(true);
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
  const toggle = () => {
    soundOn.current = !on;
    setOn(!on);
  };
  return { on, toggle, tone };
}

const NOTHING: CourtState = { mine: null, late: false, viewers: null, voted: null, ruling: null };

export function CourtHall() {
  const lang = useLocale() === "en" ? "en" : "uk";
  const cases = COURT_CASES[lang];
  const signedIn = useSignedIn();
  const [index, setIndex] = useState(0);
  // Only the very first case stands behind the doors.
  const [moved, setMoved] = useState(false);
  // The neighbour on its way in, there only while the strip moves.
  const [peek, setPeek] = useState<1 | -1 | null>(null);
  const strip = useRef<HTMLDivElement | null>(null);
  const sliding = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Kept here, not in the case, so that the answer to a vote is still there after a look at the other case.
  const [courts, setCourts] = useState<Record<string, CourtState>>({});
  const sound = useCourtSound();
  const keep = useCallback((id: string, state: CourtState) => setCourts((now) => ({ ...now, [id]: { ...state, mine: state.mine ?? now[id]?.mine ?? null } })), []);

  useEffect(() => {
    if (signedIn !== null) track("vote_view", `court-${lang}-${funnelRef(signedIn)}`.slice(0, 64));
  }, [signedIn, lang]);

  useEffect(() => {
    const visitor = visitorId();
    const load = ({ id }: CourtCase) =>
      void fetch(`/api/court?case=${id}${visitor ? `&visitor=${visitor}` : ""}${rulingParam()}`)
        .then((res) => (res.ok ? (res.json() as Promise<CourtState>) : null))
        .then((state) => state && keep(id, state))
        .catch(() => undefined);
    const timers = cases.map((item) => {
      load(item);
      const left = Date.parse(item.verdictAt) - Date.now();
      return left > 0 && left <= MAX_WAIT ? setTimeout(() => load(item), left + 2000) : undefined;
    });
    return () => timers.forEach(clearTimeout);
  }, [cases, keep]);

  // The page under the hall must not scroll.
  useEffect(() => {
    const { overflow } = document.documentElement.style;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = overflow;
      if (sliding.current) clearTimeout(sliding.current);
    };
  }, []);

  // The new case has become the current one: the strip starts from zero again, before the browser paints.
  useLayoutEffect(() => {
    if (strip.current) strip.current.style.cssText = "";
  }, [index]);

  const slide = (to: string, done: () => void) => {
    const el = strip.current;
    if (!el) return;
    const ms = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : SLIDE;
    void el.offsetHeight;
    el.style.transition = `transform ${ms}ms cubic-bezier(.3,.7,.2,1)`;
    el.style.transform = to;
    sliding.current = setTimeout(() => {
      sliding.current = null;
      done();
    }, ms);
  };

  const go = (by: 1 | -1) => {
    const next = cases[index + by];
    if (!next || sliding.current) return;
    track("vote_cta", `court-next-${next.id}`);
    flushSync(() => setPeek(by));
    slide(`translateY(calc(${-by} * (100% + ${GAP}px)))`, () => {
      setMoved(true);
      setIndex(index + by);
      setPeek(null);
    });
  };

  const drag = (dy: number) => {
    if (!strip.current || sliding.current) return;
    const by = dy < 0 ? 1 : -1;
    const there = Boolean(cases[index + by]);
    setPeek(there ? by : null);
    strip.current.style.transition = "none";
    // Past the last case the hall gives a little and comes back.
    strip.current.style.transform = `translateY(${there ? dy : dy * 0.2}px)`;
  };
  const drop = (dy: number) => {
    if (sliding.current) return;
    const by = dy < 0 ? 1 : -1;
    if (Math.abs(dy) > 70 && cases[index + by]) go(by);
    else
      slide("translateY(0)", () => {
        if (strip.current) strip.current.style.cssText = "";
        setPeek(null);
      });
  };

  return (
    <main className="court">
      <div ref={strip} className="strip">
        {cases.map((item, i) => {
          const current = i === index;
          if (!current && (peek === null || i !== index + peek)) return null;
          return (
            <div key={item.id} className="slot" style={{ top: `calc(${i - index} * (100% + ${GAP}px))` }} inert={!current}>
              <CourtHearing
                text={item}
                lang={lang}
                court={courts[item.id] ?? NOTHING}
                setCourt={(state) => keep(item.id, state)}
                inside={moved || !current}
                current={current}
                before={i > 0}
                more={i < cases.length - 1}
                go={go}
                drag={drag}
                drop={drop}
                sound={sound}
              />
            </div>
          );
        })}
      </div>
    </main>
  );
}

type HearingProps = {
  text: CourtCase;
  lang: "uk" | "en";
  court: CourtState;
  setCourt: (state: CourtState) => void;
  // Already past the doors: every case but the first one.
  inside: boolean;
  // Not the neighbour that is only passing by.
  current: boolean;
  before: boolean;
  more: boolean;
  go: (by: 1 | -1) => void;
  drag: (dy: number) => void;
  drop: (dy: number) => void;
  sound: ReturnType<typeof useCourtSound>;
};

function CourtHearing({ text, lang, court, setCourt, inside, current, before, more, go, drag, drop, sound: { on: sound, toggle: toggleSound, tone } }: HearingProps) {
  const t = useT();
  const { names, speeches } = text;

  const viewRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState(() => fit(390, MIN_HEIGHT));
  const [phase, setPhase] = useState<Phase>(inside ? "intro" : "door");
  const [doors, setDoors] = useState(!inside);
  const [lit, setLit] = useState(inside);
  const [seated, setSeated] = useState(inside);
  const [gavel, setGavel] = useState<GavelState>("");
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(-1);
  const [choice, setChoice] = useState<CourtSide | null>(null);
  const [busy, setBusy] = useState(false);
  const [wanted, setWanted] = useState(false);
  const [transcript, setTranscript] = useState(false);
  const [failed, setFailed] = useState(false);

  // The first case counts its viewer when the doors open.
  useEffect(() => {
    if (inside && current) countViewer(text.id);
  }, [inside, current, text.id]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const measure = () => setSize(fit(view.clientWidth, view.clientHeight));
    const observer = new ResizeObserver(measure);
    observer.observe(view);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!transcript) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setTranscript(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [transcript]);

  const strike = async (times: number) => {
    for (let i = 0; i < times; i++) {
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
  };

  // Three strikes, the winning side in gold, then the paper.
  const announced = useRef(false);
  const announce = async () => {
    announced.current = true;
    setPhase("strike");
    track("vote_seen", `court-verdict-${text.id}`);
    await pause(500);
    await strike(3);
    await pause(1600);
    setPhase("ruling");
  };

  // The verdict closed and opened again: the paper at once, the gavel fell already.
  const showRuling = () => (announced.current ? setPhase("ruling") : void announce());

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
      if (court.ruling) await announce();
      else setPhase("intro");
      return;
    }
    tone(90, 0.3, 0.6);
    await pause(1000);
    await strike(2);
    // The call to order stays until the juror takes the seat: people read the case above first, each at their own pace.
    setPhase("order");
  };

  const sit = async () => {
    setPhase("enter");
    setSeated(true);
    tone(120, 0.2, 0.3);
    await pause(700);
    setPhase("intro");
  };

  const hear = (index: number) => {
    setStep(index);
    setReached((now) => Math.max(now, index));
    setPhase("hear");
    tone(speeches[index].side === "A" ? 300 : 200, 0.1, 0.12, "sine");
  };

  const toVote = () => {
    setReached(speeches.length);
    setPhase("vote");
    // Tells people who left during the speeches from those who heard both sides and did not vote.
    track("vote_seen", `court-ballot-${text.id}`);
  };

  // Back to what was said before, and forward again but only as far as already heard: -1 is Dreddi's opening words,
  // then the speeches, then the vote.
  const place = phase === "intro" ? -1 : phase === "hear" ? step : phase === "vote" ? speeches.length : null;
  const turn = (by: 1 | -1) => {
    if (place === null || busy || transcript || court.mine) return;
    const next = place + by;
    if (next < -1 || next > reached) return;
    if (next === -1) setPhase("intro");
    else if (next === speeches.length) setPhase("vote");
    else hear(next);
  };
  const canLeaf = ["order", "intro", "hear", "vote", "sent"].includes(phase) && !busy && !transcript;
  // To another case, but never in the middle of the doors, the gavel or a vote being saved.
  const leaf = (by: 1 | -1) => {
    if (canLeaf) go(by);
  };
  useEffect(() => {
    if (!current) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") turn(-1);
      if (event.key === "ArrowRight") turn(1);
      if (phase === "ruling") {
        // The verdict covers the hall: close it first, the arrows only scroll it.
        if (event.key === "Escape" && !transcript) setPhase("intro");
        return;
      }
      if (event.key === "ArrowDown") leaf(1);
      if (event.key === "ArrowUp") leaf(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const touch = useRef<{ x: number; y: number; dragging: boolean } | null>(null);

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
      ? await fetch(`/api/court?${rulingParam()}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ case: text.id, side: choice, visitor }),
        }).catch(() => null)
      : null;
    setBusy(false);
    if (!res?.ok) {
      track("vote_error", res ? String(res.status) : "network");
      setFailed(true);
      return;
    }
    track("vote_cast", text.id);
    const state = (await res.json()) as CourtState;
    setCourt(state);
    tone(150, 0.2, 0.4);
    if (state.ruling) await announce();
    else setPhase("sent");
  };

  // Someone who voted before finds the hall open and the vote counted, not a second ballot.
  const sent = phase === "sent" || ((phase === "enter" || phase === "intro") && court.mine !== null);
  const speech = phase === "hear" ? speeches[step] : null;
  const { ruling } = court;
  const struck = phase === "strike" || phase === "ruling";
  const last = step === speeches.length - 1;

  const outcome = (winner: CourtSide | null) => (winner ? t("court.closer", { name: names[winner] }) : t("court.even"));
  let tag = t("court.judge");
  let color: string = COLOR.A;
  let line = t("court.order");
  let actions: ReactNode = null;
  if (sent) {
    // A jury for one's own dispute does not exist yet: the button measures who wants it and then says so, instead of
    // leading to the form, where people looked for jurors and found none.
    line = wanted ? t("court.wanted") : t("court.counted", { when: verdictWhen(lang, text.verdictAt) });
  }
  if (sent || struck) {
    actions = (
      <>
        {!more && (
          <LocalizedLink href="/vote?from=court" onClick={() => track("vote_cta", `court-more-${lang}`)} className="btn quiet slim">
            {t("court.more")}
          </LocalizedLink>
        )}
        {wanted ? (
          <LocalizedLink href="/decide/new" onClick={() => track("vote_cta", `court-${text.id}`)} className={`btn ${more ? "quiet slim" : ""}`}>
            {t("court.withDreddi")}
          </LocalizedLink>
        ) : (
          <button
            type="button"
            className={`btn ${more ? "quiet slim" : ""}`}
            onClick={() => {
              track("vote_cta", `court-want-${text.id}`);
              setWanted(true);
            }}
          >
            {t("court.want")}
          </button>
        )}
        {more && (
          <button type="button" className="btn" onClick={() => go(1)}>
            {t("court.next")}
          </button>
        )}
      </>
    );
  }
  if (struck) {
    actions = phase === "ruling" ? actions : null;
    if (ruling) line = outcome(ruling.winner);
  } else if (sent) {
    // The announcement came while the page was open.
    if (ruling) {
      line = t("court.titleRuled");
      actions = (
        <>
          <button type="button" className={`btn ${more ? "quiet" : ""}`} onClick={showRuling}>
            {t("court.skip")}
          </button>
          {more && (
            <button type="button" className="btn" onClick={() => go(1)}>
              {t("court.next")}
            </button>
          )}
        </>
      );
    }
  } else if (phase === "order") {
    actions = (
      <button type="button" className="btn" onClick={() => void sit()}>
        {t("court.sit")}
      </button>
    );
  } else if (phase === "intro") {
    line = t(ruling || isAnnounced(text) ? "court.ruled" : text.juryOnly ? "court.introJury" : "court.intro");
    actions = (
      <>
        {ruling && (
          <button type="button" className="btn quiet" onClick={showRuling}>
            {t("court.skip")}
          </button>
        )}
        <button type="button" className="btn" onClick={() => hear(0)}>
          {t("court.hear", { name: text.hear[speeches[0].side] })}
        </button>
      </>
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
    // After the vote the transcript link takes the room of the viewers.
    !sent && court.viewers !== null && t("court.viewers", { n: court.viewers }),
    court.voted !== null && t("court.voted", { n: court.voted }),
  ].filter(Boolean);
  // Not before the vote: there people hear the sides one by one, and «Послухати ще раз» plays them again.
  const transcriptLink = (
    <button type="button" className="again" onClick={() => setTranscript(true)}>
      {t("court.transcript")}
    </button>
  );
  const stage = { transform: `scale(${size.k}) translateX(-50%)` };
  const soundLabel = t(sound ? "court.soundOff" : "court.soundOn");
  // Before the doors open there is no hall to leave yet.
  const leaveLabel = t(phase === "door" ? "court.home" : "court.leave");
  const SoundIcon = sound ? Volume2 : VolumeX;

  return (
    <>
      <div
        ref={viewRef}
        className="view"
        onTouchStart={(event) => {
          const { clientX: x, clientY: y } = event.touches[0];
          // From the very edge the phone itself goes back a page.
          touch.current = event.touches.length === 1 && x > 24 && x < window.innerWidth - 24 ? { x, y, dragging: false } : null;
        }}
        onTouchMove={(event) => {
          const from = touch.current;
          if (!from) return;
          const dx = event.touches[0].clientX - from.x;
          const dy = event.touches[0].clientY - from.y;
          if (!from.dragging && canLeaf && Math.abs(dy) > 10 && Math.abs(dy) > 1.5 * Math.abs(dx)) from.dragging = true;
          if (from.dragging) drag(dy);
        }}
        onTouchCancel={() => {
          if (touch.current?.dragging) drop(0);
          touch.current = null;
        }}
        onTouchEnd={(event) => {
          const from = touch.current;
          touch.current = null;
          if (!from) return;
          const dx = event.changedTouches[0].clientX - from.x;
          const dy = event.changedTouches[0].clientY - from.y;
          if (from.dragging) drop(dy);
          else if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) turn(dx > 0 ? -1 : 1);
        }}
      >
        <div className="stage" style={{ ...stage, height: size.h }}>
          <CourtScene
            at={size.at}
            names={names}
            lit={lit}
            seated={seated}
            talking={speech?.side ?? null}
            voting={phase === "vote"}
            choice={phase === "vote" ? choice : null}
            winner={struck && ruling ? ruling.winner : null}
            gavel={gavel}
            me={t("court.me")}
            onPick={pick}
          />
          {!doors && phase !== "ruling" && (
            <>
              <h1 className="question">{text.question}</h1>
              <section className="panel">
                <div className="panel-top">
                  <span className="tag" style={{ color }}>
                    {(phase === "hear" || phase === "vote") && (
                      <Tooltip label={t("court.back")} placement="top">
                        <button type="button" className="back" aria-label={t("court.back")} onClick={() => turn(-1)}>
                          <ArrowLeft className="h-4 w-4" aria-hidden />
                        </button>
                      </Tooltip>
                    )}
                    {tag}
                  </span>
                  {phase === "vote" ? (
                    <button type="button" className="again" onClick={() => hear(0)}>
                      {t("court.again")}
                    </button>
                  ) : (
                    counts.length > 0 && <span className="counts">{counts.join(" · ")}</span>
                  )}
                  {sent && transcriptLink}
                </div>
                <p className="line" aria-live="polite">
                  {line}
                </p>
                <div className={`actions ${sent ? "end" : ""}`}>{actions}</div>
              </section>
            </>
          )}
        </div>
        {phase !== "ruling" && (
          <div className="stage bar-stage" style={stage}>
            <div className="bar">
              <span>{t("arbitration.caseNumber", { number: text.number })}</span>
              <span className="bar-buttons">
                <Tooltip label={soundLabel}>
                  <button
                    type="button"
                    className="icon"
                    aria-label={soundLabel}
                    onClick={toggleSound}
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
        )}
      </div>
      {!doors && phase !== "ruling" && (before || more) && (
        <nav className="leafs" style={{ "--k": size.k } as CSSProperties}>
          <Tooltip label={t("court.previous")}>
            <button type="button" aria-label={t("court.previous")} disabled={!before || !canLeaf} onClick={() => leaf(-1)}>
              <ArrowUp className="h-5 w-5" aria-hidden />
            </button>
          </Tooltip>
          <Tooltip label={t("court.next")}>
            <button type="button" aria-label={t("court.next")} disabled={!more || !canLeaf} onClick={() => leaf(1)}>
              <ArrowDown className="h-5 w-5" aria-hidden />
            </button>
          </Tooltip>
        </nav>
      )}
      {phase === "ruling" && ruling && (
        <div className="ruling full" role="dialog" aria-modal="true" aria-label={t("court.ruling")}>
          <article className="paper">
            <div className="paper-head">
              <span>{t("court.ruling")}</span>
              <span className="paper-links">
                {transcriptLink}
                <Tooltip label={t("court.toHall")}>
                  <button type="button" className="icon" aria-label={t("court.toHall")} onClick={() => setPhase("intro")}>
                    <X className="h-5 w-5" aria-hidden />
                  </button>
                </Tooltip>
              </span>
            </div>
            <p className="paper-question">{text.question}</p>
            <h2>{outcome(ruling.winner)}</h2>
            <div className="tally" aria-hidden>
              {SIDES.filter((side) => ruling.split[side] > 0).map((side) => (
                <i key={side} style={{ "--c": COLOR[side], flex: ruling.split[side] } as CSSProperties} />
              ))}
            </div>
            <p className="legend">
              {SIDES.map((side) => (
                <span key={side}>
                  <b style={{ "--c": COLOR[side] } as CSSProperties}>{names[side]}</b> {ruling.split[side]}
                </span>
              ))}
            </p>
            <p className="note">{t(!ruling.dreddi ? "court.juryVotes" : ruling.tie ? "court.tie" : "court.votes")}</p>
            {court.mine && (
              <p className="note">
                {ruling.winner ? t(court.mine === ruling.winner ? "court.with" : "court.against", { name: names[court.mine] }) : `${t("court.yourVote")}: ${names[court.mine]}.`}{" "}
                {court.late && t("court.late")}
              </p>
            )}
            <div className="reason">
              <b>{ruling.dreddi ? t("court.dreddiVote", { name: names[ruling.dreddi] }) : t("court.noVote")}</b>
              <p>{ruling.why}</p>
              <p>{ruling.nuance}</p>
            </div>
            {wanted && <p className="wanted">{t("court.wanted")}</p>}
            <div className="actions end">{actions}</div>
          </article>
        </div>
      )}
      {transcript && (
        <div className="ruling over" role="dialog" aria-modal="true" aria-label={t("court.transcript")} onClick={() => setTranscript(false)}>
          <article className="paper plain" onClick={(event) => event.stopPropagation()}>
            <h2>{t("court.transcript")}</h2>
            <p className="paper-question">{text.question}</p>
            <dl>
              {speeches.map((item, i) => (
                <div key={i} className={item.side} style={{ "--c": COLOR[item.side] } as CSSProperties}>
                  <dt>{names[item.side]}</dt>
                  <dd>{item.text}</dd>
                </div>
              ))}
            </dl>
            <div className="actions">
              <button type="button" className="btn quiet" autoFocus onClick={() => setTranscript(false)}>
                {t("court.close")}
              </button>
            </div>
          </article>
        </div>
      )}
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
    </>
  );
}
