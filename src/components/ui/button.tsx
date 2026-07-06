import { cn } from "@/lib/ui/cn";

type ButtonVariant = "primary" | "secondary" | "ghost" | "glass" | "outline";

type ButtonProps = Readonly<{
  children: React.ReactNode;
  type?: "button" | "submit" | "reset";
  variant?: ButtonVariant;
  className?: string;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  disabled?: boolean;
}>;

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-accent-dark text-white shadow-gold hover:bg-accent active:scale-95",
  secondary:
    "bg-surface-elevated text-foreground border border-border hover:bg-slate-100 hover:border-gold/40 active:scale-95",
  outline:
    "bg-transparent text-gold border border-gold/50 hover:bg-accent-muted hover:shadow-gold active:scale-95",
  ghost:
    "bg-transparent text-foreground-muted hover:text-foreground hover:bg-slate-100",
  glass:
    "glass-gold text-gold hover:bg-gold hover:text-white active:scale-95",
};

export function Button({
  children,
  type = "button",
  variant = "primary",
  className,
  onClick,
  disabled,
}: ButtonProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-11 min-h-[44px] items-center justify-center rounded-xl px-6 text-sm font-bold uppercase tracking-wide tap-target touch-manipulation cursor-pointer transition-[transform,background-color,border-color,color,opacity] duration-100 disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant],
        className,
      )}
    >
      {children}
    </button>
  );
}
