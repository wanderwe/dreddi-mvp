"use client";

import { ChoiceToggle } from "@/app/components/ui/ChoiceToggle";
import { Tooltip } from "@/app/components/ui/Tooltip";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Info, Scale, Swords } from "lucide-react";
import { useLocale, useT } from "@/lib/i18n/I18nProvider";
import { localizePath } from "@/lib/i18n/routing";
import { LIMITS, randomNickname } from "@/lib/quickDisputes/state";
import { ChatForm } from "./ChatForm";
import { funnelRef, track } from "@/lib/events/client";
import {
  Bubble,
  IdentityChoice,
  JudgeOthersLink,
  actionRowClass,
  NameField,
  PageShell,
  StepsBar,
  decideFetch,
  inputClass,
  primaryButtonClass,
  useDraft,
  useSideName,
  useErrorText,
  useSignedIn,
  CharCount,
  tooLong,
  AllowanceNote,
  limitReached,
  MoreDisputesLink,
  useAllowance,
  ShortHint,
  ButtonSpinner,
  tooShort,
} from "../shared";

// «Хто правий?»: side A writes the question and their position as the first message of a chat, then
// sends the challenge. The name is typed in the bubble (a random nickname or the profile name to start); a
// guest is asked on sending whether to sign in.
export default function NewQuickDisputePage() {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const signedIn = useSignedIn();
  const errorText = useErrorText();
  // The name this side goes by: typed, a random nickname, or the profile name (see useSideName).
  const side = useSideName(signedIn);
  const { draft, update, stash } = useDraft("new", {
    question: "",
    position: "",
    stake: "",
    opponentName: "",
    opponentPosition: "",
  });
  const [askIdentity, setAskIdentity] = useState(false);
  const allowance = useAllowance(signedIn);
  // A guest who already took part in a dispute signs in for the next one.
  const [mustSignIn, setMustSignIn] = useState(false);
  const signInOnly = !signedIn && (mustSignIn || Boolean(allowance?.limited && allowance.signInRequired));
  const [showStake, setShowStake] = useState(false);
  // Two people, one person writing both sides («Сам за обох»: the verdict at once, no link to send), or a
  // whole chat; ?format=solo or ?format=chat opens the other two.
  const [format, setFormat] = useState<"duo" | "solo" | "chat">("duo");
  const solo = format === "solo";
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get("format");
    if (asked === "chat" || asked === "solo") setFormat(asked);
  }, []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);


  // Funnel events: a tab opened, something was typed, the button pressed. Each once per visit and tab;
  // the ref is «<tab>-<who>», e.g. «solo-instagram» or «chat-signed_in» (tabs: duo, solo, chat).
  const funnelSent = useRef(new Set<string>());
  const funnel = (name: "dispute_form_open" | "dispute_form_start" | "dispute_form_submit", tab: string = format) => {
    const key = `${name}:${tab}`;
    if (signedIn === null || funnelSent.current.has(key)) return;
    funnelSent.current.add(key);
    track(name, `${tab}-${funnelRef(signedIn)}`.slice(0, 64));
  };
  useEffect(() => {
    if (signedIn !== null) funnel("dispute_form_open");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, format]);
  useEffect(() => {
    if (draft.question.trim() || draft.position.trim() || draft.opponentPosition.trim()) funnel("dispute_form_start");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.question, draft.position, draft.opponentPosition, signedIn]);

  const started = Boolean(draft.question.trim() || draft.position.trim() || draft.opponentPosition.trim());

  const questionRef = useRef<HTMLInputElement>(null);
  const positionRef = useRef<HTMLTextAreaElement>(null);
  const opponentPositionRef = useRef<HTMLTextAreaElement>(null);
  const overLimit =
    tooLong(draft.question, LIMITS.question) ||
    (!solo && tooLong(draft.stake, LIMITS.stake)) ||
    tooLong(draft.position, LIMITS.position) ||
    (solo && tooLong(draft.opponentPosition, LIMITS.position));
  const ready =
    !tooShort(draft.question, LIMITS.minQuestion) &&
    !tooShort(draft.position, LIMITS.minPosition) &&
    (!solo || !tooShort(draft.opponentPosition, LIMITS.minPosition)) &&
    !overLimit;
  // Set by the first try to send: from then on a field with too little text says so under it.
  const [tried, setTried] = useState(false);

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
          stake: solo ? null : draft.stake.trim() || null,
          nickname: asNickname,
          ...(solo ? { solo: true, opponentName: draft.opponentName, opponentPosition: draft.opponentPosition } : {}),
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
    // Like the reply under a verdict: an empty or too short field sends nothing, the cursor goes to it instead.
    setTried(true);
    if (tooShort(draft.question, LIMITS.minQuestion)) return questionRef.current?.focus();
    if (tooShort(draft.position, LIMITS.minPosition)) return positionRef.current?.focus();
    if (solo && tooShort(draft.opponentPosition, LIMITS.minPosition)) return opponentPositionRef.current?.focus();
    if (!ready || signedIn === null) return;
    funnel("dispute_form_submit");
    // «Лише мене»: the name is already in the form, so nothing to ask; a guest past the free one signs in.
    if (solo) {
      if (signedIn || !signInOnly) void create(side.name);
      else setAskIdentity(true);
      return;
    }
    if (signedIn) void create(side.name);
    else setAskIdentity(true);
  };

  return (
    <PageShell>
      <StepsBar current={draft.question.trim() ? 1 : 0} />
      {/* No subtitle: each format explains itself at the bottom, by the other side's bubble and the button. */}
      <h1 className="text-3xl font-semibold text-tone-white sm:text-4xl">{t("decide.title")}</h1>

      <ChoiceToggle
        label={t("decide.format.label")}
        options={(["duo", "solo", "chat"] as const).map((option) => ({ value: option, label: t(`decide.format.${option}`) }))}
        value={format}
        onChange={setFormat}
      />

      {format === "chat" ? (
        <ChatForm
          onStart={() => funnel("dispute_form_start", "chat")}
          onSubmit={() => funnel("dispute_form_submit", "chat")}
        />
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
          <ShortHint value={draft.question} min={LIMITS.minQuestion} shown={tried} />
        </label>

        {/* Optional, so hidden behind a link and removable, as the counter-condition on a new promise. Not
            in a dispute with oneself: nobody would owe it. */}
        {solo ? null : showStake || draft.stake ? (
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
            name={side.name.trim() || "?"}
            label={
              <NameField
                value={side.name}
                onChange={side.change}
                onReroll={side.reroll}
                onRestore={side.restore}
                placeholder={t("decide.solo.myNamePlaceholder")}
                align="right"
              />
            }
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
            <ShortHint value={draft.position} min={LIMITS.minPosition} shown={tried} />
          </Bubble>
          {solo ? (
            <Bubble
              side="other"
              name={draft.opponentName.trim() || t("decide.opponent")}
              label={
                <NameField
                  value={draft.opponentName}
                  onChange={(value) => update({ opponentName: value })}
                  onReroll={() => update({ opponentName: randomNickname(locale === "en" ? "en" : "uk", draft.opponentName || side.name) })}
                  placeholder={t("decide.solo.namePlaceholder")}
                />
              }
              wide
              delayMs={120}
            >
              <textarea
                ref={opponentPositionRef}
                className="min-h-[96px] w-full resize-y bg-transparent text-sm text-tone-100 outline-none placeholder:text-tone-500"
                autoComplete="off"
                value={draft.opponentPosition}
                placeholder={t("decide.solo.positionPlaceholder")}
                aria-label={t("decide.solo.positionPlaceholder")}
                onChange={(e) => update({ opponentPosition: e.target.value })}
              />
              <CharCount value={draft.opponentPosition} max={LIMITS.position} />
              <ShortHint value={draft.opponentPosition} min={LIMITS.minPosition} shown={tried} />
            </Bubble>
          ) : (
            <Bubble side="other" name="?" label={t("decide.opponent")} ghost delayMs={120}>
              {t("decide.opponentEmpty")}
            </Bubble>
          )}
        </div>

        {askIdentity && !signedIn ? (
          <IdentityChoice
            nickname={side.name.trim() || "?"}
            busy={busy}
            onAnonymous={() => void create(side.name)}
            onSignIn={stash}
            signInOnly={signInOnly ? t("decide.signInRequired.create") : undefined}
          />
        ) : (
          <div className={actionRowClass}>
            {!started && <JudgeOthersLink />}
            {limitReached(allowance) ? (
              <MoreDisputesLink className={`${primaryButtonClass} w-full py-3 text-base sm:w-auto`} />
            ) : (
              <button type="submit" className={`${primaryButtonClass} w-full py-3 text-base sm:w-auto`} disabled={busy || overLimit} aria-busy={busy}>
                {busy ? <ButtonSpinner /> : solo ? <Scale className="h-4 w-4" aria-hidden /> : <Swords className="h-4 w-4" aria-hidden />}
                {solo ? t("decide.solo.create") : t("decide.create")}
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
