import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";

/** Opens the system share sheet, or copies the text where there is none. */
export async function shareText(title: string, text: string): Promise<"shared" | "copied" | "cancelled"> {
  const native = Capacitor.isNativePlatform();
  if (native || typeof navigator.share === "function") {
    try {
      if (native) await Share.share({ title, text });
      else await navigator.share({ title, text });
      return "shared";
    } catch (error) {
      if (/cancel|abort/i.test(`${(error as Error)?.name} ${(error as Error)?.message}`)) return "cancelled";
      if (native) throw error;
    }
  }
  await navigator.clipboard.writeText(text);
  return "copied";
}
