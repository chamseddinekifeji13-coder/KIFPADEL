import { ProfileReminder } from "@/components/features/players/profile-reminder";
import { CheckUpdateButton } from "@/modules/pwa/check-update-button";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireUser } from "@/modules/auth/guards/require-user";
import { rethrowFrameworkError } from "@/lib/utils/safe-rsc";
import { signOutAction } from "@/modules/auth/actions/sign-out";
import { playerService } from "@/modules/players/service";
import { clubService } from "@/modules/clubs/service";
import { getSuperAdminActor } from "@/modules/admin/actor";
import { fetchBookingsForPlayer } from "@/modules/bookings/repository";
import { fetchRecentTournamentSummariesForPlayer } from "@/modules/tournaments/repository";
import { Player } from "@/modules/players/repository";
import { LeagueProgress } from "@/components/features/players/league-progress";
import { playerCategoryBadgeVariant } from "@/domain/rules/player-category";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { 
  Trophy, 
  ShieldCheck, 
  CreditCard, 
  Settings, 
  ChevronRight, 
  History,
  LogOut,
  Star,
  LayoutDashboard,
  Shield,
  Medal,
  Award,
} from "lucide-react";
import { SectionTitle } from "@/components/ui/section-title";
import { RatingHistoryPanel } from "@/components/features/players/rating-history-panel";
import {
  fetchPlayerMatchStats,
  fetchPlayerRatingEvents,
} from "@/modules/rating/repository";
import { SponsorPartnersStrip } from "@/components/features/sponsors/sponsor-partners-strip";
import { listActiveSponsorsForPublic } from "@/modules/sponsors/repository";
import { Avatar } from "@/components/ui/avatar";
import { AccountVerifiedCelebration } from "@/components/features/players/account-verified-celebration";
import { buildAccountVerifiedCelebrationLabels } from "@/components/features/players/account-verified-celebration-labels";
import { PlayerReferralPanel } from "@/components/features/players/player-referral-panel";
import { publicEnv } from "@/lib/config/env";
import { buildReferralSignUpUrl } from "@/lib/referrals/referral-url";
import { PlayerDebtsPanel } from "@/components/features/players/player-debts-panel";
import { fetchPendingDebtsForPlayer } from "@/modules/club-debts/repository";
import { fetchKifWalletSummary } from "@/modules/wallet/repository";
import { buildPwaInstallLabels } from "@/lib/pwa/labels";
import { PwaInstallPanel } from "@/components/features/pwa/pwa-install-panel";
import { FederationLicensePanel } from "@/components/features/players/federation-license-panel";
import { mapFederationLicenseRow } from "@/modules/federation-license/service";

type ProfilePageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ verified?: string; licenseSubmitted?: string; licenseError?: string }>;
};

export const dynamic = "force-dynamic";

export default async function ProfilePage({ params, searchParams }: ProfilePageProps) {
  const { locale } = await params;
  const { verified, licenseSubmitted, licenseError } = await searchParams;
  if (!isLocale(locale)) notFound();
  const dictionary = await getDictionary(locale);
  const labels = dictionary.player;

  const user = await requireUser({ locale, redirectPath: "profile" });
  const supabase = await createSupabaseServerClient();

  let profile: Player | null = null;
  try {
    profile = await playerService.getPlayerProfile(user.id);
  } catch (err) {
    rethrowFrameworkError(err);
    console.error("Failed to fetch profile:", err);
  }

  if (!profile) {
    redirect(`/${locale}/onboarding`);
  }

  const { data: phoneRow } = await supabase
    .from("profiles")
    .select(
      "phone_verified_at, federation_license_number, federation_license_category, federation_license_status, federation_license_submitted_at, federation_license_verified_at, federation_license_rejection_reason, league",
    )
    .eq("id", user.id)
    .maybeSingle();
  const phoneVerified = Boolean(phoneRow?.phone_verified_at);
  const federationLicense = mapFederationLicenseRow(phoneRow ?? {});

  const [topRivals, bookings, recentTournaments, managedClub, superAdminActor, sponsors, ratingEvents, matchStats, pendingDebts, walletSummary] =
    await Promise.all([
      playerService.getTopRivals(user.id, 3).catch(() => []),
      fetchBookingsForPlayer(user.id, 20).catch(() => []),
      fetchRecentTournamentSummariesForPlayer(user.id, 5).catch(() => []),
      clubService.getManagedClub(user.id).catch(() => null),
      getSuperAdminActor(supabase).catch(() => null),
      listActiveSponsorsForPublic().catch(() => []),
      fetchPlayerRatingEvents(user.id, 10).catch(() => []),
      fetchPlayerMatchStats(user.id).catch(() => null),
      fetchPendingDebtsForPlayer(user.id).catch(() => []),
      fetchKifWalletSummary(user.id).catch(() => ({ balance: 0, currency: "TND", packages: [], transactions: [] })),
    ]);
  const completedCount = bookings.filter((booking) => booking.status === "completed").length;
  const cancelledCount = bookings.filter((booking) => booking.status === "cancelled").length;
  const showAccountVerifiedCelebration = phoneVerified && verified === "1";
  const celebrationLabels = showAccountVerifiedCelebration
    ? buildAccountVerifiedCelebrationLabels(labels, profile.display_name)
    : null;
  const referralSignUpUrl = buildReferralSignUpUrl(publicEnv.siteUrl, locale, user.id);

  return (
    <div className="flex-1 p-4 space-y-8 pb-20">
      <CheckUpdateButton labels={labels} />
      <ProfileReminder locale={locale} labels={labels} />
      {showAccountVerifiedCelebration && celebrationLabels ? (
        <AccountVerifiedCelebration locale={locale} labels={celebrationLabels} />
      ) : null}

      {!phoneVerified ? (
        <Link
          href={`/${locale}/profile/verify-phone?next=/${locale}/book`}
          className="block rounded-2xl border border-[var(--warning)]/30 bg-[var(--warning)]/10 p-4"
        >
          <p className="text-sm font-bold text-[var(--warning)]">{labels.verifyPhoneBannerTitle}</p>
          <p className="mt-1 text-xs text-[var(--foreground-muted)]">{labels.verifyPhoneBannerSubtitle}</p>
          <span className="mt-3 inline-flex text-xs font-bold text-[var(--gold)]">{labels.verifyPhoneBannerCta} →</span>
        </Link>
      ) : null}

      <PlayerDebtsPanel
        locale={locale}
        debts={pendingDebts}
        walletBalance={walletSummary.balance}
        walletHref={`/${locale}/profile/wallet`}
        labels={{
          title: labels.playerDebtsTitle,
          hint: labels.playerDebtsHint,
          payCta: labels.playerDebtsPayCta,
          paying: labels.playerDebtsPaying,
          topUpCta: labels.playerDebtsTopUpCta,
          insufficientBalance: labels.playerDebtsInsufficientBalance,
          paidSuccess: labels.playerDebtsPaidSuccess,
        }}
      />

      <header className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-slate-900">{labels.profileTitle}</h1>
        <a
          href="#account-settings"
          aria-label={labels.profileSettingsAria}
          className="tap-target inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors touch-manipulation"
        >
          <Settings className="h-5 w-5" />
        </a>
      </header>


      {/* Virtual Member Card */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-white to-sky-muted border border-sky-200/60 p-5 sm:p-6 flex flex-col gap-4 text-foreground shadow-premium group min-h-[240px]">
        <div className="absolute top-0 right-0 w-48 h-48 bg-sky-400 rounded-full blur-[80px] opacity-20 -mr-16 -mt-16" aria-hidden />
        
        <div className="relative flex justify-between items-start">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Link
                href={`/${locale}/profile/edit`}
                className="rounded-full ring-2 ring-gold/20 transition-opacity hover:opacity-90"
                aria-label={labels.profileAvatarTitle}
              >
                <Avatar
                  src={profile.avatar_url}
                  alt={profile.display_name}
                  fallback={profile.display_name.charAt(0)}
                  size="lg"
                  className="h-14 w-14 border-2 border-white bg-white shadow-sm"
                />
              </Link>
              <div className="h-8 w-8 bg-white rounded-lg flex items-center justify-center border border-border shadow-sm text-gold">
                <CreditCard className="h-4 w-4" />
              </div>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] font-bold text-foreground-muted">{labels.profileCardRoleLabel}</p>
              <h2 className="text-xl font-bold text-foreground">{profile.display_name}</h2>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={
                playerCategoryBadgeVariant(profile.leagueCategory ?? profile.league) as BadgeProps["variant"]
              }
              className="border-gold/20 px-4 py-1.5 uppercase tracking-wider"
            >
              {profile.league}
            </Badge>
            {profile.federation_license_verified ? (
              <Badge variant="secondary" className="px-3 py-1.5 gap-1">
                <Award className="h-3.5 w-3.5" />
                {labels.federationLicenseVerifiedBadge}
              </Badge>
            ) : null}
          </div>
        </div>

        <div className="relative grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-border bg-white/80 px-3 py-2">
            <p className="text-[10px] uppercase tracking-widest text-foreground-muted font-bold">{labels.profileCardIdLabel}</p>
            <p className="text-sm font-bold text-foreground">KIF-2026</p>
          </div>
          <div className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2">
            <p className="text-[10px] uppercase tracking-widest text-sky-700/80 font-bold">{labels.reliabilityLabel}</p>
            <p className="text-sm font-bold text-sky-800">{profile.trust_score}/100</p>
          </div>
        </div>

        <div className="relative">
          <div className="space-y-1">
            <p className="text-[10px] uppercase tracking-widest text-foreground-muted font-bold">
              {labels.reliabilityLabel}
            </p>
            <div className="flex items-center gap-1.5 text-sky-600">
              <ShieldCheck className="h-4 w-4" />
              <span className="text-sm font-bold uppercase tracking-wide">{profile.reliability_status}</span>
            </div>
            <p className="text-xs text-foreground-muted font-medium">Trust {profile.trust_score}/100</p>
            {profile.gender ? (
              <p className="text-xs text-foreground-muted font-medium">
                Genre · {profile.gender === "male" ? "Homme" : "Femme"}
              </p>
            ) : (
              <p className="text-xs text-amber-600 font-medium">
                Genre non renseigné — nécessaire pour certains matchs
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Progression */}
      <Card className="p-6 space-y-6 bg-[var(--surface)] border-[var(--border)]">
        <SectionTitle 
          title={labels.rankingSectionTitle}
          icon={<Trophy className="h-4 w-4" />}
          className="bg-transparent p-0"
        />
        <LeagueProgress 
          sportRating={profile.sport_rating} 
          currentLeague={profile.league} 
        />
      </Card>

      <Card className="p-6 bg-[var(--surface)] border-[var(--border)]">
        <FederationLicensePanel
          locale={locale}
          license={federationLicense}
          defaultCategory={profile.leagueCategory ?? phoneRow?.league ?? "p100"}
          licenseSubmitted={licenseSubmitted === "1"}
          licenseError={licenseError ?? null}
          labels={{
            title: labels.federationLicenseTitle,
            subtitle: labels.federationLicenseSubtitle,
            verifiedBadge: labels.federationLicenseVerifiedBadge,
            pendingBadge: labels.federationLicensePendingBadge,
            rejectedBadge: labels.federationLicenseRejectedBadge,
            numberLabel: labels.federationLicenseNumberLabel,
            categoryLabel: labels.federationLicenseCategoryLabel,
            numberPlaceholder: labels.federationLicenseNumberPlaceholder,
            submitCta: labels.federationLicenseSubmitCta,
            submitting: labels.federationLicenseSubmitting,
            pendingHint: labels.federationLicensePendingHint,
            verifiedHint: labels.federationLicenseVerifiedHint,
            rejectedHint: labels.federationLicenseRejectedHint,
            resubmitHint: labels.federationLicenseResubmitHint,
          }}
        />
      </Card>

      <Card className="p-6 space-y-4 bg-[var(--surface)] border-[var(--border)]">
        <SectionTitle
          title="Historique ELO"
          icon={<History className="h-4 w-4" />}
          className="bg-transparent p-0"
        />
        <RatingHistoryPanel locale={locale} events={ratingEvents} stats={matchStats} />
      </Card>

      {/* Stats Quick Links */}
      <div className="grid grid-cols-2 gap-4">
        <Card className="p-4 flex flex-col items-center justify-center gap-2 bg-[var(--surface)] border-[var(--border)]">
          <div className="h-10 w-10 rounded-full bg-[var(--gold)]/10 text-[var(--gold)] flex items-center justify-center">
            <Star className="h-5 w-5 fill-[var(--gold)]" />
          </div>
          <span className="text-xs font-bold text-white">{labels.completedSessionsLabel}</span>
          <span className="text-lg font-black text-[var(--gold)]">{completedCount}</span>
        </Card>
        <Card className="p-4 flex flex-col items-center justify-center gap-2 bg-[var(--surface)] border-[var(--border)]">
          <div className="h-10 w-10 rounded-full bg-rose-500/10 text-rose-300 flex items-center justify-center">
            <History className="h-5 w-5" />
          </div>
          <span className="text-xs font-bold text-white">{labels.cancelledBookingsLabel}</span>
          <span className="text-lg font-black text-rose-300">{cancelledCount}</span>
        </Card>
      </div>

      <section className="space-y-3">
        <SectionTitle title={labels.topRivalsTitle} className="text-sm opacity-80 px-2 text-white" />
        <div className="space-y-2">
          {topRivals.length === 0 ? (
            <Card className="p-4 bg-[var(--surface)] border-[var(--border)] text-sm text-[var(--foreground-muted)]">
              {labels.topRivalsEmpty}
            </Card>
          ) : (
            topRivals.map((rival) => (
              <Card key={rival.userId} className="p-4 bg-[var(--surface)] border-[var(--border)] flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-white">{rival.name}</p>
                  <p className="text-xs text-[var(--foreground-muted)]">
                    {rival.encounters} {labels.rivalEncountersLabel}
                  </p>
                </div>
              </Card>
            ))
          )}
        </div>
      </section>

      <section className="space-y-3">
        <SectionTitle
          title={labels.profileRecentTournamentsTitle}
          icon={<Trophy className="h-4 w-4" />}
          className="text-sm opacity-80 px-2 text-white"
        />
        {recentTournaments.length === 0 ? (
          <Card className="p-4 bg-[var(--surface)] border-[var(--border)] space-y-3">
            <p className="text-sm text-[var(--foreground-muted)]">{labels.profileRecentTournamentsEmpty}</p>
            <Link
              href={`/${locale}/tournaments`}
              className="inline-flex text-xs font-bold text-[var(--gold)] hover:underline"
            >
              {labels.profileBrowseTournamentsCta} →
            </Link>
          </Card>
        ) : (
          <div className="space-y-2">
            {recentTournaments.map((t, index) => (
              <Card
                key={`${t.tournamentId}-${index}`}
                className="p-4 bg-[var(--surface)] border-[var(--border)]"
              >
                <Link href={`/${locale}/tournaments/${t.tournamentId}`} className="block group">
                  <p className="text-sm font-bold text-white group-hover:text-[var(--gold)]">{t.title}</p>
                  <p className="text-[11px] text-[var(--foreground-muted)] mt-0.5">
                    {t.clubName}
                    {t.status ? ` · ${t.status}` : ""}
                  </p>
                  <p className="text-xs text-slate-300 mt-1.5">{t.placementLabel}</p>
                </Link>
              </Card>
            ))}
            <Link
              href={`/${locale}/tournaments`}
              className="block text-center text-xs font-bold text-[var(--gold)] py-2 hover:underline"
            >
              {labels.profileBrowseTournamentsCta} →
            </Link>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <SectionTitle
          title={labels.profileRecentLeaguesTitle}
          icon={<Medal className="h-4 w-4" />}
          className="text-sm opacity-80 px-2 text-white"
        />
        <Card className="p-4 bg-[var(--surface)] border-[var(--border)] space-y-3">
          <p className="text-sm text-[var(--foreground-muted)]">{labels.profileRecentLeaguesEmpty}</p>
          <Link
            href={`/${locale}/leagues`}
            className="inline-flex text-xs font-bold text-[var(--gold)] hover:underline"
          >
            {labels.profileBrowseLeaguesCta} →
          </Link>
        </Card>
      </section>

      <PlayerReferralPanel
        locale={locale}
        displayName={profile.display_name}
        signUpUrl={referralSignUpUrl}
        labels={{
          title: labels.referralTitle,
          subtitle: labels.referralSubtitle,
          previewTitle: labels.referralPreviewTitle,
          copyCta: labels.referralCopyCta,
          whatsappCta: labels.referralWhatsappCta,
          shareCta: labels.referralShareCta,
          copiedToast: labels.referralCopiedToast,
        }}
      />

      <SponsorPartnersStrip
        sponsors={sponsors}
        title={dictionary.common.sponsorsPartnersTitle}
      />

      <PwaInstallPanel labels={buildPwaInstallLabels(labels)} />

      {/* Account Settings List */}
      <section id="account-settings" className="scroll-mt-[calc(5rem+env(safe-area-inset-top,0px))] space-y-3">
        <SectionTitle title={labels.accountSettingsTitle} className="text-sm opacity-50 px-2" />
        <div className="bg-[var(--surface)] rounded-3xl border border-[var(--border)] divide-y divide-[var(--border)] shadow-sm overflow-hidden">
          
          {/* Super Admin Access */}
          {superAdminActor && (
            <Link
              href={`/${locale}/admin`}
              className="tap-target w-full min-h-12 p-4 flex items-center justify-between hover:bg-violet-500/10 transition-colors group touch-manipulation"
            >
              <div className="flex items-center gap-3">
                <Shield className="h-4 w-4 text-violet-400 group-hover:text-violet-300 transition-colors" />
                <span className="text-sm font-bold text-violet-300 group-hover:text-violet-200">
                  {labels.accountSuperAdmin}
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-[var(--foreground-muted)]" />
            </Link>
          )}

          {/* Club Dashboard Access */}
          {managedClub && (
            <Link
              href={`/${locale}/club/dashboard`}
              className="tap-target w-full min-h-12 p-4 flex items-center justify-between hover:bg-[var(--gold)]/10 transition-colors group touch-manipulation"
            >
              <div className="flex items-center gap-3">
                <LayoutDashboard className="h-4 w-4 text-[var(--gold)] group-hover:text-[var(--gold-dark)] transition-colors" />
                <span className="text-sm font-bold text-[var(--gold)] group-hover:text-[var(--gold-dark)]">
                  {labels.accountClubDashboard}
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-[var(--foreground-muted)]" />
            </Link>
          )}

          {/* Standard Settings */}
          {/* Standard Settings */}
          {[
            ...(phoneVerified
              ? []
              : [{ label: labels.accountVerifyPhone, href: `/${locale}/profile/verify-phone` }]),
            { label: labels.accountTournaments, href: `/${locale}/tournaments` },
            { label: labels.accountLeagues, href: `/${locale}/leagues` },
            { label: labels.accountPersonalInfo, href: `/${locale}/profile/edit` },
            { label: labels.kifWalletTitle, href: `/${locale}/profile/wallet` },
            { label: labels.accountNotifications, href: `/${locale}/profile/notifications` },
            { label: labels.accountSupport, href: `/${locale}/support` },
          ].map((item) => (
            <Link 
              key={item.label} 
              href={item.href} 
              className="tap-target w-full min-h-12 p-4 flex items-center justify-between hover:bg-[var(--surface-elevated)] transition-colors group touch-manipulation"
            >
              <span className="text-sm font-bold text-slate-200 group-hover:text-white pl-7">
                {item.label}
              </span>
              <ChevronRight className="h-4 w-4 text-[var(--foreground-muted)]" />
            </Link>
          ))}

          {/* Sign Out */}
          <form action={signOutAction}>
            <input type="hidden" name="locale" value={locale} />
            <button 
              className="tap-target w-full min-h-12 p-4 flex items-center justify-between hover:bg-red-500/10 transition-colors group touch-manipulation" 
              type="submit"
            >
              <div className="flex items-center gap-3">
                <LogOut className="h-4 w-4 text-red-400 group-hover:text-red-300 transition-colors" />
                <span className="text-sm font-bold text-red-400 group-hover:text-red-300">
                  {dictionary.auth.signOutCta}
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-red-400/50" />
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
