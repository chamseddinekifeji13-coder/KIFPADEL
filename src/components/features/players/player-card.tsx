import frPlayer from "@/i18n/locales/fr/player.json";
import enPlayer from "@/i18n/locales/en/player.json";
import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Star, ShieldCheck, Award } from "lucide-react";
import { InvitePlayerButton } from "@/components/features/players/player-invite-button";
import { BookingCourtInviteButton } from "@/components/features/bookings/booking-court-invite-button";
import { MatchPlayerInviteButton } from "@/components/features/matches/match-player-invite-button";
import { playerCategoryBadgeVariant } from "@/domain/rules/player-category";

interface PlayerCardProps {
  locale: string;
  player: {
    id: string;
    display_name: string;
    city?: string | null;
    governorate?: string | null;
    age_range?: string | null;
    avatar_url: string | null;
    league: string;
    leagueCategory?: string;
    sport_rating: number;
    trust_score: number;
    gender?: "male" | "female" | null;
    reliability: string;
    federation_license_verified?: boolean;
  };
  bookingInvite?: {
    bookingId: string;
    clubName: string;
    sharePrice: number;
    inviteId?: string;
    pendingInviteIds?: string[];
  };
  bookingInviteDisabled?: boolean;
  matchInvite?: {
    matchId: string;
    clubName: string;
  };
}

export function PlayerCard({ locale, player, bookingInvite, bookingInviteDisabled, matchInvite }: PlayerCardProps) {
  const labels = locale === "en" ? enPlayer : frPlayer;
  const locality = [...new Set([player.city, player.governorate].filter(Boolean))].join(", ");
  const displayName = player.display_name || "Joueur";
  const avatarFallback = displayName.trim().charAt(0).toUpperCase() || "?";

  return (
    <Card className="p-4 flex items-center gap-4 border-border bg-surface-elevated hover:shadow-gold-strong transition-all duration-500 touch-manipulation">
      <Avatar
        src={player.avatar_url}
        alt={displayName}
        fallback={avatarFallback}
        size="lg"
        className="ring-2 ring-gold/20 bg-[var(--surface)] border-[var(--border)]"
      />

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <h3 className="font-bold text-foreground truncate tracking-tight">
            {player.display_name || "Joueur"}
          </h3>
          <Badge
            variant={
              playerCategoryBadgeVariant(player.leagueCategory ?? player.league) as BadgeProps["variant"]
            }
          >
            {player.league || "P25"}
          </Badge>
          {player.federation_license_verified ? (
            <Badge variant="secondary" className="text-[9px] px-1.5 py-0 gap-0.5">
              <Award className="h-2.5 w-2.5" />
              Licence
            </Badge>
          ) : null}
        </div>

        <p className="mt-1 break-words text-xs text-[var(--foreground-muted)]">
          {locality || labels.demographicsLocationUnknown}
          {player.age_range ? ` · ${player.age_range} ${labels.demographicsYears}` : ""}
        </p>
        <div className="flex flex-wrap items-center gap-3 mt-1.5">
          <div className="flex items-center gap-1 text-[10px] uppercase font-bold text-foreground-muted tracking-widest">
            <Star className="h-3 w-3 text-gold fill-gold" />
            <span>
              ELO {Math.round(player.sport_rating)} · Trust {player.trust_score}/100
              {player.gender ? ` · ${player.gender === "male" ? "H" : "F"}` : ""}
            </span>
          </div>
          <div className="flex items-center gap-1 text-[10px] uppercase font-bold text-emerald-500 tracking-widest">
            <ShieldCheck className="h-3 w-3" />
            <span>{player.reliability || "Stable"}</span>
          </div>
        </div>
      </div>

      {bookingInvite ? (
        <BookingCourtInviteButton
          locale={locale}
          bookingId={bookingInvite.bookingId}
          clubName={bookingInvite.clubName}
          sharePrice={bookingInvite.sharePrice}
          inviteId={bookingInvite.inviteId}
          validInviteIds={bookingInvite.pendingInviteIds}
          playerDisplayName={player.display_name || "Joueur"}
          disabled={bookingInviteDisabled}
        />
      ) : matchInvite ? (
        <MatchPlayerInviteButton
          locale={locale}
          matchId={matchInvite.matchId}
          playerDisplayName={player.display_name || "Joueur"}
        />
      ) : (
        <InvitePlayerButton
          locale={locale}
          playerId={player.id}
          playerDisplayName={player.display_name || "Joueur"}
        />
      )}
    </Card>
  );
}
