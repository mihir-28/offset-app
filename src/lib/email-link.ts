const APP_ID = "com.afterthought.offset";
const EMAIL_KEY = "offset-sign-in-email";

/**
 * Emailed links open in a browser. On Android, this address hands the link to the installed app.
 * Naming the package means no other app can claim it.
 */
export function buildAppLink(signInLink: string): string {
  const fallback = new URL(signInLink);
  fallback.searchParams.delete("from");
  return `intent://login?link=${encodeURIComponent(signInLink)}#Intent;scheme=${APP_ID};package=${APP_ID};S.browser_fallback_url=${encodeURIComponent(fallback.href)};end`;
}

/** The sign-in link inside an app address, or null for anything that did not come from our site. */
export function readAppLink(appUrl: string, siteUrl: string): string | null {
  try {
    const url = new URL(appUrl);
    if (url.protocol !== `${APP_ID}:`) return null;
    const link = url.searchParams.get("link");
    return link && new URL(link).origin === new URL(siteUrl).origin ? link : null;
  } catch {
    return null;
  }
}

// Firebase wants the address again when the link is opened, to prove the same person asked for it.
export const rememberEmail = (email: string) => { try { localStorage.setItem(EMAIL_KEY, email); } catch { /* asked for again instead */ } };
export const recallEmail = (): string => { try { return localStorage.getItem(EMAIL_KEY) || ""; } catch { return ""; } };
export const forgetEmail = () => { try { localStorage.removeItem(EMAIL_KEY); } catch { /* nothing stored */ } };
