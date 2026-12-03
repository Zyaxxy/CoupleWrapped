import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { PixelSticker, type PixelKind } from "@/components/y2k/PixelSticker";

/**
 * Thermal Receipt with crisp vector zigzag torn edges and monospace styling.
 */
export function ThermalReceipt({
  children,
  headerLabel = "COUPLE_WRAPPED // RECEIPT",
  footerLabel = "THANK YOU FOR TEXTING",
  className = "",
}: {
  children: ReactNode;
  headerLabel?: string;
  footerLabel?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative drop-shadow-[4px_4px_0px_#16141A]", className)}>
      {/* Zigzag top edge */}
      <svg
        viewBox="0 0 240 8"
        preserveAspectRatio="none"
        className="block h-2 w-full"
        aria-hidden="true"
      >
        <polygon
          points="0,8 6,1 12,8 18,1 24,8 30,1 36,8 42,1 48,8 54,1 60,8 66,1 72,8 78,1 84,8 90,1 96,8 102,1 108,8 114,1 120,8 126,1 132,8 138,1 144,8 150,1 156,8 162,1 168,8 174,1 180,8 186,1 192,8 198,1 204,8 210,1 216,8 222,1 228,8 234,1 240,8"
          fill="#FAF6F0"
          stroke="#16141A"
          strokeWidth="1.5"
        />
      </svg>

      <div className="border-x-2 border-[#16141A] bg-[#FAF6F0] px-4 py-3 font-mono-nums text-[#16141A]">
        <div className="border-b-2 border-dashed border-[#16141A]/35 pb-2 text-center text-[10px] font-bold uppercase tracking-widest">
          {headerLabel}
        </div>
        <div className="py-2">{children}</div>
        <div className="mt-1 border-t-2 border-dashed border-[#16141A]/35 pt-2 text-center">
          {/* Crisp CSS Barcode */}
          <div className="mx-auto mb-1.5 flex h-4 w-3/4 items-stretch justify-center gap-[2px]" aria-hidden="true">
            {[2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 2, 1].map((w, i) => (
              <span
                key={i}
                className="bg-[#16141A]"
                style={{ width: `${w * 2}px` }}
              />
            ))}
          </div>
          <p className="text-[9px] font-bold uppercase tracking-widest text-[#4C4652]">
            {footerLabel}
          </p>
        </div>
      </div>

      {/* Zigzag bottom edge */}
      <svg
        viewBox="0 0 240 8"
        preserveAspectRatio="none"
        className="block h-2 w-full"
        aria-hidden="true"
      >
        <polygon
          points="0,0 6,7 12,0 18,7 24,0 30,7 36,0 42,7 48,0 54,7 60,0 66,7 72,0 78,7 84,0 90,7 96,0 102,7 108,0 114,7 120,0 126,7 132,0 138,7 144,0 150,7 156,0 162,7 168,0 174,7 180,0 186,7 192,0 198,7 204,0 210,7 216,0 222,7 228,0 234,7 240,0"
          fill="#FAF6F0"
          stroke="#16141A"
          strokeWidth="1.5"
        />
      </svg>
    </div>
  );
}

/**
 * Y2K Desktop Window container (early-2000s pixel titlebar + hard 2px border).
 */
export function DesktopWindow({
  title,
  headerBg = "#8EA8FF",
  bodyBg = "#FAF6F0",
  children,
  className = "",
  bodyClassName = "",
}: {
  title: string;
  headerBg?: string;
  bodyBg?: string;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <div
      className={cn(
        "border-2 border-[#16141A] shadow-[4px_4px_0px_#16141A]",
        className,
      )}
      style={{ backgroundColor: bodyBg }}
    >
      <div
        className="flex items-center justify-between border-b-2 border-[#16141A] px-3 py-1.5"
        style={{ backgroundColor: headerBg }}
      >
        <span className="truncate font-mono-nums text-[11px] font-bold uppercase tracking-wider text-[#16141A]">
          {title}
        </span>
        <div className="flex items-center gap-1" aria-hidden="true">
          <span className="inline-flex h-3.5 w-3.5 items-center justify-center border border-[#16141A] bg-[#FAF6F0] font-mono-nums text-[9px] font-bold leading-none text-[#16141A]">
            _
          </span>
          <span className="inline-flex h-3.5 w-3.5 items-center justify-center border border-[#16141A] bg-[#FAF6F0] font-mono-nums text-[9px] font-bold leading-none text-[#16141A]">
            x
          </span>
        </div>
      </div>
      <div className={cn("p-3.5", bodyClassName)}>{children}</div>
    </div>
  );
}

/**
 * Chat Bubble with hard 2px border & optional floating pixel sticker reaction.
 */
export function ChatBubble({
  sender,
  text,
  align = "left",
  bgColor = "#FAF6F0",
  timestamp,
  reactionKind,
  className = "",
}: {
  sender: string;
  text: string;
  align?: "left" | "right";
  bgColor?: string;
  timestamp?: string;
  reactionKind?: PixelKind;
  className?: string;
}) {
  return (
    <div className={cn("flex", align === "right" ? "justify-end" : "justify-start", className)}>
      <div
        className={cn(
          "relative max-w-[88%] border-2 border-[#16141A] px-3.5 py-2 shadow-[3px_3px_0px_#16141A]",
          align === "right" ? "rounded-2xl rounded-br-none" : "rounded-2xl rounded-bl-none",
        )}
        style={{ backgroundColor: bgColor }}
      >
        <div className="mb-0.5 flex items-center justify-between gap-3 font-mono-nums text-[10px] font-bold uppercase tracking-wider text-[#4C4652]">
          <span className="truncate">{sender}</span>
          {timestamp && <span className="shrink-0">{timestamp}</span>}
        </div>
        <p className="break-words text-xs font-medium leading-snug text-[#16141A]">{text}</p>
        {reactionKind && (
          <div className="pointer-events-none absolute -bottom-2.5 -right-2.5">
            <PixelSticker kind={reactionKind} size={22} animateFloat={false} />
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Playful Spotify-Wrapped-style Identity Hook / Award Badge.
 */
export function AwardStamp({
  label,
  eyebrow = "AWARD UNLOCKED",
  bgColor = "#FFE156",
  iconKind = "trophy",
  className = "",
}: {
  label: string;
  eyebrow?: string;
  bgColor?: string;
  iconKind?: PixelKind;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 border-2 border-[#16141A] px-3 py-1.5 shadow-[3px_3px_0px_#16141A]",
        className,
      )}
      style={{ backgroundColor: bgColor }}
    >
      <PixelSticker kind={iconKind} color="#FF7EB6" accent="#C8F560" size={24} animateFloat={false} />
      <div className="min-w-0 leading-tight">
        <p className="font-mono-nums text-[9px] font-bold uppercase tracking-widest text-[#16141A]/75">
          {eyebrow}
        </p>
        <p className="truncate font-display text-xs font-extrabold uppercase tracking-tight text-[#16141A]">
          {label}
        </p>
      </div>
    </div>
  );
}
