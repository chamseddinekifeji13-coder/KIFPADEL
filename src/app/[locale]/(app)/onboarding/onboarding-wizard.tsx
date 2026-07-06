"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  User,
  Phone,
  MapPin,
  Shield,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  Trophy,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { completeOnboardingAction } from "@/modules/onboarding/actions";
import { PLAYER_CATEGORIES } from "@/domain/rules/player-category";
import { PhoneVerificationForm } from "@/components/features/phone/phone-verification-form";
import type { PhoneVerificationChannel } from "@/lib/phone/verification-channel";
import {
  ProfileAvatarUploader,
  type ProfileAvatarUploaderLabels,
} from "@/components/features/players/profile-avatar-uploader";

const ONBOARDING_ERROR_MESSAGES: Record<string, string> = {
  missing_name: "Indique un nom d'affichage (au moins 2 caractères).",
  phone_not_verified:
    "Confirme ton numéro de téléphone avant de terminer l'onboarding.",
  license_submit_failed:
    "Impossible d'enregistrer ta licence. Vérifie le numéro ou réessaie depuis ton profil.",
};

type OnboardingWizardProps = {
  locale: string;
  initialPhone?: string;
  initialStep?: Step;
  initialPhoneVerified?: boolean;
  verificationChannel?: PhoneVerificationChannel;
  initialAvatarUrl?: string | null;
  initialDisplayName?: string;
  initialGender?: "" | "male" | "female";
  initialUrlError?: string;
  avatarLabels: ProfileAvatarUploaderLabels;
};

type Step = "profile" | "phone" | "level" | "trust";

const LEVELS = PLAYER_CATEGORIES.map((c) => ({
  id: c.id,
  label: c.label,
  description: c.description,
}));

const CITIES = [
  "Tunis", "La Marsa", "Carthage", "Sidi Bou Said", "Sousse", "Sfax", "Hammamet", "Nabeul"
];

export function OnboardingWizard({
  locale,
  initialPhone = "",
  initialStep = "profile",
  initialPhoneVerified = false,
  verificationChannel = "instant",
  initialAvatarUrl = null,
  initialDisplayName = "",
  initialGender = "",
  initialUrlError,
  avatarLabels,
}: OnboardingWizardProps) {
  const [step, setStep] = useState<Step>(initialStep);
  const [loading, setLoading] = useState(false);
  
  // Form state
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState(() =>
    initialPhone.replace(/\D/g, "").replace(/^216/, "").slice(-8),
  );
  const [phoneVerified, setPhoneVerified] = useState(initialPhoneVerified);
  const urlError = initialUrlError
    ? (ONBOARDING_ERROR_MESSAGES[initialUrlError] ?? decodeURIComponent(initialUrlError))
    : null;
  const [level, setLevel] = useState("");
  const [hasFederationLicense, setHasFederationLicense] = useState(false);
  const [federationLicenseNumber, setFederationLicenseNumber] = useState("");
  const [gender, setGender] = useState<"" | "male" | "female">(
    initialGender === "male" || initialGender === "female" ? initialGender : "",
  );

  const steps: Step[] = ["profile", "phone", "level", "trust"];
  const currentStepIndex = steps.indexOf(step);
  const progress = ((currentStepIndex + 1) / steps.length) * 100;

  const canContinue = () => {
    switch (step) {
      case "profile": return displayName.length >= 2 && city.length > 0 && (gender === "male" || gender === "female");
      case "phone": return phoneVerified;
      case "level":
        return (
          level.length > 0 &&
          (!hasFederationLicense || federationLicenseNumber.trim().length >= 4)
        );
      case "trust": return true;
      default: return false;
    }
  };

  const handleNext = () => {
    const nextIndex = currentStepIndex + 1;
    if (nextIndex < steps.length) {
      setStep(steps[nextIndex]);
    }
  };

  const handleBack = () => {
    const prevIndex = currentStepIndex - 1;
    if (prevIndex >= 0) {
      setStep(steps[prevIndex]);
    }
  };

  const handleComplete = async () => {
    setLoading(true);
    
    const formData = new FormData();
    formData.append("locale", locale);
    formData.append("displayName", displayName);
    formData.append("city", city);
    formData.append("phone", phone);
    if (phoneVerified) {
      formData.append("phoneVerified", "1");
    }
    formData.append("level", level);
    formData.append("gender", gender);
    if (hasFederationLicense) {
      formData.append("hasFederationLicense", "1");
      formData.append("federationLicenseNumber", federationLicenseNumber.trim());
    }
    
    // We don't catch here because redirect() throws a special error that Next.js needs to catch
    try {
      await completeOnboardingAction(formData);
    } catch (err) {
      // If it's a redirect error, re-throw it so Next.js can handle it
      if (err instanceof Error && err.message === "NEXT_REDIRECT") {
        throw err;
      }
      console.error("Onboarding failed:", err);
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Progress Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-[var(--foreground-muted)]">
          <span>Étape {currentStepIndex + 1} sur {steps.length}</span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden mb-8">
          <div 
            className={cn(
              "h-full bg-gradient-to-r from-[var(--gold-dark)] to-[var(--gold)] transition-all duration-500 ease-out",
              progress === 25 ? "w-1/4" :
              progress === 50 ? "w-1/2" :
              progress === 75 ? "w-3/4" :
              progress === 100 ? "w-full" : "w-0"
            )}
          />
        </div>
      </div>

      {urlError && (
        <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 flex items-start gap-3 text-red-400">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-bold">Erreur de création</p>
            <p className="opacity-80">{urlError}</p>
          </div>
        </div>
      )}

      {/* Step Content */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6">
        {step === "profile" && (
          <ProfileStep
            locale={locale}
            displayName={displayName}
            setDisplayName={setDisplayName}
            city={city}
            setCity={setCity}
            cities={CITIES}
            gender={gender}
            setGender={setGender}
            initialAvatarUrl={initialAvatarUrl}
            avatarLabels={avatarLabels}
          />
        )}

        {step === "phone" && (
          <PhoneVerificationForm
            channel={verificationChannel}
            initialPhone={phone}
            initialVerified={phoneVerified}
            onVerified={(verifiedPhone) => {
              setPhone(verifiedPhone);
              setPhoneVerified(true);
            }}
            labels={{
              title: "Numéro de téléphone",
              subtitle: "Étape obligatoire pour réserver un terrain",
              emailCodeHint: "Consultez votre boîte e-mail (adresse du compte).",
            }}
          />
        )}

        {step === "level" && (
          <LevelStep
            level={level}
            setLevel={setLevel}
            levels={LEVELS}
            hasFederationLicense={hasFederationLicense}
            setHasFederationLicense={setHasFederationLicense}
            federationLicenseNumber={federationLicenseNumber}
            setFederationLicenseNumber={setFederationLicenseNumber}
          />
        )}

        {step === "trust" && (
          <TrustStep phoneVerified={phoneVerified} level={level} />
        )}
      </div>

      {/* Navigation */}
      <div className="flex gap-3">
        {currentStepIndex > 0 && (
          <button
            onClick={handleBack}
            className="h-12 px-6 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-[var(--foreground-muted)] font-bold text-sm hover:text-white transition-colors flex items-center gap-2"
          >
            <ChevronLeft className="h-4 w-4" />
            Retour
          </button>
        )}
        
        {step === "trust" ? (
          <button
            onClick={handleComplete}
            disabled={loading}
            className="flex-1 h-12 rounded-xl bg-[var(--gold)] text-white font-bold text-sm hover:bg-[var(--gold-dark)] transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? "Création..." : (
              <>
                <Sparkles className="h-4 w-4" />
                Commencer à jouer
              </>
            )}
          </button>
        ) : (
          <button
            onClick={handleNext}
            disabled={!canContinue()}
            className="flex-1 h-12 rounded-xl bg-[var(--gold)] text-white font-bold text-sm hover:bg-[var(--gold-dark)] transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Continuer
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

// Profile Step
function ProfileStep({
  locale,
  displayName,
  setDisplayName,
  city,
  setCity,
  cities,
  gender,
  setGender,
  initialAvatarUrl,
  avatarLabels,
}: {
  locale: string;
  displayName: string;
  setDisplayName: (v: string) => void;
  city: string;
  setCity: (v: string) => void;
  cities: string[];
  gender: "" | "male" | "female";
  setGender: (v: "" | "male" | "female") => void;
  initialAvatarUrl: string | null;
  avatarLabels: ProfileAvatarUploaderLabels;
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-[var(--gold)]/10 flex items-center justify-center">
          <User className="h-5 w-5 text-[var(--gold)]" />
        </div>
        <div>
          <h2 className="font-bold text-white">Ton profil</h2>
          <p className="text-xs text-[var(--foreground-muted)]">Comment veux-tu être appelé ?</p>
        </div>
      </div>

      <ProfileAvatarUploader
        locale={locale}
        displayName={displayName || "Joueur"}
        avatarUrl={initialAvatarUrl}
        labels={avatarLabels}
      />

      <div className="space-y-4">
        <div className="space-y-2">
          <label className="text-xs font-medium text-[var(--foreground-muted)] uppercase tracking-wider">
            Nom d&apos;affichage
          </label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Ex: Ahmed B."
            className="w-full h-12 px-4 rounded-xl bg-[var(--background)] border border-[var(--border)] text-foreground placeholder:text-[var(--foreground-muted)] focus:outline-none focus:border-[var(--gold)] transition-colors"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-[var(--foreground-muted)] uppercase tracking-wider">
            Genre (matchmaking)
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setGender("male")}
              className={cn(
                "h-11 rounded-xl text-sm font-bold transition-all",
                gender === "male"
                  ? "bg-[var(--gold)] text-white"
                  : "bg-[var(--background)] border border-[var(--border)] text-[var(--foreground-muted)] hover:border-[var(--gold)]/40",
              )}
            >
              Homme
            </button>
            <button
              type="button"
              onClick={() => setGender("female")}
              className={cn(
                "h-11 rounded-xl text-sm font-bold transition-all",
                gender === "female"
                  ? "bg-[var(--gold)] text-white"
                  : "bg-[var(--background)] border border-[var(--border)] text-[var(--foreground-muted)] hover:border-[var(--gold)]/40",
              )}
            >
              Femme
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-[var(--foreground-muted)] uppercase tracking-wider">
            Ville
          </label>
          <div className="grid grid-cols-2 gap-2">
            {cities.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCity(c)}
                className={cn(
                  "h-10 px-4 rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2",
                  city === c
                    ? "bg-[var(--gold)] text-white"
                    : "bg-[var(--background)] border border-[var(--border)] text-[var(--foreground-muted)] hover:text-white hover:border-[var(--gold)]/30"
                )}
              >
                <MapPin className="h-3 w-3" />
                {c}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// Level Step
function LevelStep({
  level,
  setLevel,
  levels,
  hasFederationLicense,
  setHasFederationLicense,
  federationLicenseNumber,
  setFederationLicenseNumber,
}: {
  level: string;
  setLevel: (v: string) => void;
  levels: { id: string; label: string; description: string }[];
  hasFederationLicense: boolean;
  setHasFederationLicense: (v: boolean) => void;
  federationLicenseNumber: string;
  setFederationLicenseNumber: (v: string) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-[var(--gold)]/10 flex items-center justify-center">
          <Trophy className="h-5 w-5 text-[var(--gold)]" />
        </div>
        <div>
          <h2 className="font-bold text-white">Ta catégorie</h2>
          <p className="text-xs text-[var(--foreground-muted)]">Barème P Tunisie — pour des matchs équilibrés</p>
        </div>
      </div>

      <div className="space-y-2">
        {levels.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => setLevel(l.id)}
            className={cn(
              "w-full p-4 rounded-xl text-left transition-all",
              level === l.id
                ? "bg-[var(--gold)]/10 border-2 border-[var(--gold)]"
                : "bg-[var(--background)] border border-[var(--border)] hover:border-[var(--gold)]/30"
            )}
          >
            <p className={cn("font-bold", level === l.id ? "text-[var(--gold)]" : "text-white")}>
              {l.label}
            </p>
            <p className="text-xs text-[var(--foreground-muted)] mt-0.5">{l.description}</p>
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 space-y-3">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={hasFederationLicense}
            onChange={(e) => setHasFederationLicense(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-[var(--border)]"
          />
          <span>
            <span className="text-sm font-bold text-white block">J&apos;ai une licence fédérale</span>
            <span className="text-xs text-[var(--foreground-muted)]">
              Indique ton numéro de licence — un admin validera ton classement officiel.
            </span>
          </span>
        </label>

        {hasFederationLicense ? (
          <div className="space-y-2 pl-7">
            <label className="text-xs font-bold uppercase tracking-wider text-[var(--foreground-muted)]">
              Numéro de licence
            </label>
            <input
              type="text"
              value={federationLicenseNumber}
              onChange={(e) => setFederationLicenseNumber(e.target.value)}
              placeholder="Ex. 12345678"
              className="w-full h-11 px-4 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-white"
              minLength={4}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

// Trust Step
function TrustStep({ phoneVerified, level }: { phoneVerified: boolean; level: string }) {
  const levelBonuses: Record<string, number> = {
    p25: 5,
    p50: 8,
    p100: 10,
    p250: 15,
    p500: 18,
    p1000: 20,
  };
  
  const baseScore = 50;
  const phoneBonus = phoneVerified ? 20 : 0;
  const levelBonus = levelBonuses[level] || 0;
  const totalScore = baseScore + phoneBonus + levelBonus;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-[var(--gold)]/10 flex items-center justify-center">
          <Shield className="h-5 w-5 text-[var(--gold)]" />
        </div>
        <div>
          <h2 className="font-bold text-white">Score de confiance</h2>
          <p className="text-xs text-[var(--foreground-muted)]">Ton capital fiabilité</p>
        </div>
      </div>

      <div className="p-6 rounded-xl bg-[var(--background)] border border-[var(--border)] text-center">
        <p className="text-5xl font-black text-[var(--gold)]">{totalScore}</p>
        <p className="text-sm text-[var(--foreground-muted)] mt-2">Score de départ</p>
      </div>

      <div className="space-y-3 text-sm">
        <div className="flex items-start gap-3 p-3 rounded-xl bg-[var(--success)]/5 border border-[var(--success)]/20">
          <CheckCircle2 className="h-4 w-4 text-[var(--success)] mt-0.5" />
          <div>
            <p className="text-[var(--success)] font-medium">Gagne des points</p>
            <p className="text-xs text-[var(--foreground-muted)]">En respectant tes réservations et en jouant régulièrement</p>
          </div>
        </div>
        
        <div className="flex items-start gap-3 p-3 rounded-xl bg-[var(--danger)]/5 border border-[var(--danger)]/20">
          <Shield className="h-4 w-4 text-[var(--danger)] mt-0.5" />
          <div>
            <p className="text-[var(--danger)] font-medium">Attention aux pénalités</p>
            <p className="text-xs text-[var(--foreground-muted)]">No-show (-18), annulation tardive (-10), mauvais comportement (-25)</p>
          </div>
        </div>

        {phoneVerified && (
          <div className="flex items-start gap-3 p-3 rounded-xl bg-[var(--gold)]/5 border border-[var(--gold)]/20">
            <Phone className="h-4 w-4 text-[var(--gold)] mt-0.5" />
            <div>
              <p className="text-[var(--gold)] font-medium">+10 points bonus</p>
              <p className="text-xs text-[var(--foreground-muted)]">Merci d&apos;avoir vérifié ton numéro !</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
