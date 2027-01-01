export type FeedbackKind = "problem" | "idea";

/** Keys the relay knows. See relay/worker.js. */
export const FEEDBACK_AREAS = [
  ["bills", "Bills"],
  ["adding", "Adding purchases"],
  ["reminders", "Reminders"],
  ["signin", "Signing in"],
  ["sharing", "Sharing"],
  ["other", "Something else"],
] as const;
export type FeedbackArea = (typeof FEEDBACK_AREAS)[number][0];

export interface Feedback {
  /** Stays the same when sending is retried, so one report never becomes two issues. */
  id: string;
  kind: FeedbackKind;
  area: FeedbackArea;
  title: string;
  what: string;
  about: { version: string; where: string; system: string };
}

/** "Android 15, Pixel 9" or "Chrome on Windows". Only what helps to find a problem. */
export function describeSystem(userAgent: string): string {
  const android = /Android (\d+)(?:[^;)]*); ([^;)]+?)(?: Build\/[^;)]*)?(?:; wv)?\)/.exec(userAgent);
  // Chrome in a browser hides the model behind "K" and always claims Android 10.
  if (android && android[2] !== "K") return `Android ${android[1]}, ${android[2]}`;
  const browser = /Edg\//.test(userAgent) ? "Edge" : /Firefox\//.test(userAgent) ? "Firefox" : /Chrome\//.test(userAgent) ? "Chrome" : /Safari\//.test(userAgent) ? "Safari" : "A browser";
  const system = /Android/.test(userAgent) ? "Android" : /iPhone|iPad/.test(userAgent) ? "iOS" : /Windows/.test(userAgent) ? "Windows" : /Mac OS X/.test(userAgent) ? "macOS" : /Linux/.test(userAgent) ? "Linux" : "";
  return system ? `${browser} on ${system}` : browser;
}

/** GitHub's own form with everything filled in, for when the relay is not set up or cannot be reached. */
export function githubFormUrl(repository: string, feedback: Feedback): string {
  const { version, where, system } = feedback.about;
  const query = new URLSearchParams({
    template: `${feedback.kind}.yml`,
    title: feedback.title,
    what: feedback.what,
    about: `Offset ${version}, ${where}, ${system}`,
  });
  return `${repository}/issues/new?${query}`;
}

export async function sendFeedback(relay: string, feedback: Feedback): Promise<{ number: number; url: string }> {
  let response: Response;
  try {
    response = await fetch(relay, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(feedback),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new Error("Could not send it. Check your connection and try again.");
  }
  const answer = await response.json().catch(() => null);
  if (!response.ok || typeof answer?.number !== "number") throw new Error(answer?.message || "Could not send it. Try again later.");
  return answer;
}
