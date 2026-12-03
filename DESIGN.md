# CoupleWrapped — Tactile Y2K Scrapbook Design System

To capture the playful, high-energy charm of **Spotify Wrapped 2023** without falling into generic "AI slop" (purple gradients, glowing glass cards, and sterile SaaS layouts), this project follows the **"Tactile Y2K Scrapbook"** aesthetic—mixing 2023 Wrapped's early-internet/Kid Pix nostalgia with warm, physical relationship artifacts (receipts, stickers, polaroids, and chat bubbles).

---

## 1. Core Aesthetic: "Tactile Y2K Scrapbook"

Spotify Wrapped 2023 succeeded because it tapped into **early-2000s internet nostalgia** (pixelated accents, bold color blocking, playful chaos) paired with Instagram Story-style pacing. For couples, pure neo-brutalism can feel too harsh, so soften it with analog, romantic textures:

* **Surface & Texture:** Ditch flat white/black backgrounds. Use warm off-white paper (`#FAF6F0`), deep espresso/charcoal (`#18151A`), and subtle **CSS SVG noise/risograph grain** overlays (`opacity: 0.04`) so screens feel printed rather than sterile.
* **Domain-Native Metaphors (No Generic Cards):** Instead of wrapping every stat in a rounded-rectangle card, match the container to the memory:
  * *Total Messages / Word Count* → **Thermal Receipt** (zigzag torn bottom edge, monospace font).
  * *Cute Moments / Top Quotes* → **Taped Polaroid** or **iMessage/WhatsApp Bubble** with floating reaction stickers.
  * *Couple Archetype* → **Collectible Trading Card** (interactive 3D tilt/flip).
  * *Late-Night Chatting* → **Pixelated 2000s Alarm Clock / Desktop Window**.

---

## 2. Color System & Typography

Lock a strict token system early so the UI stays cohesive across every slide.

### Color Palette (High-Contrast + Cutesy)

Pick **one** dominant background color per story slide so each swipe feels like a distinct chapter, avoiding muddy gradients:

| Role | Hex | Usage |
| --- | --- | --- |
| **Warm Cream** | `#FAF6F0` | Primary paper background, receipt backgrounds |
| **Ink Black** | `#16141A` | Primary text, 2px hard borders, brutalist drop shadows |
| **Matcha / Acid Lime** | `#C8F560` | Wrapped-style pop accent, positive streaks, badges |
| **Bubblegum Rose** | `#FF7EB6` | Romantic stats, "I love you" counters, heart stickers |
| **Butter Yellow** | `#FFE156` | Highlights, "Golden Hour" / cute moment callouts |
| **Periwinkle / Sky** | `#8EA8FF` | Late-night / 2 AM chat slides, Partner A vs. Partner B contrast |

### Typography Pairing (Max 2 Families)

Avoid default system/AI fonts like Inter or Roboto. Pair an expressive display font with a crisp monospace:

* **Display / Big Stats / Body:** *Bricolage Grotesque* (expressive, punchy neo-grotesque display and readable UI copy).
* **Data / Timestamps / Receipts / Quotes:** *Space Mono* (gives chat timestamps, italic quotes, and message counts an authentic, archived feel).
* **Rule:** Use extreme scale contrast—e.g., `64px–80px` for the hero stat number (`14,208`), `14px` monospace for the label (`MESSAGES SENT AT 2 AM`).

---

## 3. Anti-Slop ("Unslop") Guardrails

* **No Purple/Blue SaaS Gradients:** Use solid color blocks, subtle halftone/dither patterns, or hard `2px solid #16141A` offset shadows (`box-shadow: 4px 4px 0px #16141A`).
* **No Default Emoji Icons:** Replace standard OS emojis (`🔥`, `❤️`, `💬`) with custom pixel-art SVGs, hand-drawn doodle strokes, or animated sticker flourishes. (User chat emojis returned in data remain authentic chat data, while all UI chrome & decorative icons use custom pixel-art SVGs.)
* **No Card-Inside-a-Card Nesting:** Let typography and stickers breathe directly on the full-bleed slide background.
* **Stress-Test Real Data:** Always test layout with ugly real-world chat data—long partner names, 0-second reply times, or a 1-word top message—so text never overflows or breaks the container.

---

## 4. Motion & Interaction Architecture

1. **Lottie-style / Procedural Sticker Flourishes:** Lightweight animated sticker flourishes (confetti bursts, peeling stickers, beating pixel hearts) with reduced-motion fallbacks.
2. **Framer Motion (`motion/react`) for Data-Driven UI:** Counting up numbers (`RollingNumber`), bar-chart races between Partner A and Partner B, and interactive 3D trading-card flips.
3. **Pointer UX Thresholds:** For Instagram Story-style navigation (tap left/right to skip, hold to pause, swipe to advance), implement a strict **tap-vs-drag threshold (~3px / 150ms)** so users don't accidentally skip a slide while trying to pause and read a cute quote.

---

## 5. Niche UX Metrics & Viral Hooks

* **Time-to-First-Stat (TTFS) under 3 Seconds:** Put a real, punchy stat on Slide 1 immediately after upload/demo launch.
* **Framing Stats as "Awards" (Identity Hooks):** Never show a naked metric. Turn numbers into shareable, playful labels:
  * *"The Certified Yapper"* (message share leader)
  * *"No-Chill Texter (Top Speed)"* (fastest / lowest reply time)
  * *"Apology Tour"* (sorry/word tracker)
* **9:16 Export-First Layout:** Design every slide inside a centered `9:16` mobile aspect-ratio container (`max-w-[420px] aspect-[9/16]`) even on desktop. Include a one-tap **"Save Card"** button using `html-to-image` that strips away the progress bar and navigation buttons, leaving a clean, watermarked Instagram Story graphic.
* **Privacy-First Upload UX:** Explicitly state **"100% Client-Side / Private on Your Machine — Your chats stay yours"** with a custom pixel padlock illustration.
