"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { DreddiLogoMark } from "@/app/components/DreddiLogo";
import { LocalizedLink } from "@/app/components/LocalizedLink";
import { userError } from "@/lib/userError";
import { supabaseOptional as supabase } from "@/lib/supabaseClient";
import { useT } from "@/lib/i18n/I18nProvider";
import { funnelRef, track } from "@/lib/events/client";

type OAuthProvider = "google" | "apple";

// Supabase → Authentication → Providers → Email → «Email OTP Length» must match.
const CODE_LENGTH = 6;

export default function LoginPage() {
  const t = useT();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  // Something@something.domain: the button stays off until then, so «a» never reaches Supabase.
  const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [oauthBusy, setOauthBusy] = useState<OAuthProvider | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The 6-digit code from the same email: signs in on this page, so it works in an app's built-in
  // browser (Threads, Instagram, TikTok), where the email's link would open another browser.
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [codeError, setCodeError] = useState(false);
  const [codeFocused, setCodeFocused] = useState(false);
  // Supabase sends one email a minute per address. After a send the code form stays, and «send again»
  // waits out the minute instead of failing with Supabase's English error.
  const RESEND_SECONDS = 60;
  const [resendIn, setResendIn] = useState(0);
  // Supabase refused a send because of the minute: the error then counts down with resendIn.
  const [rateLimited, setRateLimited] = useState(false);
  useEffect(() => {
    if (resendIn <= 0) return;
    const id = window.setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [resendIn]);

  // Funnel events. The ref says what brought the person here (the promise form, a dispute, or the
  // «Увійти» button) and the network they first came from, e.g. «promise-instagram».
  const loginRef = () => {
    const next = searchParams.get("next") ?? "";
    const from = next.includes("/promises/new") ? "promise" : next.includes("/decide") ? "dispute" : "other";
    return `${from}-${funnelRef(false)}`.slice(0, 64);
  };
  const openTracked = useRef(false);
  useEffect(() => {
    if (openTracked.current) return;
    openTracked.current = true;
    track("login_open", loginRef());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function signInWithProvider(provider: OAuthProvider) {
    track("login_oauth_click", `${provider}-${loginRef()}`.slice(0, 64));
    setOauthBusy(provider);
    setError(null);

    if (!supabase) {
      setOauthBusy(null);
      setError("Authentication is unavailable in this preview.");
      return;
    }

    const next = searchParams.get("next");
    const redirectTo = new URL("/auth/callback", window.location.origin);
    if (next && next.startsWith("/") && !next.startsWith("//")) {
      redirectTo.searchParams.set("next", next);
    }

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: redirectTo.toString(), skipBrowserRedirect: true },
    });

    if (error) {
      setError(userError(error, t(provider === "apple" ? "auth.login.appleError" : "auth.login.googleError")));
      setOauthBusy(null);
      return;
    }

    if (data?.url) {
      window.location.assign(data.url);
    } else {
      setError(
        t(provider === "apple" ? "auth.login.appleError" : "auth.login.googleError")
      );
      setOauthBusy(null);
    }
  }

  async function sendMagicLink() {
    setBusy(true);
    setError(null);
    setRateLimited(false);

    if (!supabase) {
      setBusy(false);
      setError("Authentication is unavailable in this preview.");
      return;
    }

    const next = searchParams.get("next");
    // Supabase redirect URLs must include your localhost origin in the dashboard.
    const redirectTo = new URL("/auth/callback", window.location.origin);
    if (next && next.startsWith("/") && !next.startsWith("//")) {
      redirectTo.searchParams.set("next", next);
    }

    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: redirectTo.toString() },
    });

    setBusy(false);

    if (error) {
      track("login_email_error", loginRef());
      // «For security purposes, you can only request this after 44 seconds.»
      const wait = Number(error.message.match(/after (\d+) seconds?/)?.[1] ?? 0);
      if (wait > 0) {
        setResendIn(wait);
        setRateLimited(true);
      } else {
        setError(t("auth.login.sendError"));
      }
    } else {
      track("login_email_sent", loginRef());
      setSent(true);
      setResendIn(RESEND_SECONDS);
    }
  }

  async function verifyCode(token: string = code) {
    if (!supabase || verifying) return;
    setVerifying(true);
    setCodeError(false);
    const { data, error } = await supabase.auth.verifyOtp({ email: email.trim(), token: token.trim(), type: "email" });
    if (error || !data.session) {
      setVerifying(false);
      setCodeError(true);
      return;
    }
    // The same steps as /auth/callback after a link: the profile, then back where they came from.
    track("login_code_ok", loginRef());
    const { upsertProfile } = await import("@/lib/ensureProfile");
    await upsertProfile(data.session.user);
    const next = searchParams.get("next");
    window.location.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/");
  }

  return (
    <main className="relative min-h-screen bg-gradient-to-b from-tone-950 via-[var(--page-wash-via)] to-[var(--page-wash-to)] text-tone-100">
      <div className="absolute inset-0 hero-grid" aria-hidden />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,var(--auth-wash-1),transparent_30%),radial-gradient(circle_at_70%_10%,var(--auth-wash-2),transparent_28%),radial-gradient(circle_at_55%_65%,var(--auth-wash-3),transparent_40%)]" />

      <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
        <div className="w-full max-w-lg rounded-3xl border border-tone-white/10 bg-tone-black/40 p-6 shadow-2xl sm:p-8 shadow-tone-black/40 backdrop-blur">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              {/* The name of the screen, the same size as the «EMAIL» label below. */}
              <p className="text-xs uppercase tracking-[0.2em] text-accent-200">{t("auth.login.eyebrow")}</p>
              {/* The brand as on the homepage hero: «Dreddi» in the accent colour, «knows» white. */}
              {/* Smaller on a phone so it stays on one line beside the logo, as on desktop. */}
              <h1 className="whitespace-nowrap text-3xl font-semibold text-tone-white sm:text-4xl">
                <span className="text-accent-300">Dreddi</span> knows
              </h1>
            </div>
            {/* On the narrowest screens the title takes the whole row; the header already shows the logo. */}
            <DreddiLogoMark className="h-12 w-12 shrink-0 max-[359px]:hidden drop-shadow-[0_0_18px_rgba(52,211,153,0.25)]" />
          </div>

          <div className="mt-6 space-y-4">
            <label className="block space-y-2 text-sm text-tone-200">
              <span className="block text-xs uppercase tracking-[0.2em] text-accent-200">
                {t("auth.login.emailLabel")}
              </span>
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                className="block w-full rounded-xl border border-tone-white/10 bg-tone-white/5 px-4 py-3 text-tone-white outline-none transition focus:border-accent-300/60 focus:ring-2 focus:ring-accent-400/40"
                placeholder={t("auth.login.emailPlaceholder")}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setSent(false);
                  setCode("");
                  setResendIn(0);
                  setRateLimited(false);
                  setError(null);
                }}
              />
            </label>

            {!sent && (
            <button
              onClick={sendMagicLink}
              disabled={busy || !emailLooksValid || oauthBusy !== null || resendIn > 0}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-3 text-base font-semibold text-slate-950 shadow-lg shadow-accent-500/30 transition hover:translate-y-[-1px] hover:bg-emerald-300 hover:shadow-accent-400/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-200/70 focus-visible:ring-offset-2 focus-visible:ring-offset-tone-950 disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-60"
            >
              {busy ? t("auth.login.sending") : t("auth.login.sendLink")}
            </button>
            )}

            {sent && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl border border-accent-400/50 bg-emerald-500/15 p-4 text-sm text-accent-100 shadow-lg shadow-accent-500/10"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-400/80 text-xs font-semibold text-slate-950">
                    ✓
                  </span>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-accent-50">
                      {t("auth.login.sentTitle")}
                    </p>
                    <p className="text-sm text-accent-100/90">
                      {t("auth.login.sentBody")}
                    </p>
                  </div>
                </div>
                <form
                  className="mt-4 space-y-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void verifyCode();
                  }}
                >
                  <div>
                    {/* One real input (so paste and the keyboard's code suggestion work) over a box per digit. */}
                    <span className="relative block">
                      <span className="grid gap-2" style={{ gridTemplateColumns: `repeat(${CODE_LENGTH}, minmax(0, 1fr))` }} aria-hidden>
                        {Array.from({ length: CODE_LENGTH }, (_, i) => (
                          <span
                            key={i}
                            className={`flex h-12 items-center justify-center rounded-xl border bg-tone-white/5 text-xl font-semibold text-tone-white transition ${
                              codeFocused && i === Math.min(code.length, CODE_LENGTH - 1)
                                ? "border-accent-300/70 ring-2 ring-accent-400/40"
                                : "border-tone-white/15"
                            }`}
                          >
                            {code[i] ?? ""}
                          </span>
                        ))}
                      </span>
                      <input
                        className="absolute inset-0 h-full w-full cursor-text opacity-0"
                        aria-label={t("auth.login.codeLabel")}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={CODE_LENGTH}
                        value={code}
                        onFocus={() => setCodeFocused(true)}
                        onBlur={() => setCodeFocused(false)}
                        onChange={(e) => {
                          const next = e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH);
                          setCode(next);
                          setCodeError(false);
                          // The whole code typed or picked from the keyboard's suggestion: sign in at once.
                          if (next.length === CODE_LENGTH && next !== code) void verifyCode(next);
                        }}
                      />
                    </span>
                  </div>
                  <button
                    type="submit"
                    disabled={verifying || code.length < CODE_LENGTH}
                    className="flex w-full cursor-pointer items-center justify-center rounded-xl bg-emerald-400 px-4 py-3 text-base font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {verifying ? t("auth.login.verifying") : t("auth.login.verify")}
                  </button>
                  {codeError && <p className="text-sm text-danger-400">{t("auth.login.codeError")}</p>}
                </form>
                <button
                  type="button"
                  onClick={sendMagicLink}
                  disabled={busy || resendIn > 0}
                  className="mt-3 w-full cursor-pointer text-center text-sm text-accent-100/80 underline-offset-4 transition hover:text-accent-50 hover:underline disabled:cursor-default disabled:no-underline disabled:opacity-60"
                >
                  {busy
                    ? t("auth.login.sending")
                    : resendIn > 0
                      ? t("auth.login.resendIn", { seconds: resendIn })
                      : t("auth.login.resend")}
                </button>
              </div>
            )}

            {/* Right under the button that caused it, not below the Google and Apple buttons. */}
            {error && <div className="text-sm text-danger-400">{error}</div>}
            {rateLimited && resendIn > 0 && (
              <div className="text-sm text-danger-400">{t("auth.login.rateLimited", { seconds: resendIn })}</div>
            )}
            <div className="flex items-center gap-2 text-xs text-accent-200/80">
              <span className="h-2 w-2 rounded-full bg-emerald-400/70" />
              <span>{t("auth.login.secure")}</span>
            </div>

            <div className="flex items-center gap-3 pt-2 text-xs uppercase tracking-[0.2em] text-tone-400">
              <span className="h-px flex-1 bg-tone-white/10" />
              <span>{t("auth.login.or")}</span>
              <span className="h-px flex-1 bg-tone-white/10" />
            </div>

            <button
              onClick={() => signInWithProvider("google")}
              disabled={oauthBusy !== null}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-tone-white/20 bg-tone-white/5 px-4 py-2.5 text-sm font-semibold text-tone-100 transition hover:border-tone-white/40 hover:bg-tone-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-200/70 focus-visible:ring-offset-2 focus-visible:ring-offset-tone-950 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <svg
                aria-hidden="true"
                className="h-4 w-4"
                viewBox="0 0 48 48"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.45 0 6.55 1.2 8.98 3.55l6.67-6.67C35.6 2.55 30.1 0 24 0 14.62 0 6.52 5.38 2.7 13.22l7.77 6.04C12.24 13.1 17.7 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.15 24.5c0-1.64-.15-3.22-.43-4.75H24v9h12.5c-.54 2.9-2.18 5.35-4.67 7l7.18 5.57c4.2-3.88 6.64-9.6 6.64-16.82z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.47 28.26a14.5 14.5 0 0 1 0-8.52L2.7 13.7a24 24 0 0 0 0 20.6l7.77-6.04z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.1 0 11.23-2.02 14.97-5.5l-7.18-5.57c-2 1.34-4.56 2.12-7.79 2.12-6.3 0-11.76-3.6-13.53-8.76l-7.77 6.04C6.52 42.62 14.62 48 24 48z"
                />
              </svg>
              {oauthBusy === "google"
                ? t("auth.login.googleSigningIn")
                : t("auth.login.googleCta")}
            </button>

            <button
              onClick={() => signInWithProvider("apple")}
              disabled={oauthBusy !== null}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-tone-white/20 bg-tone-white/5 px-4 py-2.5 text-sm font-semibold text-tone-100 transition hover:border-tone-white/40 hover:bg-tone-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-200/70 focus-visible:ring-offset-2 focus-visible:ring-offset-tone-950 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <svg
                aria-hidden="true"
                className="h-4 w-auto"
                viewBox="0 30 384 452"
                xmlns="http://www.w3.org/2000/svg"
                fill="currentColor"
              >
                <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
              </svg>
              {oauthBusy === "apple"
                ? t("auth.login.googleSigningIn")
                : t("auth.login.appleCta")}
            </button>


            {/* Signing in also signs up, so this is where a new person agrees to the terms and privacy policy. */}
            <p className="pt-2 text-center text-xs leading-relaxed text-tone-400">
              {/* The links never break inside: both on the second line, or one per line on a narrow phone. */}
              {t("auth.login.consentBefore")}
              <br />
              <LocalizedLink href="/terms" className="whitespace-nowrap underline underline-offset-2 transition hover:text-accent-200">
                {t("auth.login.consentTerms")}
              </LocalizedLink>
              {t("auth.login.consentBetween")}
              <LocalizedLink href="/privacy" className="whitespace-nowrap underline underline-offset-2 transition hover:text-accent-200">
                {t("auth.login.consentPrivacy")}
              </LocalizedLink>
            </p>

          </div>
        </div>
      </div>
    </main>
  );
}
