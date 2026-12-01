import React from "react";

type BadgeVariant = "verified" | "pending" | "rejected" | "grade1" | "grade2" | "default";

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
}

const variantStyles: Record<BadgeVariant, string> = {
  verified: "bg-leaf-soft text-leaf",
  pending: "bg-honey-soft text-roast",
  rejected: "bg-clay-soft text-cherry-deep",
  grade1: "bg-roast-deep text-paper",
  grade2: "bg-roast text-paper",
  default: "bg-paper-deep text-ink-soft",
};

const dotStyles: Record<BadgeVariant, string> = {
  verified: "bg-leaf",
  pending: "bg-honey",
  rejected: "bg-cherry",
  grade1: "bg-paper",
  grade2: "bg-paper/80",
  default: "bg-ink-muted",
};

export default function Badge({ label, variant = "default" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${variantStyles[variant]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full flex-shrink-0 ${dotStyles[variant]}`} aria-hidden="true" />
      {label}
    </span>
  );
}
