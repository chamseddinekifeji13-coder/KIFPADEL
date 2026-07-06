"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Phone,
  Shield,
  ChevronDown,
  Filter,
  Loader2,
  Banknote,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { isParticipantPaymentPending } from "@/domain/rules/booking-participant";
import { reliabilityFromTrustScore } from "@/domain/rules/trust";
import {
  confirmParticipantArrivalAction,
  confirmParticipantPaymentAction,
  reportParticipantNoShowAction,
} from "@/modules/clubs/actions";
import { DEFAULT_BOOKING_DURATION_MINUTES } from "@/modules/bookings/constants";

type Booking = {
  id: string;
  bookingId: string;
  seatIndex: number;
  time: string;
  endTime: string;
  court: string;
  player: {
    id: string;
    name: string;
    trustScore: number;
    phone: string;
  };
  status: "confirmed" | "pending" | "cancelled" | "completed" | "no_show";
  paymentMethod: "online" | "on_site";
  paymentConfirmedAt: string | null;
  amount: number;
};

type WeekDayStripItem = {
  ymd: string;
  weekdayShort: string;
  dayOfMonth: number;
};

type SlotsManagerProps = {
  bookings: Booking[];
  courts: string[];
  labels: Record<string, string>;
  /** Pré-calculé côté serveur (UTC) — évite #418 hydration sur toLocaleDateString + new Date() client. */
  weekDays: WeekDayStripItem[];
  locale: string;
  selectedDate: string;
};

export function SlotsManager({
  bookings,
  courts,
  labels,
  weekDays,
  locale,
  selectedDate,
}: SlotsManagerProps) {
  const [filterCourt, setFilterCourt] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string | null>(null);

  const filteredBookings = bookings.filter((b) => {
    if (filterCourt && b.court !== filterCourt) return false;
    if (filterStatus && b.status !== filterStatus) return false;
    return true;
  });

  const statusCounts = {
    confirmed: bookings.filter((booking) => booking.status === "confirmed").length,
    pending: bookings.filter((booking) => booking.status === "pending").length,
    blocked: bookings.filter((booking) => booking.status === "no_show").length,
    available: Math.max(
      courts.length * Math.round((12 * 60) / DEFAULT_BOOKING_DURATION_MINUTES) - bookings.length,
      0
    ),
  };

  return (
    <div className="space-y-6">
      {/* Date Selector */}
      <div className="flex items-center gap-4 overflow-x-auto pb-2">
        {weekDays.map((day) => {
          const isSelected = day.ymd === selectedDate;
          return (
            <Link
              key={day.ymd}
              href={`/${locale}/club/slots?date=${day.ymd}`}
              className={cn(
                "flex flex-col items-center px-4 py-3 rounded-xl transition-all min-w-[60px]",
                isSelected
                  ? "bg-[var(--gold)] text-white"
                  : "bg-[var(--surface)] border border-[var(--border)] text-[var(--foreground-muted)] hover:border-[var(--gold)]/30"
              )}
            >
              <span className="text-[10px] uppercase font-bold tracking-wider">{day.weekdayShort}</span>
              <span className="text-xl font-bold">{day.dayOfMonth}</span>
            </Link>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 overflow-x-auto">
        <div className="flex items-center gap-2 text-[var(--foreground-muted)]">
          <Filter className="h-4 w-4" />
          <span className="text-xs font-medium">{labels.slotsFiltersLabel}:</span>
        </div>
        
        <select
          value={filterCourt ?? ""}
          onChange={(e) => setFilterCourt(e.target.value || null)}
          className="h-8 px-3 pr-8 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-foreground text-xs font-medium appearance-none cursor-pointer"
        >
          <option value="">{labels.slotsAllCourts}</option>
          {courts.map((court) => (
            <option key={court} value={court}>{court}</option>
          ))}
        </select>

        <select
          value={filterStatus ?? ""}
          onChange={(e) => setFilterStatus(e.target.value || null)}
          className="h-8 px-3 pr-8 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-foreground text-xs font-medium appearance-none cursor-pointer"
        >
          <option value="">{labels.slotsAllStatuses}</option>
          <option value="confirmed">{labels.slotsStatusConfirmed}</option>
          <option value="pending">{labels.slotsStatusPendingPayment}</option>
          <option value="cancelled">{labels.slotsStatusCancelled}</option>
          <option value="no_show">{labels.slotsStatusNoShow}</option>
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatusPill label={labels.slotsStatusConfirmed} value={statusCounts.confirmed} className="text-[var(--success)] border-[var(--success)]/25 bg-[var(--success)]/10" />
        <StatusPill label={labels.slotsStatusPendingPayment} value={statusCounts.pending} className="text-[var(--warning)] border-[var(--warning)]/25 bg-[var(--warning)]/10" />
        <StatusPill label={labels.slotsStatusBlocked} value={statusCounts.blocked} className="text-[var(--danger)] border-[var(--danger)]/25 bg-[var(--danger)]/10" />
        <StatusPill label={labels.slotsStatusAvailable} value={statusCounts.available} className="text-slate-200 border-[var(--border)] bg-[var(--surface)]" />
      </div>

      {/* Bookings List */}
      <div className="space-y-3">
        {filteredBookings.map((booking) => (
          <BookingCard key={booking.id} booking={booking} labels={labels} />
        ))}

        {filteredBookings.length === 0 && (
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-8 text-center">
            <Calendar className="h-8 w-8 text-[var(--foreground-muted)] mx-auto mb-3" />
            <p className="text-white font-medium">{labels.slotsNoBookingsTitle}</p>
            <p className="text-sm text-[var(--foreground-muted)] mt-1">
              {labels.slotsNoBookingsSubtitle}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function BookingCard({ booking, labels }: { booking: Booking; labels: Record<string, string> }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [expanded, setExpanded] = useState(false);
  const [actionState, setActionState] = useState<"idle" | "success" | "error">("idle");
  const [actionMessage, setActionMessage] = useState("");

  const reliability = reliabilityFromTrustScore(booking.player.trustScore);

  const trustColors: Record<string, string> = {
    healthy: "text-[var(--success)] bg-[var(--success)]/10",
    warning: "text-[var(--warning)] bg-[var(--warning)]/10",
    restricted: "text-[var(--danger)] bg-[var(--danger)]/10",
    blacklisted: "text-[var(--danger)] bg-[var(--danger)]/10",
  };

  const trustLabels: Record<string, string> = {
    healthy: labels.playersReliable,
    warning: labels.playersWarning,
    restricted: labels.playersRestricted,
    blacklisted: labels.playersRestricted,
  };

  const paymentPending = isParticipantPaymentPending(booking.status, booking.paymentConfirmedAt);

  const handleConfirmPayment = () => {
    startTransition(async () => {
      const result = await confirmParticipantPaymentAction(booking.id);
      if (result.ok) {
        setActionState("success");
        setActionMessage(labels.paymentConfirmedMessage);
        router.refresh();
      } else {
        setActionState("error");
        setActionMessage(result.error);
      }
    });
  };

  const handleConfirmArrival = () => {
    startTransition(async () => {
      const result = await confirmParticipantArrivalAction(booking.id);
      if (result.ok) {
        setActionState("success");
        setActionMessage(labels.arrivalConfirmedMessage);
        router.refresh();
      } else {
        setActionState("error");
        setActionMessage(result.error);
      }
    });
  };

  const handleReportNoShow = () => {
    startTransition(async () => {
      const result = await reportParticipantNoShowAction(booking.id);
      if (result.ok) {
        setActionState("success");
        setActionMessage(labels.noShowReportedMessage);
        router.refresh();
      } else {
        setActionState("error");
        setActionMessage(result.error);
      }
    });
  };

  const canConfirmPayment = paymentPending;
  const canConfirmArrival =
    !paymentPending && (booking.status === "confirmed" || booking.status === "pending");
  const canReportNoShow = booking.status === "confirmed" || booking.status === "pending";

  return (
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl overflow-hidden">
      {/* Main Row */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full p-4 flex items-center gap-4 hover:bg-[var(--surface-elevated)] transition-colors text-left"
      >
        {/* Time Block */}
        <div className="text-center min-w-[60px] p-2 rounded-xl bg-[var(--background)]">
          <p className="text-lg font-bold text-white">{booking.time}</p>
          <p className="text-[10px] text-[var(--foreground-muted)]">{booking.endTime}</p>
        </div>

        {/* Player Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-bold text-white truncate">{booking.player.name}</p>
            <span className={cn("text-[9px] font-bold uppercase px-2 py-0.5 rounded-full", trustColors[reliability])}>
              {trustLabels[reliability]}
            </span>
          </div>
          <p className="text-sm text-[var(--foreground-muted)]">
            {booking.court} · Place {booking.seatIndex}/4
          </p>
        </div>

        {/* Payment & Status */}
        <div className="flex items-center gap-3">
          <span className={cn("text-[9px] font-bold uppercase tracking-wider px-2 py-1 rounded-full", statusChipClass(booking.status))}>
            {statusLabel(booking.status, labels)}
          </span>
          {booking.paymentMethod === "online" ? (
            <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-1 rounded-full bg-[var(--success)]/10 text-[var(--success)]">
              {labels.paymentOnline}
            </span>
          ) : (
            <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-1 rounded-full bg-[var(--warning)]/10 text-[var(--warning)]">
              {labels.paymentAtClub}
            </span>
          )}
          {booking.status === "completed" ? (
            <CheckCircle2 className="h-5 w-5 text-[var(--success)]" />
          ) : booking.status === "no_show" ? (
            <XCircle className="h-5 w-5 text-[var(--danger)]" />
          ) : (
            <Clock className="h-5 w-5 text-[var(--warning)]" />
          )}
          <ChevronDown className={cn("h-4 w-4 text-[var(--foreground-muted)] transition-transform", expanded && "rotate-180")} />
        </div>
      </button>

      {/* Expanded Details */}
      {expanded && (
        <div className="px-4 pb-4 space-y-4 border-t border-[var(--border)] pt-4">
          {/* Player Details */}
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-[var(--background)]">
              <Phone className="h-4 w-4 text-[var(--foreground-muted)]" />
              <div>
                <p className="text-[10px] text-[var(--foreground-muted)] uppercase tracking-wider">{labels.phoneLabel}</p>
                <p className="text-sm font-medium text-white">{booking.player.phone}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-xl bg-[var(--background)]">
              <Shield className="h-4 w-4 text-[var(--foreground-muted)]" />
              <div>
                <p className="text-[10px] text-[var(--foreground-muted)] uppercase tracking-wider">{labels.trustScoreLabel}</p>
                <p className={cn("text-sm font-bold", trustColors[reliability].split(" ")[0])}>
                  {booking.player.trustScore}/100
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-xl bg-[var(--background)] col-span-2">
              <Banknote className="h-4 w-4 text-[var(--foreground-muted)]" />
              <div>
                <p className="text-[10px] text-[var(--foreground-muted)] uppercase tracking-wider">{labels.shareAmountLabel}</p>
                <p className="text-sm font-bold text-white">{booking.amount} DT</p>
              </div>
            </div>
          </div>

          {/* Trust Warning */}
          {reliability !== "healthy" && (
            <div className="flex items-start gap-3 p-3 rounded-xl bg-[var(--warning)]/5 border border-[var(--warning)]/20">
              <AlertTriangle className="h-4 w-4 text-[var(--warning)] mt-0.5" />
              <div>
                <p className="text-sm font-medium text-[var(--warning)]">{labels.watchPlayerTitle}</p>
                <p className="text-xs text-[var(--foreground-muted)] mt-0.5">
                  {reliability === "warning" && labels.watchPlayerWarning}
                  {reliability === "restricted" && labels.watchPlayerRestricted}
                </p>
              </div>
            </div>
          )}

          {/* Action Feedback */}
          {actionState !== "idle" && (
            <div className={cn(
              "flex items-center gap-2 p-3 rounded-xl border",
              actionState === "success" 
                ? "bg-[var(--success)]/5 border-[var(--success)]/20 text-[var(--success)]"
                : "bg-[var(--danger)]/5 border-[var(--danger)]/20 text-[var(--danger)]"
            )}>
              {actionState === "success" ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <XCircle className="h-4 w-4" />
              )}
              <p className="text-sm font-medium">{actionMessage}</p>
            </div>
          )}

          {/* Actions */}
          {actionState === "idle" && (canConfirmPayment || canConfirmArrival || canReportNoShow) && (
            <div className="flex flex-col gap-3 sm:flex-row">
              {canConfirmPayment && (
                <button
                  onClick={handleConfirmPayment}
                  disabled={isPending}
                  className="flex-1 h-11 rounded-xl bg-[var(--gold)]/15 text-[var(--gold)] font-bold text-sm hover:bg-[var(--gold)]/25 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Banknote className="h-4 w-4" />
                      {labels.confirmPaymentCta}
                    </>
                  )}
                </button>
              )}
              {canConfirmArrival && (
                <button
                  onClick={handleConfirmArrival}
                  disabled={isPending}
                  className="flex-1 h-11 rounded-xl bg-[var(--success)]/10 text-[var(--success)] font-bold text-sm hover:bg-[var(--success)]/20 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      {labels.confirmArrivalCta}
                    </>
                  )}
                </button>
              )}
              {canReportNoShow && (
                <button
                  onClick={handleReportNoShow}
                  disabled={isPending}
                  className="flex-1 h-11 rounded-xl bg-[var(--danger)]/10 text-[var(--danger)] font-bold text-sm hover:bg-[var(--danger)]/20 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <XCircle className="h-4 w-4" />
                      {labels.reportNoShowCta}
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StatusPill({ label, value, className }: { label: string; value: number; className: string }) {
  return (
    <div className={cn("rounded-xl border px-3 py-2", className)}>
      <p className="text-xs font-black">{value}</p>
      <p className="text-[10px] uppercase tracking-wider">{label}</p>
    </div>
  );
}

function statusChipClass(status: Booking["status"]) {
  if (status === "confirmed") return "bg-[var(--success)]/10 text-[var(--success)]";
  if (status === "pending") return "bg-[var(--warning)]/10 text-[var(--warning)]";
  if (status === "cancelled") return "bg-slate-500/15 text-slate-300";
  if (status === "no_show") return "bg-[var(--danger)]/10 text-[var(--danger)]";
  return "bg-slate-500/10 text-slate-300";
}

function statusLabel(status: Booking["status"], labels: Record<string, string>) {
  if (status === "confirmed") return labels.slotsStatusConfirmed;
  if (status === "pending") return labels.slotsStatusPendingPayment;
  if (status === "cancelled") return labels.slotsStatusCancelled;
  if (status === "no_show") return labels.slotsStatusNoShow;
  if (status === "completed") return labels.statusCompleted;
  return status;
}
