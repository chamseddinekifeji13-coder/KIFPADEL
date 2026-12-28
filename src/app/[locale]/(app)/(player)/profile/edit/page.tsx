import { GOVERNORATES, todayInTunisia } from "@/domain/rules/player-demographics";
import { fetchOwnDemographics } from "@/modules/players/demographics";
import { updateDemographicsAction } from "@/modules/players/actions/update-demographics";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft, Mail, User } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionTitle } from "@/components/ui/section-title";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { requireUser } from "@/modules/auth/guards/require-user";
import { updateProfileAction } from "@/modules/players/actions/update-profile";
import { playerService } from "@/modules/players/service";
import { ProfileAvatarUploader } from "@/components/features/players/profile-avatar-uploader";

type ProfileEditPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ error?: string; status?: string; demographics?: string }>;
};

export default async function ProfileEditPage({ params, searchParams }: ProfileEditPageProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const { error, status, demographics: demographicsStatus } = await searchParams;
  const user = await requireUser({ locale, redirectPath: "profile/edit" });
  const dictionary = await getDictionary(locale as Locale);
  const labels = dictionary.player;
  const profile = await playerService.getPlayerProfile(user.id);

  const demographics = await fetchOwnDemographics(user.id);

  if (!profile) redirect(`/${locale}/onboarding`);

  return (
    <section className="space-y-4 pb-24">
      <Link
        href={`/${locale}/profile`}
        className="inline-flex items-center gap-2 text-sm font-bold text-[var(--foreground-muted)] hover:text-white"
      >
        <ChevronLeft className="h-4 w-4" />
        {labels.accountBackToProfile}
      </Link>

      <Card className="p-5">
        <ProfileAvatarUploader
          locale={locale}
          displayName={profile.display_name}
          avatarUrl={profile.avatar_url}
          labels={{
            title: labels.profileAvatarTitle,
            subtitle: labels.profileAvatarSubtitle,
            uploadCta: labels.profileAvatarUploadCta,
            selfieCta: labels.profileAvatarSelfieCta,
            uploading: labels.profileAvatarUploading,
            hint: labels.profileAvatarHint,
            selfieTitle: labels.profileAvatarSelfieTitle,
            selfieCapture: labels.profileAvatarSelfieCapture,
            selfieCancel: labels.profileAvatarSelfieCancel,
            cameraError: labels.profileAvatarCameraError,
          }}
        />
      </Card>

      <Card className="p-5">
        <SectionTitle
          title={labels.personalInfoTitle}
          subtitle={labels.personalInfoSubtitle}
          className="bg-transparent p-0"
        />
      </Card>

      {status === "updated" ? (
        <Card className="border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-200">
          {labels.personalInfoUpdateSuccess}
        </Card>
      ) : null}

      {error ? (
        <Card className="border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error === "missing_fields"
            ? labels.personalInfoMissingFieldsError
            : error === "invalid_email"
              ? labels.personalInfoInvalidEmailError
              : error === "email_update_failed"
                ? labels.personalInfoEmailUpdateFailedError
                : labels.personalInfoUpdateFailedError}
        </Card>
      ) : null}

      <Card className="space-y-4 p-5">
        <h2 className="text-lg font-bold">{labels.demographicsTitle}</h2>
        <p className="text-sm text-[var(--foreground-muted)]">{labels.demographicsPrivacy}</p>
        {demographicsStatus ? (
          <p role="status" className="text-sm">{labels[`demographicsStatus_${demographicsStatus}`] ?? labels.demographicsStatus_failed}</p>
        ) : null}
        {!demographics.available ? <p role="alert">{labels.demographicsUnavailable}</p> : (
          <form action={updateDemographicsAction} className="space-y-4">
            <input type="hidden" name="locale" value={locale} />
            <label className="block space-y-1">
              <span>{labels.demographicsGovernorate}</span>
              <select name="governorate" defaultValue={profile.governorate ?? ""} className="min-h-11 w-full rounded-xl border border-border bg-surface-elevated px-3">
                <option value="">{labels.demographicsUnspecified}</option>
                {GOVERNORATES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </label>
            <label className="block space-y-1">
              <span>{labels.demographicsCity}</span>
              <input name="city" type="text" maxLength={80} defaultValue={profile.city ?? ""} className="min-h-11 w-full rounded-xl border border-border bg-surface-elevated px-3" />
            </label>
            <label className="block space-y-1">
              <span>{labels.demographicsBirthDate}</span>
              <input name="birthDate" type="date" max={todayInTunisia()} defaultValue={demographics.birthDate ?? ""} className="min-h-11 w-full rounded-xl border border-border bg-surface-elevated px-3" />
            </label>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" name="shareAgeRange" value="1" defaultChecked={demographics.shareAgeRange} className="mt-1 h-4 w-4" />
              <span>{labels.demographicsShareAge}</span>
            </label>
            <p className="text-xs text-[var(--foreground-muted)]">{labels.demographicsAgeHint}</p>
            <Button type="submit" className="w-full">{labels.personalInfoSaveCta}</Button>
          </form>
        )}
      </Card>

      <form action={updateProfileAction}>
        <input type="hidden" name="locale" value={locale} />
        <Card className="space-y-4 p-5">
          <div className="space-y-1">
            <label htmlFor="displayName" className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[var(--foreground-muted)]">
              <User className="h-4 w-4" />
              {labels.personalInfoDisplayNameLabel}
            </label>
            <input
              id="displayName"
              name="displayName"
              type="text"
              defaultValue={profile.display_name}
              className="h-11 w-full rounded-xl border border-border bg-surface-elevated px-4 text-sm text-foreground outline-none transition-all focus:border-gold/50 focus:ring-1 focus:ring-gold/50"
              required
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="email" className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[var(--foreground-muted)]">
              <Mail className="h-4 w-4" />
              {labels.personalInfoEmailLabel}
            </label>
            <input
              id="email"
              name="email"
              type="email"
              defaultValue={user.email ?? ""}
              placeholder={labels.personalInfoMissingEmail}
              className="h-11 w-full rounded-xl border border-border bg-surface-elevated px-4 text-sm text-foreground outline-none transition-all focus:border-gold/50 focus:ring-1 focus:ring-gold/50"
              required
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="gender"
              className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[var(--foreground-muted)]"
            >
              Genre (matchmaking)
            </label>
            <select
              id="gender"
              name="gender"
              defaultValue={profile.gender ?? ""}
              className="h-11 w-full rounded-xl border border-border bg-surface-elevated px-4 text-sm text-foreground outline-none transition-all focus:border-gold/50 focus:ring-1 focus:ring-gold/50"
            >
              <option value="">Non renseigné</option>
              <option value="male">Homme</option>
              <option value="female">Femme</option>
            </select>
          </div>

          <Button type="submit" className="w-full">
            {labels.personalInfoSaveCta}
          </Button>
        </Card>
      </form>

      <Card className="p-4 text-sm text-[var(--foreground-muted)]">
        {labels.personalInfoEditableHint}
      </Card>
    </section>
  );
}
