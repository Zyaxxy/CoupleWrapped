import { motion, useReducedMotion } from "motion/react";

export type PixelKind =
  | "heart"
  | "trophy"
  | "bolt"
  | "moon"
  | "spark"
  | "chat"
  | "padlock"
  | "crown"
  | "cassette"
  | "clock"
  | "ghost";

interface PixelStickerProps {
  kind: PixelKind;
  color?: string;
  accent?: string;
  size?: number;
  animateFloat?: boolean;
  className?: string;
}

/**
 * Custom 16x16 grid pixel-art SVG stickers — replaces OS emojis & canvas gradients.
 */
export function PixelSticker({
  kind,
  color = "#FF7EB6",
  accent = "#FFE156",
  size = 44,
  animateFloat = true,
  className = "",
}: PixelStickerProps) {
  const prefersReduced = useReducedMotion();

  const renderGrid = () => {
    switch (kind) {
      case "heart":
        return (
          <>
            <path
              d="M3 2h3v1h1v1h2V3h1V2h3v1h1v4h-1v2h-1v1h-1v1h-1v1H9v1H7v-1H6v-1H5v-1H4V9H3V7H2V3h1V2z"
              fill={color}
              stroke="#16141A"
              strokeWidth="1"
              shapeRendering="crispEdges"
            />
            <rect x="4" y="4" width="2" height="2" fill="#FAF6F0" />
          </>
        );
      case "trophy":
        return (
          <>
            <path
              d="M4 2h8v5h-1v2H9v2h2v2H5v-2h2V9H5V7H4V2z"
              fill={color}
              stroke="#16141A"
              strokeWidth="1"
              shapeRendering="crispEdges"
            />
            <rect x="2" y="3" width="2" height="3" fill={accent} stroke="#16141A" strokeWidth="1" />
            <rect x="12" y="3" width="2" height="3" fill={accent} stroke="#16141A" strokeWidth="1" />
            <rect x="6" y="4" width="2" height="2" fill="#FAF6F0" />
          </>
        );
      case "bolt":
        return (
          <path
            d="M8 1h4L9 6h4l-6 9 1-6H4L8 1z"
            fill={color}
            stroke="#16141A"
            strokeWidth="1"
            strokeLinejoin="miter"
            shapeRendering="crispEdges"
          />
        );
      case "moon":
        return (
          <>
            <path
              d="M9 2H6v1H4v2H3v6h1v2h2v1h4v-1h2v-2h-2v1H8v-1H6V9H5V7h1V5h2V4h2V3H9V2z"
              fill={color}
              stroke="#16141A"
              strokeWidth="1"
              shapeRendering="crispEdges"
            />
            <rect x="11" y="4" width="2" height="2" fill={accent} />
            <rect x="13" y="7" width="1" height="1" fill={accent} />
          </>
        );
      case "padlock":
        return (
          <>
            <path
              d="M5 7V4h1V3h4v1h1v3"
              fill="none"
              stroke="#16141A"
              strokeWidth="1.5"
              shapeRendering="crispEdges"
            />
            <rect
              x="3"
              y="7"
              width="10"
              height="7"
              fill={color}
              stroke="#16141A"
              strokeWidth="1.2"
              shapeRendering="crispEdges"
            />
            <rect x="7" y="9" width="2" height="3" fill="#16141A" />
          </>
        );
      case "crown":
        return (
          <>
            <path
              d="M2 12V5l3 3 3-5 3 5 3-3v7H2z"
              fill={color}
              stroke="#16141A"
              strokeWidth="1.2"
              shapeRendering="crispEdges"
            />
            <rect x="2" y="12" width="12" height="2" fill={accent} stroke="#16141A" strokeWidth="1" />
            <rect x="7" y="9" width="2" height="2" fill="#FF7EB6" />
          </>
        );
      case "chat":
        return (
          <>
            <path
              d="M2 3h12v8H7l-3 3v-3H2V3z"
              fill={color}
              stroke="#16141A"
              strokeWidth="1.2"
              shapeRendering="crispEdges"
            />
            <rect x="5" y="6" width="1.5" height="1.5" fill="#16141A" />
            <rect x="7.5" y="6" width="1.5" height="1.5" fill="#16141A" />
            <rect x="10" y="6" width="1.5" height="1.5" fill="#16141A" />
          </>
        );
      case "cassette":
        return (
          <>
            <rect
              x="1"
              y="3"
              width="14"
              height="10"
              fill={color}
              stroke="#16141A"
              strokeWidth="1.2"
              shapeRendering="crispEdges"
            />
            <rect x="3" y="5" width="10" height="4" fill="#FAF6F0" stroke="#16141A" strokeWidth="1" />
            <rect x="4" y="6" width="2" height="2" fill="#16141A" />
            <rect x="10" y="6" width="2" height="2" fill="#16141A" />
            <rect x="4" y="10" width="8" height="2" fill={accent} />
          </>
        );
      case "clock":
        return (
          <>
            <rect
              x="2"
              y="2"
              width="12"
              height="12"
              fill={color}
              stroke="#16141A"
              strokeWidth="1.2"
              shapeRendering="crispEdges"
            />
            <rect x="7" y="4" width="1.5" height="4.5" fill="#16141A" />
            <rect x="7" y="7" width="4" height="1.5" fill="#16141A" />
          </>
        );
      case "ghost":
        return (
          <>
            <path
              d="M5 2h6v1h1v1h1v9l-2-1.5L9.5 13 8 11.5 6.5 13 5 11.5 3 13V4h1V3h1V2z"
              fill={color}
              stroke="#16141A"
              strokeWidth="1.2"
              shapeRendering="crispEdges"
            />
            <rect x="5.5" y="6" width="1.6" height="2" fill="#16141A" />
            <rect x="9" y="6" width="1.6" height="2" fill="#16141A" />
          </>
        );
      case "spark":
      default:
        return (
          <>
            <path
              d="M7 1h2v4h1v1h4v2h-4v1H9v4H7V9H6V8H2V6h4V5h1V1z"
              fill={color}
              stroke="#16141A"
              strokeWidth="1"
              shapeRendering="crispEdges"
            />
            <rect x="7" y="6" width="2" height="2" fill="#FAF6F0" />
          </>
        );
    }
  };

  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 drop-shadow-[2px_2px_0px_#16141A] ${className}`}
      initial={prefersReduced ? false : { scale: 0.5, rotate: -10, opacity: 0 }}
      animate={
        prefersReduced || !animateFloat
          ? { scale: 1, opacity: 1 }
          : {
              scale: 1,
              opacity: 1,
              y: [0, -4, 0],
              rotate: [-4, 4, -4],
            }
      }
      transition={
        prefersReduced || !animateFloat
          ? { duration: 0.2 }
          : {
              scale: { type: "spring", stiffness: 360, damping: 20 },
              opacity: { duration: 0.2 },
              y: { duration: 3.2, repeat: Infinity, ease: "easeInOut" },
              rotate: { duration: 4.4, repeat: Infinity, ease: "easeInOut" },
            }
      }
    >
      {renderGrid()}
    </motion.svg>
  );
}
