import { cn } from "./cn";

// One small icon set: 24px grid, 1.75 stroke, round caps. Add paths here, never glyphs.
const paths = {
  check: "M5 12.5l4.5 4.5L19 7.5",
  x: "M6 6l12 12M18 6L6 18",
  clock: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
  circle: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  halfCircle: "M12 3a9 9 0 1 0 0 18V3zM21 12a9 9 0 0 1-9 9M12 3a9 9 0 0 1 9 9",
  arrowRight: "M5 12h14M13 6l6 6-6 6",
  arrowLeft: "M19 12H5M11 6l-6 6 6 6",
  mail: "M3 6h18v12H3zM3 7l9 6 9-6",
  alert: "M12 8v5M12 16.5v.5M10.3 3.9L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
  folder: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  fileText: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4",
  upload: "M12 16V4M7 9l5-5 5 5M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2",
  lock: "M5 11h14v9H5zM8 11V7a4 4 0 0 1 8 0v4",
  pen: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  bean: "M12 3c4.5 0 7.5 3.6 7.5 9s-3 9-7.5 9-7.5-3.6-7.5-9 3-9 7.5-9zM12 3c-1.8 3.5-1.8 14.5 0 18",
} as const;

export type IconName = keyof typeof paths;

export function Icon({
  name,
  className,
  label,
}: {
  name: IconName;
  className?: string;
  /** Give a label only when the icon carries meaning on its own. */
  label?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("h-4 w-4 shrink-0", className)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d={paths[name]} />
    </svg>
  );
}
