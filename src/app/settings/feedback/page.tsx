"use client";

import { useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Bug, Check, ExternalLink, Lightbulb } from "lucide-react";
import { version } from "../../../../package.json";
import { BackTitle, Card, primaryButton, quietButton } from "../../../components/offset-ui";
import { describeSystem, Feedback, FEEDBACK_AREAS, FeedbackArea, FeedbackKind, githubFormUrl, sendFeedback } from "../../../lib/feedback";
import { siteConfig } from "../../../lib/siteConfig";
import { cn } from "../../../lib/utils";

const newDraft = (): Feedback => ({
  id: crypto.randomUUID(),
  kind: "problem",
  area: "other",
  title: "",
  what: "",
  about: { version, where: Capacitor.isNativePlatform() ? "Android app" : "Website", system: describeSystem(navigator.userAgent) },
});

const KINDS = [["problem", "A problem", Bug], ["idea", "An idea", Lightbulb]] as const;

export default function FeedbackPage() {
  const [draft, setDraft] = useState(newDraft);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ number: number; url: string } | null>(null);
  const relay: string = siteConfig.feedbackRelay;
  const problem = draft.kind === "problem";
  const change = (next: Partial<Feedback>) => setDraft((current) => ({ ...current, ...next }));
  const ready = draft.title.trim() && draft.what.trim();

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending || !ready) return;
    if (!relay) return void window.open(githubFormUrl(siteConfig.repository, draft), "_blank", "noopener");
    setSending(true);
    setError(null);
    try {
      setSent(await sendFeedback(relay, draft));
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <div className="mx-auto w-full max-w-xl">
        <BackTitle href="/settings" title="Thank you" />
        <Card className="mt-6 space-y-5">
          <span className="grid size-16 place-items-center rounded-3xl bg-good/15 text-good"><Check className="size-8" strokeWidth={2.5} /></span>
          <p role="status" className="text-lg">Your feedback is number <strong>#{sent.number}</strong>. Anyone can follow it on GitHub, and it is closed once it is done.</p>
          <a href={sent.url} target="_blank" rel="noreferrer" className={primaryButton}>See it on GitHub <ExternalLink className="size-5" /></a>
          <button onClick={() => { setDraft(newDraft()); setSent(null); }} className={quietButton}>Send another</button>
        </Card>
      </div>
    );
  }

  const field = "rounded-3xl bg-card px-[22px] py-4 focus-within:ring-2 focus-within:ring-brand";
  const input = "mt-1 block w-full bg-transparent text-lg outline-none placeholder:text-zinc-500";
  const chosen = (on: boolean) => on ? "bg-cream text-ink" : "bg-card text-cream";

  return (
    <div className="mx-auto w-full max-w-xl">
      <BackTitle href="/settings" title="Send feedback" note="Something broken, or missing? Tell us." />
      <form onSubmit={send} className="mt-6 space-y-6">
        <div role="group" aria-label="What kind of feedback" className="grid grid-cols-2 gap-3">
          {KINDS.map(([kind, label, Icon]) => (
            <button key={kind} type="button" aria-pressed={draft.kind === kind} onClick={() => change({ kind: kind as FeedbackKind })} className={cn("flex h-[58px] items-center justify-center gap-2.5 rounded-full text-[17px] font-semibold transition active:scale-95", chosen(draft.kind === kind))}>
              <Icon className="size-5" /> {label}
            </button>
          ))}
        </div>

        <div>
          <p id="area-label" className="mb-3 px-1.5 text-[15px] text-soft">What is it about?</p>
          <div role="group" aria-labelledby="area-label" className="flex flex-wrap gap-2.5">
            {FEEDBACK_AREAS.map(([area, label]) => (
              <button key={area} type="button" aria-pressed={draft.area === area} onClick={() => change({ area: area as FeedbackArea })} className={cn("h-[46px] rounded-full px-5 text-base font-semibold transition active:scale-95", chosen(draft.area === area))}>{label}</button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <div className={field}>
            <label htmlFor="title" className="text-sm text-soft">In a few words</label>
            <input id="title" required maxLength={120} autoComplete="off" value={draft.title} onChange={(event) => change({ title: event.target.value })} placeholder={problem ? "Bill shows the wrong month" : "Split one purchase in two"} className={cn(input, "font-semibold placeholder:font-normal")} />
          </div>
          <div className={field}>
            <label htmlFor="what" className="text-sm text-soft">{problem ? "What did you do, and what happened?" : "What would it help you do?"}</label>
            <textarea id="what" required rows={5} maxLength={4000} value={draft.what} onChange={(event) => change({ what: event.target.value })} className={cn(input, "resize-none leading-relaxed")} />
          </div>
        </div>

        <div className="space-y-2 rounded-3xl bg-due/15 p-5 text-base text-due">
          <p className="font-semibold">This will be public on GitHub.</p>
          <p>Leave out names, amounts and card details.</p>
        </div>
        <p className="px-1.5 text-sm text-soft">Sent with it: Offset {draft.about.version}, {draft.about.where}, {draft.about.system}. Nothing from your account.</p>

        {error && (
          <div role="alert" className="space-y-3 rounded-3xl bg-bad/15 p-5 text-base text-bad">
            <p>{error}</p>
            <a href={githubFormUrl(siteConfig.repository, draft)} target="_blank" rel="noreferrer" className="inline-block font-semibold underline underline-offset-4">Send it on GitHub instead</a>
          </div>
        )}
        <button type="submit" disabled={sending || !ready} className={cn(primaryButton, "h-16 bg-brand text-[19px]")}>{sending ? "Sending..." : relay ? "Send feedback" : <>Continue on GitHub <ExternalLink className="size-5" /></>}</button>
      </form>
    </div>
  );
}
