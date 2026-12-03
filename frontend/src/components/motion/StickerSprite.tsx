import { PixelSticker, type PixelKind } from "@/components/y2k/PixelSticker";

type StickerKind = "spark" | "heart" | "bolt" | "moon" | "crown" | "bow";

interface StickerSpriteProps {
  kind: StickerKind;
  color: string;
  accent?: string;
  size?: number;
  className?: string;
}

const KIND_MAP: Record<StickerKind, PixelKind> = {
  spark: "spark",
  heart: "heart",
  bolt: "bolt",
  moon: "moon",
  crown: "crown",
  bow: "cassette",
};

/**
 * Crisp pixel-art SVG sticker wrapper preserving backwards-compatible StickerSprite API.
 */
export function StickerSprite({
  kind,
  color,
  accent = "#FFE156",
  size = 48,
  className = "",
}: StickerSpriteProps) {
  return (
    <PixelSticker
      kind={KIND_MAP[kind] ?? "spark"}
      color={color}
      accent={accent}
      size={size}
      className={className}
    />
  );
}
