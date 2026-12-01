import { cn } from "./cn";
import { Icon, type IconName } from "./Icon";

export type Status = "Verified" | "Pending" | "Rejected" | "Available" | "Reserved";

const styles: Record<Status, { className: string; icon: IconName }> = {
  Verified: { className: "bg-leaf-soft text-leaf", icon: "check" },
  Available: { className: "bg-leaf-soft text-leaf", icon: "check" },
  Pending: { className: "bg-honey-soft text-roast", icon: "clock" },
  Reserved: { className: "bg-honey-soft text-roast", icon: "clock" },
  Rejected: { className: "bg-clay-soft text-cherry-deep", icon: "x" },
};

/** Status is never shown by colour alone: every pill has an icon and a label. */
export function StatusPill({ status, label }: { status: Status; label?: string }) {
  const s = styles[status];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full py-0.5 pl-1.5 pr-2.5 text-xs font-medium",
        s.className,
      )}
    >
      <Icon name={s.icon} className="h-3.5 w-3.5" />
      {label ?? status}
    </span>
  );
}
