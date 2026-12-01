import Image from "next/image";
import { ViewTransition } from "react";
import type { Locale } from "@/src/i18n/config";
import type { Coffee, ColorToken } from "@/src/content/coffees";
import { cn } from "@/src/components/ui";

const caption =
  "absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] rounded-full bg-ink/75 px-2.5 py-1 text-xs text-paper";

/** Drawn contour artwork for origins without a photograph. */
function Artwork({
  palette,
  label,
  className,
}: {
  palette: [ColorToken, ColorToken];
  label: string;
  className?: string;
}) {
  const [a, b] = palette;
  return (
    <div
      role="img"
      aria-label={label}
      className={cn("overflow-hidden", className)}
      style={{
        background: `linear-gradient(160deg, var(--color-${a}), var(--color-${b}))`,
      }}
    >
      <svg
        viewBox="0 0 400 300"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full text-paper opacity-30"
        aria-hidden="true"
      >
        {Array.from({ length: 9 }, (_, i) => (
          <path
            key={i}
            d={`M-20 ${300 - i * 26} C 80 ${250 - i * 30}, 160 ${290 - i * 22}, 240 ${235 - i * 28} S 380 ${200 - i * 24}, 430 ${215 - i * 26}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
          />
        ))}
      </svg>
    </div>
  );
}

/**
 * Shows an origin's photograph, or the drawn artwork when there is none.
 * The parent sets the shape (aspect ratio or height) through className.
 */
export function OriginVisual({
  coffee,
  lang,
  className,
  sizes,
  priority = false,
  showCaption = false,
  artworkLabel,
  morph = false,
  zoomOnHover = false,
}: {
  coffee: Coffee;
  lang: Locale;
  className?: string;
  sizes: string;
  priority?: boolean;
  showCaption?: boolean;
  /** Caption shown on drawn artwork, e.g. "Illustration". */
  artworkLabel?: string;
  /** Pair this visual with the same origin on another page (card to detail photo morph). */
  morph?: boolean;
  /** Slight photo zoom when the parent `group` is hovered with a fine pointer. */
  zoomOnHover?: boolean;
}) {
  const place = coffee.region[lang];
  const visual = renderVisual();
  return morph ? (
    <ViewTransition
      name={`origin-${coffee.slug}`}
      share="photo-morph"
      default="none"
    >
      {visual}
    </ViewTransition>
  ) : (
    visual
  );

  function renderVisual() {
    if (!coffee.photo) {
      return (
        <div className={cn("relative", className)}>
          <Artwork
            palette={coffee.palette}
            label={`${coffee.name}, ${place}`}
            className="absolute inset-0"
          />
          {showCaption && (
            <span className={caption}>
              {artworkLabel ? `${artworkLabel} · ${place}` : place}
            </span>
          )}
        </div>
      );
    }
    const p = coffee.photo;
    return (
      <div className={cn("relative overflow-hidden bg-paper-deep", className)}>
        <Image
          src={p.src}
          alt={p.alt[lang]}
          fill
          sizes={sizes}
          priority={priority}
          className={cn(
            "object-cover",
            zoomOnHover &&
              "transition-[scale] duration-300 ease-out pointer-fine:group-hover:scale-[1.03] motion-reduce:group-hover:scale-100",
          )}
        />
        {showCaption && <span className={caption}>{place}</span>}
      </div>
    );
  }
}
