import { cn } from "@/lib/utils/cn";

type SponsorLogoTileProps = {
  name: string;
  logoUrl: string | null;
  websiteUrl?: string | null;
  size?: "sm" | "md" | "lg";
  variant?: "light" | "dark";
  className?: string;
};

const sizeClasses = {
  sm: "h-14 w-[5.75rem] p-2.5",
  md: "h-[4.75rem] w-[7.5rem] p-3",
  lg: "h-20 w-44 p-4",
};

const fallbackTextClasses = {
  sm: "text-[8px]",
  md: "text-[9px]",
  lg: "text-[10px]",
};

export function SponsorLogoTile({
  name,
  logoUrl,
  websiteUrl,
  size = "md",
  variant = "light",
  className,
}: SponsorLogoTileProps) {
  const box = (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-xl border transition-[box-shadow,border-color,transform] duration-200",
        sizeClasses[size],
        variant === "light"
          ? "border-border/80 bg-white shadow-premium hover:border-gold/35 hover:shadow-gold"
          : "border-white/15 bg-white shadow-none hover:border-white/35",
        className,
      )}
    >
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt={name}
          className="block h-full w-full object-contain object-center"
          loading="lazy"
          decoding="async"
        />
      ) : (
        <span
          className={cn(
            "line-clamp-3 text-center font-bold uppercase leading-tight tracking-wide",
            fallbackTextClasses[size],
            variant === "light" ? "text-foreground-muted" : "text-slate-600",
          )}
        >
          {name}
        </span>
      )}
    </div>
  );

  if (websiteUrl?.trim()) {
    return (
      <a
        href={websiteUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="shrink-0 touch-manipulation active:scale-[0.98]"
        aria-label={name}
      >
        {box}
      </a>
    );
  }

  return <div className="shrink-0">{box}</div>;
}
