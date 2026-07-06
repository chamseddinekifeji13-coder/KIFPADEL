import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type ClubBackLinkProps = {
  href: string;
  label: string;
  className?: string;
};

export function ClubBackLink({ href, label, className }: ClubBackLinkProps) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-sm font-bold text-accent-dark transition-colors hover:border-accent/40 hover:bg-accent-muted touch-manipulation",
        className,
      )}
    >
      <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden />
      {label}
    </Link>
  );
}
