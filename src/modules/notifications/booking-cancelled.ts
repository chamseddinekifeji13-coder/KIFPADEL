import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { resolveWhatsAppTarget } from "@/lib/phone/resolve-whatsapp-target";
import { publicEnv } from "@/lib/config/env";
import { sendTransactionalEmail } from "@/modules/notifications/email-resend";
import {
  buildDetailListHtml,
  buildGreeting,
  buildKifpadelEmailHtml,
  escapeHtml,
} from "@/modules/notifications/kifpadel-email-template";
import {
  formatAmountDt,
  formatBookingSchedule,
  formatPaymentMethodLabel,
} from "@/modules/notifications/booking-format";
import { getNotificationChannels, getWhatsAppTemplateLanguage } from "@/modules/notifications/shared";
import { sendWhatsAppTemplate } from "@/modules/notifications/whatsapp";

type NotifyBookingCancelledInput = {
  bookingId: string;
  playerId: string;
  refunded: boolean;
};

function playerWhatsAppTemplate(): string {
  return process.env.WHATSAPP_BOOKING_CANCELLED_TEMPLATE?.trim() ?? "kifpadel_booking_cancelled";
}

function clubWhatsAppTemplate(): string {
  return process.env.WHATSAPP_BOOKING_CLUB_CANCELLED_TEMPLATE?.trim() ?? "kifpadel_booking_club_cancelled";
}

/**
 * Notifications après annulation volontaire d'une place (non bloquant).
 */
export async function notifyBookingCancelled(input: NotifyBookingCancelledInput): Promise<void> {
  const channels = getNotificationChannels();
  if (!channels.whatsapp && !channels.email) {
    return;
  }

  try {
    const admin = createSupabaseAdminClient();
    const locale = publicEnv.defaultLocale;

    const { data: booking, error: bookingError } = await admin
      .from("bookings")
      .select("id, club_id, court_id, starts_at, ends_at")
      .eq("id", input.bookingId)
      .maybeSingle();

    if (bookingError || !booking) {
      console.warn("[notifyBookingCancelled] booking not found", input.bookingId);
      return;
    }

    const { data: participant } = await admin
      .from("booking_participants")
      .select("seat_index, share_price, payment_method")
      .eq("booking_id", input.bookingId)
      .eq("player_id", input.playerId)
      .maybeSingle();

    const { data: club } = await admin
      .from("clubs")
      .select("name, contact_phone, contact_email")
      .eq("id", booking.club_id)
      .maybeSingle();

    const { data: court } = await admin
      .from("courts")
      .select("label")
      .eq("id", booking.court_id)
      .maybeSingle();

    const { data: playerProfile } = await admin
      .from("profiles")
      .select("display_name, phone_e164")
      .eq("id", input.playerId)
      .maybeSingle();

    const { data: authUser } = await admin.auth.admin.getUserById(input.playerId);

    const clubName = club?.name?.trim() || "Club";
    const courtLabel = court?.label?.trim() || "Terrain";
    const playerName = playerProfile?.display_name?.trim() || "Joueur";
    const amount = formatAmountDt(participant?.share_price);
    const paymentLabel = formatPaymentMethodLabel(participant?.payment_method, locale);
    const seat = String(participant?.seat_index ?? 1);
    const { dateLine, timeRange } = formatBookingSchedule(booking.starts_at, booking.ends_at, locale);
    const refundNote =
      locale === "en"
        ? input.refunded
          ? "Your KIF tokens have been refunded."
          : "No online payment was refunded."
        : input.refunded
          ? "Tes jetons KIF ont été recrédités."
          : "Aucun paiement en ligne n'a été remboursé.";

    const playerEmail = authUser?.user?.email?.trim() ?? "";
    const playerPhone = playerProfile?.phone_e164?.trim() ?? "";
    const clubEmail = club?.contact_email?.trim() ?? "";
    const clubPhoneE164 = resolveWhatsAppTarget(club?.contact_phone);

    const playerSubject =
      locale === "en"
        ? `Booking cancelled — ${clubName}`
        : `Réservation annulée — ${clubName}`;

    const playerDetails = buildDetailListHtml([
      { label: locale === "en" ? "Club" : "Club", value: clubName },
      { label: locale === "en" ? "Date" : "Date", value: dateLine },
      { label: locale === "en" ? "Time" : "Horaire", value: timeRange },
      { label: locale === "en" ? "Court" : "Terrain", value: courtLabel },
      { label: locale === "en" ? "Seat" : "Place", value: `${seat}/4` },
      { label: locale === "en" ? "Refund" : "Remboursement", value: refundNote },
    ]);

    const playerHtml = buildKifpadelEmailHtml({
      locale,
      title: locale === "en" ? "Booking cancelled" : "Réservation annulée",
      preheader: `${clubName} · ${dateLine}`,
      greetingLine: buildGreeting(locale, playerName),
      bodyHtml:
        locale === "en"
          ? `<p style="margin:0 0 8px;">Your seat at <strong style="color:#f5f5f5;">${escapeHtml(clubName)}</strong> has been cancelled.</p>${playerDetails}`
          : `<p style="margin:0 0 8px;">Ta place à <strong style="color:#f5f5f5;">${escapeHtml(clubName)}</strong> a été annulée.</p>${playerDetails}`,
      cta: {
        label: locale === "en" ? "Book again" : "Réserver à nouveau",
        href: `${publicEnv.siteUrl}/${locale}/book`,
      },
    });

    const clubSubject =
      locale === "en"
        ? `Seat cancelled — ${playerName}`
        : `Place annulée — ${playerName}`;

    const clubDetails = buildDetailListHtml([
      { label: locale === "en" ? "Player" : "Joueur", value: playerName },
      { label: locale === "en" ? "Date" : "Date", value: `${dateLine} · ${timeRange}` },
      { label: locale === "en" ? "Court" : "Terrain", value: courtLabel },
      { label: locale === "en" ? "Seat freed" : "Place libérée", value: `${seat}/4` },
      { label: locale === "en" ? "Amount" : "Montant", value: `${amount} DT (${paymentLabel})` },
    ]);

    const clubHtml = buildKifpadelEmailHtml({
      locale,
      title: locale === "en" ? "Seat cancelled" : "Place annulée",
      preheader: `${playerName} · ${dateLine}`,
      bodyHtml:
        locale === "en"
          ? `<p style="margin:0 0 8px;">A player cancelled their seat on this slot:</p>${clubDetails}<p style="margin:16px 0 0;">The slot may be open for another player.</p>`
          : `<p style="margin:0 0 8px;">Un joueur a annulé sa place sur ce créneau :</p>${clubDetails}<p style="margin:16px 0 0;">Le créneau peut être à nouveau disponible.</p>`,
      cta: {
        label: locale === "en" ? "Club slots" : "Créneaux club",
        href: `${publicEnv.siteUrl}/${locale}/club/slots`,
      },
    });

    if (channels.whatsapp && playerPhone) {
      const wa = await sendWhatsAppTemplate(
        playerPhone,
        playerWhatsAppTemplate(),
        getWhatsAppTemplateLanguage(),
        [clubName, dateLine, timeRange, courtLabel, input.refunded ? "1" : "0"],
      );
      if (!wa.ok) {
        console.warn("[notifyBookingCancelled] player WhatsApp failed", wa.error);
      }
    }

    if (channels.whatsapp && clubPhoneE164) {
      const wa = await sendWhatsAppTemplate(
        clubPhoneE164,
        clubWhatsAppTemplate(),
        getWhatsAppTemplateLanguage(),
        [playerName, dateLine, timeRange, courtLabel, seat],
      );
      if (!wa.ok) {
        console.warn("[notifyBookingCancelled] club WhatsApp failed", wa.error);
      }
    }

    if (channels.email && playerEmail) {
      const em = await sendTransactionalEmail({ to: playerEmail, subject: playerSubject, html: playerHtml });
      if (!em.ok) {
        console.warn("[notifyBookingCancelled] player email failed", em.error);
      }
    }

    if (channels.email && clubEmail) {
      const em = await sendTransactionalEmail({ to: clubEmail, subject: clubSubject, html: clubHtml });
      if (!em.ok) {
        console.warn("[notifyBookingCancelled] club email failed", em.error);
      }
    }
  } catch (err) {
    console.error("[notifyBookingCancelled] unexpected error", err);
  }
}
