"use client";

import { ChoiceToggle } from "@/app/components/ui/ChoiceToggle";
import { Tooltip } from "@/app/components/ui/Tooltip";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Info, Swords } from "lucide-react";
import { useLocale, useT } from "@/lib/i18n/I18nProvider";
import { localizePath } from "@/lib/i18n/routing";
import { LIMITS } from "@/lib/quickDisputes/state";
import { ChatForm } from "./ChatForm";
import { funnelRef, track } from "@/lib/events/client";
import {
  Bubble,
  IdentityChoice,
  NicknameTag,
  PageShell,
  StepsBar,
  decideFetch,
  inputClass,
  primaryButtonClass,
  useDraft,
  useDraftNickname,
  useMyName,
  useErrorText,
  useSignedIn,
  CharCount,
  tooLong,
  AllowanceNote,
  limitReached,
  MoreDisputesLink,
  useAllowance,
} from "../shared";

// «Хто правий?»: side A writes the question and their position as the first message of a chat, then
// sends the challenge. How to appear (signed in or a random nickname) is asked only on sending.
export default function NewQuickDisputePage() {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const signedIn = useSignedIn();
  const errorText = useErrorText();
  const { nickname, reroll } = useDraftNickname();
  const myName = useMyName(signedIn);
  const { draft, update, stash } = useDraft("new", { question: "", position: "", stake: "" });
  const [askIdentity, setAskIdentity] = useState(false);
  const allowance = useAllowance(signedIn);
  // A guest who already took part in a dispute signs in for the next one.
  const [mustSignIn, setMustSignIn] = useState(false);
  const signInOnly = !signedIn && (mustSignIn || Boolean(allowance?.limited && allowance.signInRequired));
  const [showStake, setShowStake] = useState(false);
  // Two people, or a whole chat; ?format=chat opens the second.
  const [format, setFormat] = useState<"duo" | "chat">("duo");
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("format") === "chat") setFormat("chat");
  }, []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // An example from the home page or a rematch arrives as ?q=.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) update({ question: q.slice(0, LIMITS.question) });
  }, [update]);

  // Funnel events: the form opened, something was typed, «Кинути виклик» pressed. Each once per visit.
  const funnelSent = useRef(new Set<string>());
  const funnel = (name: "dispute_form_open" | "dispute_form_start" | "dispute_form_submit") => {
    if (signedIn === null || funnelSent.current.has(name)) return;
    funnelSent.current.add(name);
    track(name, funnelRef(signedIn));
  };
  useEffect(() => {
    if (signedIn !== null) funnel("dispute_form_open");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);
  useEffect(() => {
    if (draft.question.trim() || draft.position.trim()) funnel("dispute_form_start");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.question, draft.position, signedIn]);

  const questionRef = useRef<HTMLInputElement>(null);
  const positionRef = useRef<HTMLTextAreaElement>(null);
  const overLimit =
    tooLong(draft.question, LIMITS.question) || tooLong(draft.stake, LIMITS.stake) || tooLong(draft.position, LIMITS.position);
  const ready = Boolean(draft.question.trim() && draft.position.trim()) && !overLimit;

  const create = async (asNickname: string | null) => {
    setBusy(true);
    setError(null);
    try {
      const res = await decideFetch("/api/decide", {
        method: "POST",
        body: JSON.stringify({
          lang: locale === "en" ? "en" : "uk",
          question: draft.question,
          position: draft.position,
          stake: draft.stake.trim() || null,
          nickname: asNickname,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 403 && body.error === "sign_in_required") {
        setMustSignIn(true);
        setAskIdentity(true);
        setBusy(false);
        return;
      }
      if (!res.ok) throw new Error(errorText(body.error));
      router.push(localizePath(`/decide/${body.id}`, locale));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("decide.errors.generic"));
      setBusy(false);
    }
  };

  const submit = () => {
    // Like the reply under a verdict: an empty field sends nothing, the cursor goes to it instead.
    if (!draft.question.trim()) return questionRef.current?.focus();
    if (!draft.position.trim()) return positionRef.current?.focus();
    if (!ready || signedIn === null) return;
    funnel("dispute_form_submit");
    if (signedIn) void create(null);
    else setAskIdentity(true);
  };

  return (
    <PageShell>
      <StepsBar current={draft.question.trim() ? 1 : 0} />
      <div className="space-y-1">
        <h1 className="text-3xl font-semibold text-tone-white sm:text-4xl">{t("decide.title")}</h1>
        <p className="text-sm text-tone-300">{format === "chat" ? t("decide.format.chatHint") : t("decide.format.duoHint")}</p>
      </div>

      <ChoiceToggle
        label={t("decide.format.label")}
        options={(["duo", "chat"] as const).map((option) => ({ value: option, label: t(`decide.format.${option}`) }))}
        value={format}
        onChange={setFormat}
      />

      {format === "chat" ? (
        <ChatForm />
      ) : (
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-tone-200">{t("decide.questionLabel")}</span>
          <input
            ref={questionRef}
            className={`${inputClass} py-3`}
            autoComplete="off"
            value={draft.question}
            placeholder={t("decide.questionPlaceholder")}
            onChange={(e) => update({ question: e.target.value })}
          />
          <CharCount value={draft.question} max={LIMITS.question} />
        </label>

        {/* Optional, so hidden behind a link and removable, as the counter-condition on a new promise. */}
        {showStake || draft.stake ? (
          <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5">
              <span className="text-sm font-semibold text-tone-200">{t("decide.stake.label")}</span>
              <Tooltip label={t("decide.stake.hint")} placement="top" tapToOpen tooltipClassName="!max-w-[min(360px,calc(100vw-32px))]">
                <span aria-label={t("decide.stake.hint")} className="inline-flex items-center justify-center text-tone-500 transition hover:text-accent-100">
                  <Info className="h-3.5 w-3.5" aria-hidden />
                </span>
              </Tooltip>
            </span>
            <input
              className={`${inputClass} py-3`}
              autoComplete="off"
              value={draft.stake}
              placeholder={t("decide.stake.placeholder")}
              autoFocus={showStake && !draft.stake}
              onChange={(e) => update({ stake: e.target.value })}
            />
            <CharCount value={draft.stake} max={LIMITS.stake} />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  update({ stake: "" });
                  setShowStake(false);
                }}
                className="cursor-pointer text-xs font-semibold text-tone-300 transition hover:text-accent-100"
              >
                {t("decide.stake.remove")}
              </button>
            </div>
          </label>
        ) : (
          <div className="flex -mt-2">
            <button
              type="button"
              onClick={() => setShowStake(true)}
              className="cursor-pointer text-xs font-semibold text-tone-300 transition hover:text-accent-100"
            >
              {t("decide.stake.add")}
            </button>
          </div>
        )}

        <div className="space-y-4 rounded-2xl border border-tone-white/10 bg-tone-black/20 p-3 sm:p-4">
          <Bubble
            side="me"
            name={(signedIn ? myName : nickname) ?? "?"}
            label={<NicknameTag nickname={signedIn ? null : nickname} onReroll={signedIn ? undefined : reroll} />}
              wide
          >
            <textarea
              ref={positionRef}
              className="min-h-[96px] w-full resize-y bg-transparent text-sm text-tone-100 outline-none placeholder:text-tone-500"
              autoComplete="off"
              value={draft.position}
              placeholder={t("decide.positionPlaceholder")}
              aria-label={t("decide.positionLabel")}
              onChange={(e) => update({ position: e.target.value })}
            />
            <CharCount value={draft.position} max={LIMITS.position} />
          </Bubble>
          <Bubble side="other" name="?" label={t("decide.opponent")} ghost delayMs={120}>
            {t("decide.opponentEmpty")}
          </Bubble>
        </div>

        {askIdentity && !signedIn && nickname ? (
          <IdentityChoice
            nickname={nickname}
            busy={busy}
            onAnonymous={() => void create(nickname)}
            onSignIn={stash}
            signInOnly={signInOnly ? t("decide.signInRequired.create") : undefined}
          />
        ) : (
          <div className="flex justify-end">
            {limitReached(allowance) ? (
              <MoreDisputesLink className={`${primaryButtonClass} w-full py-3 text-base sm:w-auto`} />
            ) : (
              <button type="submit" className={`${primaryButtonClass} w-full py-3 text-base sm:w-auto`} disabled={busy || overLimit}>
                <Swords className="h-4 w-4" aria-hidden />
                {t("decide.create")}
              </button>
            )}
          </div>
        )}
        {signedIn && <AllowanceNote allowance={allowance} />}
        {error && <p className="text-sm text-danger-300">{error}</p>}
      </form>
      )}
    </PageShell>
  );
}
