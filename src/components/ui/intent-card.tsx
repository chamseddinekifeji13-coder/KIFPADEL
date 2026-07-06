import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type IntentCardProps = {
  href: string;
  title: string;
  description: string;
  icon: LucideIcon;
  variant?: "primary" | "secondary" | "accent";
};

export function IntentCard({ href, title, description, icon: Icon, variant = "primary" }: IntentCardProps) {
  const variants = {
    primary: "bg-surface border-border hover:border-gold/30 hover:shadow-gold-strong",
    secondary: "bg-surface border-gold/35 hover:border-gold hover:shadow-gold-strong",
    accent: "bg-surface-elevated border-border hover:bg-accent-muted hover:border-gold/30",
  };

  const iconColors = {
    primary: "bg-ball-muted text-ball-dark",
    secondary: "bg-accent-muted text-accent-dark",
    accent: "bg-accent-muted text-gold",
  };

  return (
    <Link
      href={href}
      className={cn(
        "tap-target group relative flex items-center gap-6 rounded-[2rem] border p-6 hover:shadow-gold-strong active:scale-[0.98]",
        variants[variant]
      )}
    >
      <div className={cn("flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl transition-transform duration-150 group-hover:scale-105", iconColors[variant])}>
        <Icon className="h-8 w-8" />
      </div>
      
      <div className="flex-1 space-y-1 text-left">
        <h3 className={cn("text-lg font-black uppercase tracking-tight", variant === "secondary" ? "text-accent-dark group-hover:text-accent" : "text-foreground group-hover:text-gold transition-colors")}>
          {title}
        </h3>
        <p className={cn("text-xs leading-relaxed font-medium line-clamp-2", variant === "secondary" ? "text-foreground-muted" : "text-muted group-hover:text-foreground/80 transition-colors")}>
          {description}
        </p>
      </div>

      <div className={cn("mt-2 h-10 w-10 flex items-center justify-center rounded-full transition-all", variant === "secondary" ? "bg-accent-muted group-hover:bg-accent-dark group-hover:text-white text-accent-dark" : "bg-accent-muted group-hover:bg-gold group-hover:text-white text-gold")}>
        <ChevronRight className={cn("h-5 w-5 transition-transform group-hover:translate-x-0.5", variant === "secondary" ? "text-accent-dark group-hover:text-white" : "text-gold group-hover:text-white")} />
      </div>
    </Link>
  );
}
