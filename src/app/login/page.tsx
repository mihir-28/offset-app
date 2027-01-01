"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { isSignInWithEmailLink } from "firebase/auth";
import { Capacitor } from "@capacitor/core";
import { ArrowLeft, Eye, EyeOff, Mail, MailCheck } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { BrandMark } from "../../components/brand-mark";
import { LoginStory } from "../../components/login-story";
import { primaryButton, quietButton, roundButton } from "../../components/offset-ui";
import { useAuth } from "../../context/auth-context";
import { auth, isConfigValid } from "../../lib/firebase";
import { buildAppLink, recallEmail } from "../../lib/email-link";
import { cn } from "../../lib/utils";

// "link" confirms the address when an emailed link is opened on another device.
type Flow = "signin" | "signup" | "reset" | "link";
type Step = "name" | "email" | "password";

// One question per screen.
const STEPS: Record<Flow, Step[]> = {
  signin: ["email", "password"],
  signup: ["name", "email", "password"],
  reset: ["email"],
  link: ["email"],
};
const FINISH: Record<Flow, [string, string]> = {
  signin: ["Sign in", "Signing in..."],
  signup: ["Create account", "Creating..."],
  reset: ["Send reset link", "Sending..."],
  link: ["Sign in", "Signing in..."],
};

function explain(error: unknown): string {
  switch ((error as { code?: string })?.code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found": return "That email and password do not match. Try again, or sign in with a link or Google.";
    case "auth/email-already-in-use": return "This email already has an account. Sign in, or use Google if you joined that way.";
    case "auth/invalid-email": return "Check the email address.";
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements": return "Choose a stronger password, with at least 8 characters.";
    case "auth/invalid-action-code":
    case "auth/expired-action-code": return "This link has expired or was already used. Ask for a new one.";
    case "auth/quota-exceeded": return "No more sign-in emails can be sent today. Use your password or Google.";
    case "auth/too-many-requests": return "Too many tries. Wait a few minutes, then try again.";
    case "auth/network-request-failed": return "No connection. Check your internet and try again.";
    case "auth/operation-not-allowed": return "Email sign-in is not switched on yet. Use Google for now.";
    default: return "Could not sign in. Try again.";
  }
}

export default function LoginPage() {
  const { loginWithGoogle, loginWithEmail, signUpWithEmail, resetPassword, sendEmailLink, finishEmailLink, appLink, setAppLink } = useAuth();
  const still = useReducedMotion();
  const [flow, setFlow] = useState<Flow | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [sent, setSent] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [openInApp, setOpenInApp] = useState<string | null>(null);

  const finish = useCallback(async (address: string, signInLink: string) => {
    setLoading(true);
    setError(null);
    try {
      await finishEmailLink(address, signInLink);
    } catch (err) {
      console.error("Link sign-in failed:", (err as { code?: string })?.code);
      const wrongAddress = (err as { code?: string })?.code === "auth/invalid-email";
      setError(wrongAddress ? "That is not the address the link was sent to." : explain(err));
      if (!wrongAddress) { setFlow(null); setLink(null); }
      setLoading(false);
    }
  }, [finishEmailLink]);

  const openLink = useCallback((signInLink: string) => {
    const address = recallEmail();
    if (address) return void finish(address, signInLink);
    setLink(signInLink);
    setFlow("link");
    setStepIndex(0);
  }, [finish]);

  // Opened from an email, in a browser.
  useEffect(() => {
    if (!isConfigValid || Capacitor.isNativePlatform()) return;
    const href = window.location.href;
    if (!isSignInWithEmailLink(auth, href)) return;
    // The code works once, so keep it out of the history and the address bar.
    window.history.replaceState(null, "", "/login");
    const fromApp = new URL(href).searchParams.get("from") === "app" && /android/i.test(navigator.userAgent);
    queueMicrotask(() => { if (fromApp) setOpenInApp(href); else openLink(href); });
  }, [openLink]);

  // Handed over to the Android app.
  useEffect(() => {
    if (!appLink) return;
    queueMicrotask(() => {
      setAppLink(null);
      if (isSignInWithEmailLink(auth, appLink)) openLink(appLink);
    });
  }, [appLink, setAppLink, openLink]);

  const requestLink = async () => {
    setLoading(true);
    setError(null);
    try {
      await sendEmailLink(email);
      setSent(true);
    } catch (err) {
      console.error("Sending the link failed:", (err as { code?: string })?.code);
      setError(explain(err));
    } finally {
      setLoading(false);
    }
  };

  const go = (nextFlow: Flow | null, nextStep = 0) => {
    setFlow(nextFlow);
    setStepIndex(nextStep);
    setError(null);
    setNotice(null);
    setSent(false);
  };

  const handleGoogle = async () => {
    setLoading(true);
    setError(null);
    try {
      await loginWithGoogle();
      // layout-wrapper.tsx redirects once the account is ready.
    } catch (err) {
      const code = (err as { code?: string })?.code;
      // Closing the Google window is a choice, not an error.
      if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") setError(explain(err));
      setLoading(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!flow || loading) return;
    setError(null);
    setNotice(null);
    if (stepIndex < STEPS[flow].length - 1) return setStepIndex(stepIndex + 1);
    if (flow === "link") return void (link && await finish(email, link));
    if (flow === "signup" && password.length < 8) return setError("Use at least 8 characters.");

    setLoading(true);
    try {
      if (flow === "signin") await loginWithEmail(email, password);
      if (flow === "signup") await signUpWithEmail(name, email, password);
      if (flow === "reset") {
        await resetPassword(email);
        setNotice("If that email has an account, a reset link is on its way. Check your spam folder too.");
        setLoading(false);
      }
    } catch (err) {
      console.error("Email sign-in failed:", (err as { code?: string })?.code);
      setError(explain(err));
      setLoading(false);
    }
  };

  const messages = (
    <>
      {error && <p role="alert" className="rounded-3xl bg-bad/15 p-5 text-base text-bad">{error}</p>}
      {notice && <p role="status" className="rounded-3xl bg-good/15 p-5 text-base text-good">{notice}</p>}
    </>
  );

  const screen = "mx-auto flex min-h-[calc(100dvh-var(--safe-area-inset-top,env(safe-area-inset-top,0px)))] w-full max-w-md flex-col px-6 pt-6 pb-[calc(20px+var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px)))]";

  if (openInApp) {
    return (
      <main className={screen}>
        <BrandMark className="mt-[12vh] w-28" />
        <h1 className="display mt-10 text-[40px]">You&apos;re almost in.</h1>
        <p className="mt-4 text-[17px] text-soft">Finish signing in inside the Offset app.</p>
        <div className="mt-auto space-y-2 pt-8">
          <a href={buildAppLink(openInApp)} className={cn(primaryButton, "h-16 bg-brand text-[19px]")}>Open Offset</a>
          <button onClick={() => { const signInLink = openInApp; setOpenInApp(null); openLink(signInLink); }} className="h-12 w-full text-base font-semibold text-soft">Sign in on this browser instead</button>
        </div>
      </main>
    );
  }

  if (sent) {
    return (
      <main className={screen}>
        <button onClick={() => setSent(false)} aria-label="Back" className={roundButton}><ArrowLeft className="size-[22px]" /></button>
        <span className="mt-12 grid size-24 place-items-center rounded-[32px] bg-brand text-ink"><MailCheck className="size-11" /></span>
        <h1 className="display mt-8 text-[40px]">Check your email</h1>
        <p role="status" className="mt-4 text-[17px] leading-relaxed text-soft">We sent a sign-in link to <span className="font-semibold wrap-anywhere text-cream">{email}</span>. Open it on this device. It works once.</p>
        <p className="mt-4 text-[17px] text-soft">Nothing there? Look in your spam folder.</p>
        <div className="mt-auto pt-8"><button onClick={() => setSent(false)} className={cn(quietButton, "h-16")}>Use password instead</button></div>
      </main>
    );
  }

  if (!flow) {
    return (
      <main className={screen}>
        <div className="mb-8 flex items-center gap-2.5"><BrandMark className="size-8" /><span className="display text-[22px]">Offset</span></div>
        <h1 className="sr-only">Offset. Know how much of your card bill is really yours.</h1>
        <LoginStory />
        <div className="mt-8 space-y-3">
          {!isConfigValid && <p role="alert" className="rounded-3xl bg-due/15 p-5 text-base text-due">Sign-in is not set up in this build. Check the Firebase settings and rebuild.</p>}
          {messages}
          <button onClick={() => void handleGoogle()} disabled={loading || !isConfigValid} className={cn(primaryButton, "h-16 gap-3")}>
            <svg className="size-6" viewBox="0 0 24 24" width="24" height="24" xmlns="http://www.w3.org/2000/svg">
                <g transform="matrix(1, 0, 0, 1, 0, 0)">
                  <path d="M21.35,11.1H12v2.7h5.38c-0.24,1.28 -0.96,2.37 -2.04,3.1v2.58h3.3c1.93,-1.78 3.04,-4.4 3.04,-7.4C21.68,11.72 21.56,11.37 21.35,11.1z" fill="#4285F4" />
                  <path d="M12,20.8c2.43,0 4.47,-0.8 5.96,-2.2l-3.3,-2.58c-0.92,0.62 -2.1,1.0 -2.66,1.0c-2.43,0 -4.5,-1.64 -5.24,-3.84H3.34v2.64C4.84,18.8 8.16,20.8 12,20.8z" fill="#34A853" />
                  <path d="M6.76,13.18C6.56,12.58 6.56,11.42 6.76,10.82V8.18H3.34c-0.67,1.34 -1.06,2.83 -1.06,4.4c0,1.57 0.39,3.06 1.06,4.4L6.76,13.18z" fill="#FBBC05" />
                  <path d="M12,6.48c1.33,0 2.52,0.46 3.46,1.35l2.6,-2.6C16.47,3.64 14.43,2.8 12,2.8C8.16,2.8 4.84,4.8 3.34,7.82l3.42,2.64C7.5,8.22 9.57,6.48 12,6.48z" fill="#EA4335" />
                </g>
              </svg>
            {loading ? "Signing in..." : "Continue with Google"}
          </button>
          <button onClick={() => go("signup")} disabled={loading || !isConfigValid} className={cn(quietButton, "h-16 gap-3")}><Mail className="size-[22px]" /> Sign up with email</button>
          <button onClick={() => go("signin")} disabled={loading || !isConfigValid} className="h-12 w-full text-base text-soft">Already have an account? <span className="font-semibold text-cream">Sign in</span></button>
          <p className="text-center text-sm text-balance text-zinc-500">
            You agree to our <Link href="/terms" className="py-3 font-medium whitespace-nowrap text-soft">Terms</Link> and <Link href="/privacy" className="py-3 font-medium whitespace-nowrap text-soft">Privacy Policy</Link>
          </p>
        </div>
      </main>
    );
  }

  const steps = STEPS[flow];
  const step = steps[stepIndex];
  const last = stepIndex === steps.length - 1;
  const questions: Record<Step, { title: string; note?: string }> = {
    name: { title: "What should we call you?" },
    email: flow === "reset" ? { title: "Forgot your password?", note: "We will email you a link to set a new one." } : flow === "link" ? { title: "Confirm your email", note: "The one your link was sent to." } : { title: "What's your email?" },
    password: flow === "signup" ? { title: "Choose a password", note: "At least 8 characters." } : { title: "Enter your password", note: email },
  };
  const question = questions[step];
  const input = "h-16 min-w-0 flex-1 bg-transparent text-[26px] font-semibold text-cream caret-brand outline-none placeholder:font-normal placeholder:text-zinc-500";

  return (
    <main className={screen}>
      <div className="grid grid-cols-[48px_1fr_48px] items-center gap-5">
        <button onClick={() => stepIndex > 0 ? go(flow, stepIndex - 1) : flow === "reset" ? go("signin", 1) : go(null)} aria-label="Back" className={roundButton}><ArrowLeft className="size-[22px]" /></button>
        {steps.length > 1 && (
          <div role="img" aria-label={`Step ${stepIndex + 1} of ${steps.length}`} className="flex justify-center gap-2">
            {steps.map((item, index) => <span key={item} className={cn("h-2 rounded-full transition-all duration-300", index === stepIndex ? "w-8 bg-brand" : index < stepIndex ? "w-2 bg-brand" : "w-2 bg-line")} />)}
          </div>
        )}
      </div>

      <form onSubmit={submit} className="flex flex-1 flex-col">
        <motion.div key={`${flow}-${step}`} initial={still ? false : { opacity: 0, x: 28 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }} className="pt-12">
          <h1 className="display text-[38px]">{question.title}</h1>
          {question.note && <p id="note" className="mt-3 truncate text-[17px] text-soft">{question.note}</p>}
          <div className="mt-8 flex items-center gap-2 border-b-2 border-line focus-within:border-brand">
            {step === "name" && <input autoFocus required maxLength={60} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} aria-label="Your name" placeholder="Your name" className={input} />}
            {step === "email" && <input autoFocus required type="email" inputMode="email" autoCapitalize="none" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} aria-label="Email" placeholder="you@email.com" className={input} />}
            {step === "password" && (
              <>
                {/* Lets password managers pair the password with its email. */}
                <input type="email" autoComplete="username" value={email} readOnly tabIndex={-1} aria-hidden="true" className="sr-only" />
                <input autoFocus required type={visible ? "text" : "password"} autoComplete={flow === "signup" ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} aria-label="Password" aria-describedby="note" placeholder="Password" className={input} />
                <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? "Hide password" : "Show password"} className="grid size-12 shrink-0 place-items-center text-soft">{visible ? <EyeOff className="size-6" /> : <Eye className="size-6" />}</button>
              </>
            )}
          </div>
          {step === "password" && flow === "signin" && (
            <div className="mt-3 flex flex-wrap justify-between gap-x-4">
              <button type="button" onClick={() => void requestLink()} disabled={loading} className="h-12 text-base font-semibold text-brand">Email me a link instead</button>
              <button type="button" onClick={() => go("reset")} className="h-12 text-base font-semibold text-soft">Forgot it?</button>
            </div>
          )}
          <div className="mt-6 space-y-3">{messages}</div>
        </motion.div>

        <div className="mt-auto space-y-2 pt-8">
          <button type="submit" disabled={loading} className={cn(primaryButton, "h-16 bg-brand text-[19px]")}>{last ? FINISH[flow][loading ? 1 : 0] : "Continue"}</button>
          {(flow === "signin" || flow === "signup") && <button type="button" onClick={() => go(flow === "signin" ? "signup" : "signin")} className="h-12 w-full text-base text-soft">{flow === "signin" ? "New here? " : "Already have an account? "}<span className="font-semibold text-cream">{flow === "signin" ? "Create an account" : "Sign in"}</span></button>}
        </div>
      </form>
    </main>
  );
}
