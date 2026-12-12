"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Check, Copy, Dices, Send, UserRound } from "lucide-react";
import { Tooltip } from "@/app/components/ui/Tooltip";
import { LocalizedLink } from "@/app/components/LocalizedLink";
import { supabaseOptional } from "@/lib/supabaseClient";
import { useLocale, useT } from "@/lib/i18n/I18nProvider";
import { localizeLoginPath } from "@/lib/i18n/routing";
import { LIMITS, randomNickname } from "@/lib/quickDisputes/state";
import { stashForSignIn, takeSignInStash } from "@/lib/signInStash";
import { PLANS, type Allowance } from "@/lib/billing/plans";

// Shared by the «Хто правий?» pages: calls with the session when there is one (the browser cookie
// covers anonymous sides), whether someone is signed in, the chat bubbles, the steps and the choice
// of how to appear, asked only when the side sends what they wrote.

export const inputClass =
  "w-full rounded-xl border border-tone-white/10 bg-tone-white/5 px-3 py-2 text-sm text-tone-white outline-none placeholder:text-tone-500 focus:border-accent-300/60";
// While sending (aria-busy) the button stays bright with a spinner: dimmed, it read as frozen.
export const primaryButtonClass =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-accent-500/20 transition hover:-translate-y-0.5 hover:shadow-accent-400/40 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:aria-busy:cursor-wait disabled:aria-busy:opacity-100";
export const secondaryButtonClass =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-tone-white/15 px-4 py-2.5 text-sm font-semibold text-tone-200 transition hover:border-accent-300/50 hover:text-accent-200 disabled:cursor-not-allowed disabled:opacity-50";

// A row of actions: the main one on the right on desktop, on top on a phone (the DOM lists it last).
export const actionRowClass = "flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end";

// Fields keep the whole text, even pasted past the limit: the counter turns red and sending waits until it fits.
export const tooLong = (value: string, max: number) => value.length > max;

// Too little to judge: the button stays active, and sending puts the cursor in this field with ShortHint.
export const tooShort = (value: string, min: number) => value.trim().length < min;

// Under a field that has text but too little, once sending was tried. An empty field gets only the cursor.
export function ShortHint({ value, min, shown }: { value: string; min: number; shown: boolean }) {
  const t = useT();
  if (!shown || !value.trim() || !tooShort(value, min)) return null;
  return <p className="text-xs text-tone-300">{t("decide.tooShort")}</p>;
}

export function CharCount({ value, max, className = "" }: { value: string; max: number; className?: string }) {
  if (value.length < max * 0.8) return null;
  return (
    <p className={`text-right text-xs tabular-nums ${tooLong(value, max) ? "font-semibold text-danger-300" : "text-tone-500"} ${className}`}>
      {value.length} / {max}
    </p>
  );
}

export async function decideFetch(path: string, init?: RequestInit) {
  const { data } = (await supabaseOptional?.auth.getSession()) ?? { data: { session: null } };
  const token = data.session?.access_token;
  return fetch(path, {
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}

// null while it is not known yet.
export function useSignedIn() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    if (!supabaseOptional) {
      setSignedIn(false);
      return;
    }
    void supabaseOptional.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
  }, []);
  return signedIn;
}

// The signed-in person's own name as other sides will see it (display name, else @handle), for their
// avatar before anything is sent; null while unknown or not signed in.
export function useMyName(signedIn: boolean | null) {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    if (!signedIn || !supabaseOptional) return;
    const client = supabaseOptional;
    void client.auth.getSession().then(async ({ data }) => {
      const userId = data.session?.user.id;
      if (!userId) return;
      const { data: profile } = await client.from("profiles").select("display_name,handle").eq("id", userId).maybeSingle();
      const row = profile as { display_name: string | null; handle: string | null } | null;
      setName(row?.display_name?.trim() || (row?.handle ? row.handle : null));
    });
  }, [signedIn]);
  return name;
}

// The 1st of next month, as «1 грудня» / "December 1": when a monthly limit starts again.
export const nextMonthLabel = (locale: string, now = new Date()) =>
  dayLabel(locale, new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)));

// A day as «25 грудня» / "December 25", in UTC like the limits.
export const dayLabel = (locale: string, date: Date | string) =>
  new Intl.DateTimeFormat(locale === "en" ? "en-US" : "uk-UA", { day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(date)
  );

export function useErrorText() {
  const t = useT();
  const locale = useLocale();
  return useCallback(
    (code: unknown) => {
      const key = typeof code === "string" ? code : "";
      if (key === "plan_limit") {
        return t("decide.errors.plan_limit", { count: PLANS.free.disputesPerMonth ?? 0, date: nextMonthLabel(locale) });
      }
      if (key === "sign_in_required") return t("decide.signInRequired.create");
      return ["daily_limit", "service_limit", "not_a_side", "stale", "too_short"].includes(key)
        ? t(`decide.errors.${key}`)
        : t("decide.errors.generic");
    },
    [t, locale]
  );
}

// What this person may do next (see /api/decide/allowance); null until known. Asked once signed-in
// state is known, so a guest and an account get their own answer.
// reload: a changed value asks again (/pricing, while a new plan waits for Creem's webhook).
export function useAllowance(signedIn: boolean | null, reload = 0) {
  const [allowance, setAllowance] = useState<Allowance | null>(null);
  useEffect(() => {
    if (signedIn === null) return;
    void decideFetch("/api/decide/allowance")
      .then((res) => (res.ok ? (res.json() as Promise<Allowance>) : null))
      .then((next) => {
        // A failed re-ask keeps what is shown.
        if (next || reload === 0) setAllowance(next);
      })
      .catch(() => undefined);
  }, [signedIn, reload]);
  return allowance;
}

// No disputes left this month for this account.
export const limitReached = (allowance: Allowance | null) =>
  Boolean(allowance?.limited && !allowance.signInRequired && allowance.left === 0);

// In place of the send button once the limit is used up, so the one button there leads to the plans.
// Styled as the page's main button: once the limit is used up, it is the only way on.
export function MoreDisputesLink({ className }: { className: string }) {
  const t = useT();
  return (
    <LocalizedLink href="/pricing" className={className}>
      {t("decide.allowance.more")}
    </LocalizedLink>
  );
}

// Under the send button of a new dispute: the limit once it is used up (the button itself is then
// MoreDisputesLink), a quiet count with a link to the plans when 2 or fewer remain.
export function AllowanceNote({ allowance }: { allowance: Allowance | null }) {
  const t = useT();
  const locale = useLocale();
  if (!allowance?.limited || allowance.signInRequired || allowance.left === null || allowance.limit === null) return null;
  const more = (
    <LocalizedLink href="/pricing" className="font-semibold text-accent-200 transition hover:text-accent-100">
      {t("decide.allowance.more")}
    </LocalizedLink>
  );
  if (allowance.left === 0) {
    return (
      <p className="text-xs text-tone-300 sm:text-right">
        {t("decide.errors.plan_limit", { count: allowance.limit, date: dayLabel(locale, allowance.resetsAt) })}
      </p>
    );
  }
  if (allowance.left > 2) return null;
  const form = new Intl.PluralRules(locale === "en" ? "en" : "uk").select(allowance.left);
  return (
    <p className="text-right text-xs text-tone-400">
      {t(`decide.allowance.left.${form}`, { count: allowance.left, limit: allowance.limit })} · {more}
    </p>
  );
}

export function useLoginHref(extraQuery = "") {
  const locale = useLocale();
  const pathname = usePathname() || "/";
  return localizeLoginPath(`${pathname}${extraQuery}`, locale);
}

// What a side typed survives a trip to the sign-in page and back, and only that: it is stashed when
// they go to sign in and taken back once on return, so a new dispute never opens with an old question.
// A copy goes to signInStash too, for a magic link that opens in a new tab.
export function useDraft<T extends Record<string, string>>(key: string, initial: T) {
  const storageKey = `dreddi-decide-draft:${key}`;
  const [draft, setDraft] = useState<T>(initial);
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(storageKey) ?? takeSignInStash(storageKey);
      sessionStorage.removeItem(storageKey);
      takeSignInStash(storageKey);
      if (saved) setDraft((current) => ({ ...current, ...(JSON.parse(saved) as Partial<T>) }));
    } catch {
      // No storage: the draft just starts empty.
    }
  }, [storageKey]);
  const update = useCallback((patch: Partial<T>) => setDraft((current) => ({ ...current, ...patch })), []);
  const stash = useCallback(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(draft));
      stashForSignIn(storageKey, JSON.stringify(draft));
    } catch {
      // Ignore: the draft is just lost.
    }
  }, [storageKey, draft]);
  return { draft, update, stash };
}

// The name a side goes by in a dispute (2026-12-07): the person may type any, up to LIMITS.name. It
// starts as the profile name when signed in, or a random nickname for a guest; the dice gives another
// nickname, and the person icon brings the profile name back.
export function useSideName(signedIn: boolean | null) {
  const locale = useLocale();
  const lang = locale === "en" ? "en" : "uk";
  const profileName = useMyName(signedIn);
  const [name, setName] = useState("");
  const touched = useRef(false);
  useEffect(() => {
    if (touched.current || signedIn === null) return;
    if (signedIn) {
      if (profileName) setName(profileName);
    } else {
      setName((current) => current || randomNickname(lang));
    }
  }, [signedIn, profileName, lang]);
  const change = useCallback((value: string) => {
    touched.current = true;
    setName(value);
  }, []);
  const reroll = useCallback(() => {
    touched.current = true;
    setName((current) => randomNickname(lang, current || undefined));
  }, [lang]);
  const restore = profileName && name !== profileName ? () => change(profileName) : undefined;
  return { name, change, reroll, restore };
}

// A name typed into the label line of a bubble, with the dice (another random nickname) and, for a
// signed-in side whose name was changed, the way back to the profile name.
export function NameField({
  value,
  onChange,
  onReroll,
  onRestore,
  placeholder,
  align = "left",
}: {
  value: string;
  onChange: (value: string) => void;
  onReroll: () => void;
  onRestore?: () => void;
  placeholder: string;
  align?: "left" | "right";
}) {
  const t = useT();
  const iconButton =
    "inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-tone-400 transition hover:bg-tone-white/10 hover:text-accent-200";
  return (
    <span className={`inline-flex max-w-full items-center gap-1 ${align === "right" ? "flex-row-reverse" : ""}`}>
      {/* As wide as the text (or the hint), so the dice sits right next to the name: an invisible copy of
          the text sizes the cell the input fills. Both 16px on a phone, like every field there. */}
      <span className="inline-grid min-w-0 max-w-[13rem]">
        <span className="invisible col-start-1 row-start-1 overflow-hidden whitespace-pre px-px text-base font-semibold sm:text-xs" aria-hidden>
          {value || placeholder}
        </span>
        <input
          className={`col-start-1 row-start-1 w-full min-w-0 bg-transparent text-xs font-semibold text-tone-200 outline-none placeholder:text-tone-500 ${
            align === "right" ? "text-right" : ""
          }`}
          autoComplete="off"
          // An input is 20 characters wide by itself; size 1 lets the copy above set the width.
          size={1}
          maxLength={LIMITS.name}
          value={value}
          placeholder={placeholder}
          aria-label={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      </span>
      <Tooltip label={t("decide.anotherNickname")} placement="top">
        <button type="button" onClick={onReroll} aria-label={t("decide.anotherNickname")} className={iconButton}>
          <Dices className="h-3.5 w-3.5" aria-hidden />
        </button>
      </Tooltip>
      {onRestore && (
        <Tooltip label={t("decide.profileName")} placement="top">
          <button type="button" onClick={onRestore} aria-label={t("decide.profileName")} className={iconButton}>
            <UserRound className="h-3.5 w-3.5" aria-hidden />
          </button>
        </Tooltip>
      )}
    </span>
  );
}

// Asked when an anonymous visitor sends: go on under the nickname, or sign in (the draft is kept).
// With signInOnly (a guest who already took part in a dispute), signing in is the only way on.
export function IdentityChoice({
  nickname,
  busy,
  onAnonymous,
  onSignIn,
  signInOnly,
}: {
  nickname: string;
  busy: boolean;
  onAnonymous: () => void;
  onSignIn: () => void;
  signInOnly?: string;
}) {
  const t = useT();
  const loginHref = useLoginHref();
  if (signInOnly) return <SignInPrompt text={signInOnly} onSignIn={onSignIn} />;
  return (
    <div className="decide-pop space-y-3 rounded-2xl border border-accent-400/30 bg-accent-400/[0.06] p-4">
      <p className="text-base font-semibold text-tone-white">{t("decide.identityAsk")}</p>
      <div className={actionRowClass}>
        <a href={loginHref} className={secondaryButtonClass} onClick={onSignIn}>
          {t("decide.signIn")}
        </a>
        <button type="button" className={primaryButtonClass} disabled={busy} aria-busy={busy} onClick={onAnonymous}>
          {busy && <ButtonSpinner />}
          {t("decide.anonAs", { nickname })}
        </button>
      </div>
      <p className="text-xs text-tone-400">{t("decide.anonHint", { nickname })}</p>
    </div>
  );
}

// In place of a button's icon while it sends: the request and the next page take a few seconds, and a
// button that only dims looks stuck.
export function ButtonSpinner() {
  return <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />;
}

export function SignInPrompt({ text, onSignIn }: { text: string; onSignIn: () => void }) {
  const t = useT();
  const loginHref = useLoginHref();
  return (
    <div className="decide-pop space-y-3 rounded-2xl border border-accent-400/30 bg-accent-400/[0.06] p-4">
      <p className="text-base font-semibold text-tone-white">{text}</p>
      <div className={actionRowClass}>
        <a href={loginHref} className={primaryButtonClass} onClick={onSignIn}>
          {t("decide.signIn")}
        </a>
      </div>
    </div>
  );
}

export type StepIndex = 0 | 1 | 2 | 3 | 4;

// Question · Positions · Verdict; `current` is the step in progress, 3 when all are done.
export function StepsBar({ current }: { current: StepIndex }) {
  const t = useT();
  const labels = [t("decide.steps.question"), t("decide.steps.positions"), t("decide.steps.verdict")];
  return (
    <ol className="grid grid-cols-3 gap-1.5">
      {labels.map((label, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li key={label} className="space-y-1.5">
            <div
              className={`h-1 rounded-full transition-colors ${
                done ? "bg-emerald-400" : active ? "bg-emerald-400/50" : "bg-tone-white/10"
              }`}
            />
            <p className={`truncate text-[11px] font-medium ${active ? "text-tone-white" : done ? "text-tone-300" : "text-tone-500"}`}>
              {label}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

export function Avatar({ name, side }: { name: string; side: "me" | "other" }) {
  const letter = (name.trim()[0] ?? "?").toUpperCase();
  return (
    <span
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
        side === "me" ? "bg-emerald-400 text-slate-950" : "bg-sky-400/80 text-slate-950"
      }`}
      aria-hidden
    >
      {letter}
    </span>
  );
}

// One message in the chat: mine on the right, the other side's on the left, a dashed ghost for a reply
// that is not there yet.
export function Bubble({
  side,
  name,
  label,
  children,
  ghost = false,
  muted = false,
  highlight = false,
  wide = false,
  delayMs = 0,
}: {
  side: "me" | "other";
  name: string;
  label: ReactNode;
  children: ReactNode;
  ghost?: boolean;
  muted?: boolean;
  highlight?: boolean;
  wide?: boolean;
  delayMs?: number;
}) {
  const mine = side === "me";
  return (
    <div
      className={`decide-pop flex items-end gap-2 ${mine ? "flex-row-reverse" : ""}`}
      style={delayMs ? { animationDelay: `${delayMs}ms` } : undefined}
    >
      {ghost ? (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-dashed border-tone-white/25 text-sm text-tone-500" aria-hidden>
          ?
        </span>
      ) : (
        <Avatar name={name} side={side} />
      )}
      <div className={`flex min-w-0 max-w-[85%] flex-col gap-1 ${wide ? "w-full" : ""} ${mine ? "items-end" : "items-start"}`}>
        <p className="px-1 text-xs font-semibold text-tone-400">{label}</p>
        <div
          className={`w-full rounded-2xl px-4 py-3 text-sm leading-relaxed ${
            ghost || muted
              ? "border border-dashed border-tone-white/20 text-tone-500"
              : mine
                ? "rounded-br-md border border-emerald-400/30 bg-emerald-400/[0.12] text-tone-100"
                : "rounded-bl-md border border-sky-400/30 bg-sky-400/[0.10] text-tone-100"
          } ${highlight ? "ring-2 ring-amber-300/70" : ""}`}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

export function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1" aria-hidden>
      {[0, 150, 300].map((delay) => (
        <span key={delay} className="decide-dot h-1.5 w-1.5 rounded-full bg-current" style={{ animationDelay: `${delay}ms` }} />
      ))}
    </span>
  );
}

// A read-only link with the copy button inside the field: one click copies, the icon turns into a check.
export function CopyField({ text, label, copiedLabel }: { text: string; label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard.writeText(text).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="relative">
      <input
        className={`${inputClass} py-3 pr-12`}
        value={text}
        readOnly
        onFocus={(e) => e.target.select()}
      />
      <div className="absolute right-1.5 top-1/2 -translate-y-1/2">
        <Tooltip label={copied ? copiedLabel : label} placement="top">
          <button
            type="button"
            onClick={copy}
            aria-label={copied ? copiedLabel : label}
            className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition ${
              copied ? "bg-emerald-400 text-slate-950" : "text-tone-300 hover:bg-tone-white/10 hover:text-accent-200"
            }`}
          >
            {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
          </button>
        </Tooltip>
      </div>
      <span className="sr-only" aria-live="polite">
        {copied ? copiedLabel : ""}
      </span>
    </div>
  );
}

// The loading placeholder used across the product: pulsing blocks where content will appear.
export function SkeletonRows({ count = 3, className = "h-[52px]" }: { count?: number; className?: string }) {
  return (
    <div className="space-y-2" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`${className} animate-pulse rounded-xl bg-tone-white/5`} />
      ))}
    </div>
  );
}

// One send button: the system share sheet where the browser has one (phones, Safari), otherwise a small
// menu of messengers. The link field under it stays for copying by hand.
export function ShareButton({
  url,
  text,
  title,
  label,
  links,
}: {
  url: string;
  text: string;
  title: string;
  label: string;
  links: { name: string; href: string }[];
}) {
  const [canShare, setCanShare] = useState(false);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function"), []);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !boxRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const onClick = async () => {
    if (canShare) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (error) {
        // Closed by the person: nothing to do. Any other failure falls back to the menu.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    setOpen((value) => !value);
  };

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        className={`${primaryButtonClass} w-full py-3 text-base`}
        aria-haspopup={canShare ? undefined : "menu"}
        aria-expanded={canShare ? undefined : open}
        onClick={() => void onClick()}
      >
        <Send className="h-4 w-4" aria-hidden />
        {label}
      </button>
      {open && (
        <div
          role="menu"
          className="decide-pop absolute left-0 right-0 top-full z-20 mt-2 overflow-hidden rounded-xl border border-tone-white/10 bg-tone-950 shadow-xl shadow-tone-black/20"
        >
          {links.map((link) => (
            <a
              key={link.name}
              role="menuitem"
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="block px-4 py-3 text-sm font-semibold text-tone-100 transition hover:bg-tone-white/5 hover:text-accent-200"
            >
              {link.name}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

// Next to the form's button, for those who came with no dispute of their own: the vote list. The forms hide it
// once something is typed, so nobody leaves a half-written dispute by mistake.
export function JudgeOthersLink() {
  const t = useT();
  return (
    <p className="pt-1 text-center text-sm text-tone-300 sm:mr-auto sm:pt-0 sm:text-left">
      {t("vote.formQuestion")}{" "}
      <LocalizedLink href="/vote?from=form" className="whitespace-nowrap font-medium text-accent-200 hover:text-accent-100">
        {t("vote.formLink")} →
      </LocalizedLink>
    </p>
  );
}

export function PageShell({ children }: { children: ReactNode }) {
  return (
    <main className="relative min-h-screen bg-gradient-to-b from-tone-950 via-[var(--page-wash-via)] to-[var(--page-wash-to)] text-tone-100">
      <div className="absolute inset-0 hero-grid" aria-hidden />
      <div className="relative flex min-h-screen items-start justify-center px-4 py-6 md:py-12">
        <div className="w-full max-w-2xl space-y-5 rounded-3xl border border-tone-white/10 bg-tone-black/40 p-4 shadow-2xl shadow-tone-black/40 backdrop-blur sm:p-8">
          {children}
        </div>
      </div>
    </main>
  );
}
