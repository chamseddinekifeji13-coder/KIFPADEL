import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type AuthPageShellProps = {
  locale: string;
  title: string;
  subtitle: string;
  step?: number;
  totalSteps?: number;
  stepLabels?: string[];
  backHref?: string;
  backLabel?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  benefits?: string[];
};

export function AuthPageShell({
  locale: _locale,
  title,
  subtitle,
  step,
  totalSteps = 2,
  stepLabels = [],
  backHref,
  backLabel,
  children,
  footer,
  benefits = [],
}: AuthPageShellProps) {
  const showSteps = typeof step === "number" && stepLabels.length > 0;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 pb-8 animate-fade-in">
      <div className="relative h-32 w-full overflow-hidden rounded-2xl shadow-premium sm:h-36">
        <Image
          src="/images/hero-padel.jpg"
          alt=""
          fill
          className="object-cover"
          sizes="(max-width: 448px) 100vw, 448px"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-white via-white/30 to-transparent" aria-hidden />
      </div>

      {backHref ? (
        <Link
          href={backHref}
          className="tap-target inline-flex min-h-11 w-fit items-center gap-2 text-xs font-bold uppercase tracking-widest text-[var(--foreground-muted)] hover:text-[var(--gold)] touch-manipulation"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {backLabel}
        </Link>
      ) : null}

      <header className="flex flex-col items-center gap-4 text-center">
        <div className="relative h-16 w-16 overflow-hidden rounded-2xl border border-[var(--gold)]/25 bg-[var(--surface)] p-2 shadow-gold">
          <Image src="/icons/icon-192.png" alt="Kifpadel" width={64} height={64} className="h-full w-full object-contain" />
        </div>
        <div className="space-y-2">
          <p className="text-[10px] font-black uppercase tracking-[0.35em] text-ball-dark">Kifpadel</p>
          <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">{title}</h1>
          <p className="text-sm leading-relaxed text-[var(--foreground-muted)]">{subtitle}</p>
        </div>
      </header>

      {benefits.length > 0 ? (
        <ul className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/80 p-4 text-left text-xs text-[var(--foreground-muted)]">
          {benefits.map((benefit) => (
            <li key={benefit} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--gold)]" aria-hidden />
              <span>{benefit}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {showSteps ? (
        <div className="flex items-center gap-2" aria-label={`Étape ${step} sur ${totalSteps}`}>
          {stepLabels.map((label, index) => {
            const stepNumber = index + 1;
            const active = stepNumber === step;
            const done = stepNumber < step;
            return (
              <div key={label} className="flex flex-1 items-center gap-2">
                <div
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black",
                    active && "bg-[var(--gold)] text-white",
                    done && !active && "bg-accent-muted text-gold",
                    !active && !done && "bg-slate-100 text-[var(--foreground-muted)]",
                  )}
                >
                  {stepNumber}
                </div>
                <span
                  className={cn(
                    "hidden text-[10px] font-bold uppercase tracking-wider sm:inline",
                    active ? "text-foreground" : "text-[var(--foreground-muted)]",
                  )}
                >
                  {label}
                </span>
                {index < stepLabels.length - 1 ? (
                  <div
                    className={cn(
                      "mx-1 h-px flex-1",
                      done ? "bg-[var(--gold)]/40" : "bg-[var(--border)]",
                    )}
                    aria-hidden
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}

      <div className="rounded-[2rem] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-premium sm:p-6">
        {children}
      </div>

      {footer ? <div className="text-center text-sm text-[var(--foreground-muted)]">{footer}</div> : null}
    </div>
  );
}
