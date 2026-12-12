"use client";

import { ChoiceToggle } from "@/app/components/ui/ChoiceToggle";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Link2 } from "lucide-react";
import { useLocale, useT } from "@/lib/i18n/I18nProvider";
import { localizePath } from "@/lib/i18n/routing";
import { CHAT_LIMITS, CLOSE_OPTIONS, type CloseOption } from "@/lib/chatDisputes/state";
import {
  AllowanceNote,
  CharCount,
  JudgeOthersLink,
  actionRowClass,
  SignInPrompt,
  decideFetch,
  inputClass,
  limitReached,
  MoreDisputesLink,
  primaryButtonClass,
  tooLong,
  useAllowance,
  useDraft,
  useErrorText,
  useSignedIn,
  ShortHint,
  ButtonSpinner,
  tooShort,
} from "../shared";

// «Хто правий?» for a chat: the creator states the situation and the two positions, picks when it closes,
// and gets the link for the chat. Everyone, the creator too, then takes a side on that page.
// onStart and onSubmit send the page's funnel events for this tab.
export function ChatForm({ onStart, onSubmit }: { onStart?: () => void; onSubmit?: () => void } = {}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const errorText = useErrorText();
  const { draft, update, stash } = useDraft("chat", { question: "", position1: "", position2: "", close: "hour" });
  const signedIn = useSignedIn();
  const allowance = useAllowance(signedIn);
  // A guest who already took part in a dispute signs in for the next one.
  const [askSignIn, setAskSignIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const questionRef = useRef<HTMLTextAreaElement>(null);
  const positionRefs = { 1: useRef<HTMLInputElement>(null), 2: useRef<HTMLInputElement>(null) };
  const overLimit =
    tooLong(draft.question, CHAT_LIMITS.question) ||
    tooLong(draft.position1, CHAT_LIMITS.position) ||
    tooLong(draft.position2, CHAT_LIMITS.position);
  const ready =
    !tooShort(draft.question, CHAT_LIMITS.minQuestion) && Boolean(draft.position1.trim() && draft.position2.trim()) && !overLimit;
  // Set by the first try to send: from then on a question with too little text says so under it.
  const [tried, setTried] = useState(false);
  const started = Boolean(draft.question.trim() || draft.position1.trim() || draft.position2.trim());
  useEffect(() => {
    if (started) onStart?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.question, draft.position1, draft.position2]);

  const create = async () => {
    // An empty (or, for the question, too short) field sends nothing: the cursor goes to the first one left to fill.
    setTried(true);
    if (tooShort(draft.question, CHAT_LIMITS.minQuestion)) return questionRef.current?.focus();
    if (!draft.position1.trim()) return positionRefs[1].current?.focus();
    if (!draft.position2.trim()) return positionRefs[2].current?.focus();
    if (!ready) return;
    onSubmit?.();
    if (!signedIn && allowance?.limited && allowance.signInRequired) return setAskSignIn(true);
    setBusy(true);
    setError(null);
    try {
      const res = await decideFetch("/api/decide/chat", {
        method: "POST",
        body: JSON.stringify({
          lang: locale === "en" ? "en" : "uk",
          question: draft.question,
          position1: draft.position1,
          position2: draft.position2,
          close: draft.close,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 403 && body.error === "sign_in_required") {
        setAskSignIn(true);
        setBusy(false);
        return;
      }
      if (!res.ok) throw new Error(errorText(body.error));
      router.push(localizePath(`/decide/c/${body.token}`, locale));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("decide.errors.generic"));
      setBusy(false);
    }
  };

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        void create();
      }}
    >
      <label className="block space-y-1.5">
        <span className="text-sm font-semibold text-tone-200">{t("decide.group.situationLabel")}</span>
        <textarea
          ref={questionRef}
          className={`${inputClass} min-h-[84px] resize-y py-3`}
          autoComplete="off"
          value={draft.question}
          placeholder={t("decide.group.situationPlaceholder")}
          onChange={(e) => update({ question: e.target.value })}
        />
        <CharCount value={draft.question} max={CHAT_LIMITS.question} />
        <ShortHint value={draft.question} min={CHAT_LIMITS.minQuestion} shown={tried} />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        {([1, 2] as const).map((n) => (
          <label key={n} className="block space-y-1.5">
            <span className="text-sm font-semibold text-tone-200">{t("decide.group.position", { n })}</span>
            <input
              ref={positionRefs[n]}
              className={`${inputClass} py-3`}
              autoComplete="off"
              value={n === 1 ? draft.position1 : draft.position2}
              placeholder={t(`decide.group.position${n}Placeholder`)}
              onChange={(e) => update(n === 1 ? { position1: e.target.value } : { position2: e.target.value })}
            />
            <CharCount value={n === 1 ? draft.position1 : draft.position2} max={CHAT_LIMITS.position} />
          </label>
        ))}
      </div>

      <ChoiceToggle
        label={t("decide.group.closeLabel")}
        hint={t("decide.group.closeHint")}
        options={CLOSE_OPTIONS.map((option: CloseOption) => ({ value: option, label: t(`decide.group.close.${option}`) }))}
        value={draft.close as CloseOption}
        onChange={(close) => update({ close })}
      />

      {askSignIn && !signedIn ? (
        <SignInPrompt text={t("decide.signInRequired.create")} onSignIn={stash} />
      ) : (
        <div className={actionRowClass}>
          {!started && <JudgeOthersLink />}
          {limitReached(allowance) ? (
            <MoreDisputesLink className={`${primaryButtonClass} w-full py-3 text-base sm:w-auto`} />
          ) : (
            <button type="submit" className={`${primaryButtonClass} w-full py-3 text-base sm:w-auto`} disabled={busy || overLimit} aria-busy={busy}>
              {busy ? <ButtonSpinner /> : <Link2 className="h-4 w-4" aria-hidden />}
              {t("decide.group.create")}
            </button>
          )}
        </div>
      )}
      {signedIn && <AllowanceNote allowance={allowance} />}
      {error && <p className="text-sm text-danger-300">{error}</p>}
    </form>
  );
}
