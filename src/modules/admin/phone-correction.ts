import { isLocale, type Locale } from "@/i18n/config";
import { isUuidString } from "@/lib/uuid-utils";

export const PHONE_CORRECTION_MAX_LENGTH = 1000;
export type PhoneCorrectionKind = "missing" | "incorrect";
export type PhoneCorrectionState = {
  status: "idle" | "error" | "sent";
  code?: "invalid" | "unauthorized" | "unavailable" | "noEmail" | "notConfigured" | "recent" | "sendFailed" | "accepted" | "auditWarning";
};

export function parsePhoneCorrectionInput(formData: FormData): {
  locale: Locale;
  playerId: string;
  kind: PhoneCorrectionKind;
  message: string;
} | null {
  const locale = formData.get("locale");
  const playerId = formData.get("player_id");
  const kind = formData.get("kind");
  const message = formData.get("message");
  if (
    typeof locale !== "string" || !isLocale(locale) ||
    typeof playerId !== "string" || !isUuidString(playerId) ||
    (kind !== "missing" && kind !== "incorrect") ||
    typeof message !== "string" || message.trim().length < 3 ||
    message.trim().length > PHONE_CORRECTION_MAX_LENGTH
  ) return null;
  return { locale, playerId: playerId.trim(), kind, message: message.trim() };
}
