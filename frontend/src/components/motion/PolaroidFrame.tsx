import { cn } from "@/lib/utils";

interface PolaroidFrameProps {
  src: string;
  alt: string;
  caption: string;
  tapeColor?: string;
  tiltDeg?: number;
  aspectClass?: string;
  className?: string;
}

/**
 * Tactile Y2K Polaroid frame with hard 2px ink border, offset shadow, and masking tape.
 */
export function PolaroidFrame({
  src,
  alt,
  caption,
  tapeColor = "#FFE156",
  tiltDeg = 0,
  aspectClass = "aspect-[4/3]",
  className,
}: PolaroidFrameProps) {
  return (
    <figure
      className={cn(
        "relative border-2 border-[#16141A] bg-[#FAF6F0] p-2.5 pb-3 text-[#16141A] shadow-[4px_4px_0px_#16141A]",
        className,
      )}
      style={tiltDeg ? { transform: `rotate(${tiltDeg}deg)` } : undefined}
    >
      <span
        aria-hidden="true"
        className="washi-tape pointer-events-none absolute -top-2.5 left-1/2 z-10 h-4 w-16 -translate-x-1/2 -rotate-2"
        style={{ backgroundColor: tapeColor }}
      />
      <img
        src={src}
        alt={alt}
        className={cn("w-full border border-[#16141A] object-cover", aspectClass)}
      />
      <figcaption className="mt-2 truncate text-center font-editorial-note text-xs text-[#16141A]">
        {caption}
      </figcaption>
    </figure>
  );
}
