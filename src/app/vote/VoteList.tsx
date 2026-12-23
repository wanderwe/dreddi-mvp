"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Scale, Share2, Target } from "lucide-react";
import { LocalizedLink } from "@/app/components/LocalizedLink";
import { actionRowClass, primaryButtonClass, secondaryButtonClass, useSignedIn } from "@/app/decide/shared";
import { Tooltip } from "@/app/components/ui/Tooltip";
import { VerdictCard } from "@/app/decide/VerdictCard";
import { funnelRef, track, visitorId } from "@/lib/events/client";
import { courtInvite } from "@/lib/court/visited";
import { useLocale, useT } from "@/lib/i18n/I18nProvider";
import { localizePath } from "@/lib/i18n/routing";
import type { VoteCase, VoteSide } from "@/lib/vote/cases";
import type { CaseTally } from "@/lib/vote/server";

// «Хто правий? Голосуй» as a deck: one dispute at a time, the next ones peeking behind. A vote is a tap on
// a position itself. After it: how others voted, whether Dreddi agrees, and the score «Збіг з Дредді».
// Swipe or the arrow keys move between disputes; the deck opens on the first one not voted yet.

const SIDES = ["A", "B"] as const;
// The same colors as in the reels: the first side amber, the second sky.
const SIDE_COLOR = { A: "bg-amber-400", B: "bg-sky-400", both: "bg-tone-400" } as const;

// Dreddi picked a side (or «both»): only then a vote can match him.
const dreddiSide = (item: VoteCase): VoteSide | null =>
  item.verdict.winner === "A" || item.verdict.winner === "B" || item.verdict.winner === "both" ? item.verdict.winner : null;

export function VoteList({ cases }: { cases: VoteCase[] }) {
  const t = useT();
  const [tallies, setTallies] = useState<Record<string, CaseTally>>({});
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [full, setFull] = useState(false);
  const [busy, setBusy] = useState(false);
  const touchX = useRef<number | null>(null);
  const deckRef = useRef<HTMLDivElement | null>(null);
  const lang = cases[0]?.lang ?? "uk";
  const done = index >= cases.length;
  const item = done ? null : cases[index];

  // After the last dispute: the courtroom, unless this browser has been there.
  const [invite, setInvite] = useState<ReturnType<typeof courtInvite>>(null);
  useEffect(() => setInvite(courtInvite(lang === "en" ? "en" : "uk")), [lang]);

  const signedIn = useSignedIn();
  // Who came (a network from a reel, direct, signed in), once it is known whether they are signed in.
  useEffect(() => {
    if (signedIn === null) return;
    // From our own link on the home page, in the courtroom or the dispute form («?from=home», «?from=court», «?from=form») or a shared dispute («?from=share»), else who came: a network from a reel, direct, signed in.
    const from = new URLSearchParams(window.location.search).get("from");
    track("vote_view", from === "home" || from === "court" || from === "form" || from === "share" ? from : funnelRef(signedIn));
  }, [signedIn]);

  // Each card shown, once the deck knows where to start: votes against views tell which disputes are skipped.
  useEffect(() => {
    if (loaded && item) track("vote_seen", item.id);
  }, [loaded, item]);

  useEffect(() => {
    const visitor = visitorId();
    void fetch(`/api/vote?lang=${lang}${visitor ? `&visitor=${visitor}` : ""}`)
      .then((res) => (res.ok ? res.json() : { tallies: [] }))
      .then((body: { tallies: CaseTally[] }) => {
        const byId = Object.fromEntries(body.tallies.map((row) => [row.id, row]));
        setTallies(byId);
        // A returning visitor starts where they stopped; the first dispute (a link's target) only if unvoted.
        const firstOpen = cases.findIndex((row) => !byId[row.id]?.mine);
        setIndex(firstOpen === -1 ? cases.length : firstOpen);
      })
      .catch(() => undefined)
      .finally(() => setLoaded(true));
  }, [lang, cases]);

  // The score counts only disputes where Dreddi took a side.
  const scored = cases.filter((row) => tallies[row.id]?.mine && dreddiSide(row));
  const matched = scored.filter((row) => tallies[row.id]?.mine === dreddiSide(row)).length;

  const go = (step: number) => {
    setFull(false);
    setIndex((value) => Math.max(0, Math.min(cases.length, value + step)));
    scrollToDeck.current = true;
  };

  // On a phone the answer pushes «Далі» far down, and the next card is often shorter: once it is drawn, bring
  // the deck's top into view (below the sticky header), measured on the new card, not the old one.
  const scrollToDeck = useRef(false);
  useEffect(() => {
    if (!scrollToDeck.current) return;
    scrollToDeck.current = false;
    const deck = deckRef.current;
    if (!deck) return;
    const top = deck.getBoundingClientRect().top;
    if (top < 80) window.scrollTo({ top: window.scrollY + top - 96, behavior: "smooth" });
  }, [index]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") go(1);
      if (event.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const vote = async (row: VoteCase, side: VoteSide) => {
    const visitor = visitorId();
    if (!visitor || busy || tallies[row.id]?.mine) return;
    setBusy(true);
    setTallies((prev) => ({ ...prev, [row.id]: { id: row.id, mine: side, total: (prev[row.id]?.total ?? 0) + 1, split: prev[row.id]?.split ?? null } }));
    track("vote_cast", row.id);
    const res = await fetch("/api/vote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ caseId: row.id, side, visitor }),
    }).catch(() => null);
    if (!res?.ok) track("vote_error", res ? String(res.status) : "network");
    if (res?.ok) {
      const next = (await res.json()) as CaseTally;
      // The vote cast here stays shown even if the server did not record it.
      setTallies((prev) => ({ ...prev, [row.id]: { ...next, mine: next.mine ?? side } }));
    }
    setBusy(false);
  };


  const scoreLine = scored.length > 0 && (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-tone-300">
      <Target className="h-3.5 w-3.5 text-accent-200" aria-hidden />
      {t("vote.score", { n: matched, total: scored.length })}
    </span>
  );

  return (
    <div
      ref={deckRef}
      className="space-y-4"
      onTouchStart={(event) => (touchX.current = event.touches[0]?.clientX ?? null)}
      onTouchEnd={(event) => {
        const start = touchX.current;
        const end = event.changedTouches[0]?.clientX;
        touchX.current = null;
        if (start === null || end === undefined || Math.abs(end - start) < 60) return;
        go(end < start ? 1 : -1);
      }}
    >
      {/* Progress: a dot per dispute, filled once voted, the current one wider. */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" aria-hidden>
          {cases.map((row, i) => (
            <span
              key={row.id}
              className={`h-1.5 rounded-full transition-all ${i === index ? "w-6 bg-accent-300" : "w-1.5"} ${
                i !== index ? (tallies[row.id]?.mine ? "bg-tone-300" : "bg-tone-white/20") : ""
              }`}
            />
          ))}
        </div>
        {scoreLine}
      </div>

      {/* The deck: the card, with the edges of the next two behind it. */}
      <div className="relative pt-3">
        {!done && index < cases.length - 1 && (
          <>
            <div className="absolute inset-x-6 top-0 h-6 rounded-3xl border border-tone-white/10 bg-tone-white/[0.02]" aria-hidden />
            <div className="absolute inset-x-3 top-1.5 h-6 rounded-3xl border border-tone-white/10 bg-tone-white/[0.04]" aria-hidden />
          </>
        )}
        <div
          key={item?.id ?? "done"}
          className={`decide-pop relative space-y-4 rounded-3xl border border-tone-white/15 bg-tone-950/90 p-4 sm:p-6 ${loaded ? "" : "opacity-0"}`}
        >
          {item ? (
            <Card
              item={item}
              tally={tallies[item.id]}
              full={full}
              busy={busy}
              onVote={(side) => void vote(item, side)}
              onFull={() => {
                track("vote_full", item.id);
                setFull(true);
              }}
              onNext={() => go(1)}
            />
          ) : (
            <div className="space-y-4 py-4 text-center">
              <Scale className="mx-auto h-10 w-10 text-accent-200" aria-hidden />
              <h2 className="text-2xl font-semibold text-tone-white">{t("vote.allDone")}</h2>
              {invite && <p className="text-balance text-tone-300">{t(invite === "verdict" ? "vote.courtRuled" : "vote.courtOpen")}</p>}
              <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row">
                {invite && (
                  <LocalizedLink href="/court" onClick={() => track("vote_cta", `to-court-${lang}`)} className={`${primaryButtonClass} w-full py-3 sm:w-auto`}>
                    {t(invite === "verdict" ? "vote.courtSee" : "vote.courtJoin")}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </LocalizedLink>
                )}
                <LocalizedLink
                  href="/decide/new"
                  onClick={() => track("vote_cta", "all_done")}
                  className={`${invite ? secondaryButtonClass : primaryButtonClass} w-full py-3 sm:w-auto`}
                >
                  <Scale className="h-4 w-4" aria-hidden />
                  {t("vote.cta")}
                </LocalizedLink>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between text-sm text-tone-400">
        <Tooltip label={t("vote.prev")} placement="top" disabled={index === 0} className={index === 0 ? "invisible" : ""}>
          <button type="button" aria-label={t("vote.prev")} onClick={() => go(-1)} className="inline-flex cursor-pointer items-center p-1 hover:text-tone-white">
            <ArrowLeft className="h-4 w-4" aria-hidden />
          </button>
        </Tooltip>
        {/* The last card is not a dispute: no «3 / 3» under it, the last dispute already said so. */}
        <span className={`tabular-nums ${done ? "invisible" : ""}`}>{Math.min(index + 1, cases.length)} / {cases.length}</span>
        <Tooltip label={t("vote.nextCase")} placement="top" disabled={done} className={done ? "invisible" : ""}>
          <button type="button" aria-label={t("vote.nextCase")} onClick={() => go(1)} className="inline-flex cursor-pointer items-center p-1 hover:text-tone-white">
            <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        </Tooltip>
      </div>
    </div>
  );
}

function Card({
  item,
  tally,
  full,
  busy,
  onVote,
  onFull,
  onNext,
}: {
  item: VoteCase;
  tally: CaseTally | undefined;
  full: boolean;
  busy: boolean;
  onVote: (side: VoteSide) => void;
  onFull: () => void;
  onNext: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const mine = tally?.mine ?? null;
  const names = { A: item.nicknameA, B: item.nicknameB };
  const label = (side: VoteSide) => (side === "both" ? t("vote.both") : names[side]);
  const dreddi = dreddiSide(item);
  // «1 голос, 4 голоси, 7 голосів»: the word follows the number, by the language's plural rules.
  const fewVotes = (count: number) => {
    const form = new Intl.PluralRules(locale === "en" ? "en" : "uk").select(count);
    const key = locale === "en" ? (form === "one" ? "one" : "other") : form === "one" || form === "few" ? form : "many";
    return t(`vote.fewVotes_${key}`, { count });
  };
  // The link opens this dispute first, and the text gives no verdict away: the friend votes before seeing it.
  const [copied, setCopied] = useState(false);
  const share = async () => {
    track("vote_cta", `share-${item.id}`);
    const url = `${window.location.origin}${localizePath(`/vote/${item.id}`, locale)}?from=share`;
    const text = `${item.question} ${t("vote.shareAsk")}`;
    if (navigator.share) {
      await navigator.share({ title: item.question, text, url }).catch(() => undefined);
      return;
    }
    const done = await navigator.clipboard.writeText(`${text} ${url}`).then(() => true, () => false);
    if (!done) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const chosen = (side: VoteSide) => (mine === side ? "ring-2 ring-accent-300" : mine ? "opacity-45" : "");

  return (
    <>
      <h2 className="text-xl font-semibold leading-snug text-tone-white sm:text-2xl">{item.question}</h2>

      {/* The positions are the buttons: tapping one is the vote. */}
      <div className="grid gap-3 sm:grid-cols-2">
        {SIDES.map((side) => (
          <button
            key={side}
            type="button"
            disabled={Boolean(mine) || busy}
            onClick={() => onVote(side)}
            className={`group space-y-2 rounded-2xl border border-tone-white/10 bg-tone-white/[0.04] p-4 text-left transition enabled:cursor-pointer enabled:hover:-translate-y-0.5 enabled:hover:border-accent-300/50 enabled:hover:bg-tone-white/[0.07] ${chosen(side)}`}
          >
            <span className={`block text-sm font-semibold ${side === "A" ? "text-amber-300" : "text-sky-300"}`}>{names[side]}</span>
            <span className="block text-sm leading-relaxed text-tone-100">{side === "A" ? item.positionA : item.positionB}</span>
          </button>
        ))}
      </div>
      <div className="flex justify-center">
        <button
          type="button"
          disabled={Boolean(mine) || busy}
          onClick={() => onVote("both")}
          className={`rounded-full border border-tone-white/15 px-5 py-1.5 text-sm font-medium text-tone-200 transition enabled:cursor-pointer enabled:hover:border-accent-300/50 enabled:hover:text-tone-white ${chosen("both")}`}
        >
          {t("vote.both")}
        </button>
      </div>

      {mine && (
        <div className="decide-pop space-y-4 border-t border-tone-white/10 pt-4">
          {tally?.split ? (
            <div className="space-y-1.5">
              <div className="flex h-2 overflow-hidden rounded-full bg-tone-white/10">
                {(["A", "B", "both"] as const).map((side) => (
                  <div key={side} className={`${SIDE_COLOR[side]} vote-grow h-full`} style={{ width: `${tally.split?.[side] ?? 0}%` }} />
                ))}
              </div>
              {/* Each name has the dot of its color in the bar, so the parts read without matching by eye. */}
              <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-tone-300">
                {(["A", "B", "both"] as const).map((side) => (
                  <span key={side} className="flex items-center gap-1.5">
                    <span className={`${SIDE_COLOR[side]} h-2 w-2 shrink-0 rounded-full`} aria-hidden />
                    {`${label(side)} ${tally.split?.[side] ?? 0}%`}
                  </span>
                ))}
              </p>
            </div>
          ) : (
            <p className="text-xs text-tone-400">{fewVotes(Math.max(tally?.total ?? 1, 1))}</p>
          )}

          <p className={`flex items-center gap-2 text-lg font-semibold ${dreddi && mine === dreddi ? "text-accent-200" : "text-tone-white"}`}>
            {dreddi && mine === dreddi && <Check className="h-5 w-5" aria-hidden />}
            {!dreddi ? t("vote.undecided") : mine === dreddi ? t("vote.agree") : t("vote.disagree")}
          </p>

          {full ? (
            <VerdictCard verdict={item.verdict} nicknames={names} t={t} />
          ) : (
            <div className="space-y-2">
              <p className="text-sm leading-relaxed text-tone-200">{item.verdict.short_answer}</p>
              <button type="button" onClick={onFull} className="cursor-pointer text-sm font-medium text-accent-200 hover:text-accent-100">
                {t("vote.fullVerdict")} →
              </button>
            </div>
          )}

          <div className={actionRowClass}>
            <button type="button" onClick={() => void share()} className={`${secondaryButtonClass} w-full py-3 sm:w-auto`}>
              {copied ? <Check className="h-4 w-4 text-accent-200" aria-hidden /> : <Share2 className="h-4 w-4" aria-hidden />}
              <span aria-live="polite">{copied ? t("decide.linkCopied") : t("vote.share")}</span>
            </button>
            <button type="button" onClick={onNext} className={`${primaryButtonClass} w-full py-3 sm:w-auto`}>
              {t("vote.next")}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
