interface MathObjectArtworkProps {
  symbol: string;
  className?: string;
}

const STROKE = "#1b2559";

/**
 * Pop-Art Flat Graphic SVG illustrations matching Catemy V4 visual language.
 * Replaces raw OS emojis in Grade 1 exercises and AI Tutor visual aids.
 */
export function MathObjectArtwork({
  symbol,
  className = "math-object-art",
}: MathObjectArtworkProps) {
  const key = symbol.trim();

  switch (key) {
    case "🍎":
    case "apple":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M32 18 C32 10 38 7 43 8" stroke={STROKE} strokeWidth="3.5" strokeLinecap="round" />
          <path
            d="M34 14 C40 8 49 9 48 16 C44 19 38 19 34 14 Z"
            fill="#00d67d"
            stroke={STROKE}
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M32 21 C24 15 11 20 11 35 C11 49 20 57 27 57 C30 57 31 55 32 55 C33 55 34 57 37 57 C44 57 53 49 53 35 C53 20 40 15 32 21 Z"
            fill="#ff3b5c"
            stroke={STROKE}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path d="M19 29 C17 33 17 38 19 41" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="25" cy="36" r="2.4" fill={STROKE} />
          <circle cx="39" cy="36" r="2.4" fill={STROKE} />
          <path d="M29 41 Q32 45 35 41" stroke={STROKE} strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );

    case "⭐":
    case "star":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M32 7 L39.5 22.5 L56.5 25 L44 37 L47 54 L32 46 L17 54 L20 37 L7.5 25 L24.5 22.5 Z"
            fill="#ffe01b"
            stroke={STROKE}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <circle cx="26" cy="32" r="2.3" fill={STROKE} />
          <circle cx="38" cy="32" r="2.3" fill={STROKE} />
          <path d="M29 37 Q32 40 35 37" stroke={STROKE} strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="21" cy="35" r="2.6" fill="#ff7aa8" opacity="0.85" />
          <circle cx="43" cy="35" r="2.6" fill="#ff7aa8" opacity="0.85" />
        </svg>
      );

    case "⚽":
    case "ball":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="32" r="24" fill="#ffffff" stroke={STROKE} strokeWidth="3.5" />
          <polygon
            points="32,20 42,27 38,39 26,39 22,27"
            fill={STROKE}
            stroke={STROKE}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M32 20 L32 8 M42 27 L54 23 M38 39 L46 51 M26 39 L18 51 M22 27 L10 23" stroke={STROKE} strokeWidth="3" />
          <path d="M25 9 L32 12 L39 9" fill={STROKE} />
          <path d="M54 23 L50 30 L55 36" fill={STROKE} />
          <path d="M10 23 L14 30 L9 36" fill={STROKE} />
        </svg>
      );

    case "🌻":
    case "sunflower":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="12" r="7" fill="#ffe01b" stroke={STROKE} strokeWidth="3" />
          <circle cx="32" cy="52" r="7" fill="#ffe01b" stroke={STROKE} strokeWidth="3" />
          <circle cx="12" cy="32" r="7" fill="#ffe01b" stroke={STROKE} strokeWidth="3" />
          <circle cx="52" cy="32" r="7" fill="#ffe01b" stroke={STROKE} strokeWidth="3" />
          <circle cx="18" cy="18" r="7" fill="#ff9f1c" stroke={STROKE} strokeWidth="3" />
          <circle cx="46" cy="18" r="7" fill="#ff9f1c" stroke={STROKE} strokeWidth="3" />
          <circle cx="18" cy="46" r="7" fill="#ff9f1c" stroke={STROKE} strokeWidth="3" />
          <circle cx="46" cy="46" r="7" fill="#ff9f1c" stroke={STROKE} strokeWidth="3" />
          <circle cx="32" cy="32" r="14" fill="#6b3e26" stroke={STROKE} strokeWidth="3.5" />
          <circle cx="27" cy="30" r="2.2" fill="#ffe01b" />
          <circle cx="37" cy="30" r="2.2" fill="#ffe01b" />
          <path d="M28 36 Q32 40 36 36" stroke="#ffe01b" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    case "🌼":
    case "daisy":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <ellipse cx="32" cy="13" rx="6" ry="9" fill="#ffffff" stroke={STROKE} strokeWidth="3" />
          <ellipse cx="32" cy="51" rx="6" ry="9" fill="#ffffff" stroke={STROKE} strokeWidth="3" />
          <ellipse cx="13" cy="32" rx="9" ry="6" fill="#ffffff" stroke={STROKE} strokeWidth="3" />
          <ellipse cx="51" cy="32" rx="9" ry="6" fill="#ffffff" stroke={STROKE} strokeWidth="3" />
          <circle cx="18" cy="18" r="7" fill="#f0f9ff" stroke={STROKE} strokeWidth="3" />
          <circle cx="46" cy="18" r="7" fill="#f0f9ff" stroke={STROKE} strokeWidth="3" />
          <circle cx="18" cy="46" r="7" fill="#f0f9ff" stroke={STROKE} strokeWidth="3" />
          <circle cx="46" cy="46" r="7" fill="#f0f9ff" stroke={STROKE} strokeWidth="3" />
          <circle cx="32" cy="32" r="12" fill="#ffe01b" stroke={STROKE} strokeWidth="3.5" />
          <circle cx="28" cy="31" r="2" fill={STROKE} />
          <circle cx="36" cy="31" r="2" fill={STROKE} />
          <path d="M29 36 Q32 39 35 36" stroke={STROKE} strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case "🌷":
    case "tulip":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M32 37 L32 57" stroke="#00b86b" strokeWidth="5" strokeLinecap="round" />
          <path d="M32 52 C22 50 17 44 17 39 C23 39 29 44 32 52 Z" fill="#00d67d" stroke={STROKE} strokeWidth="3" strokeLinejoin="round" />
          <path d="M32 52 C42 50 47 44 47 39 C41 39 35 44 32 52 Z" fill="#00d67d" stroke={STROKE} strokeWidth="3" strokeLinejoin="round" />
          <path
            d="M17 16 L24 23 L32 10 L40 23 L47 16 L47 28 C47 37 40 42 32 42 C24 42 17 37 17 28 Z"
            fill="#ff2e93"
            stroke={STROKE}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <circle cx="27" cy="29" r="2" fill="#ffffff" />
          <circle cx="37" cy="29" r="2" fill="#ffffff" />
        </svg>
      );

    case "🌸":
    case "flower":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="15" r="10" fill="#ff7eb6" stroke={STROKE} strokeWidth="3.2" />
          <circle cx="48" cy="27" r="10" fill="#ff7eb6" stroke={STROKE} strokeWidth="3.2" />
          <circle cx="42" cy="46" r="10" fill="#ff7eb6" stroke={STROKE} strokeWidth="3.2" />
          <circle cx="22" cy="46" r="10" fill="#ff7eb6" stroke={STROKE} strokeWidth="3.2" />
          <circle cx="16" cy="27" r="10" fill="#ff7eb6" stroke={STROKE} strokeWidth="3.2" />
          <circle cx="32" cy="32" r="10" fill="#ffe01b" stroke={STROKE} strokeWidth="3.2" />
        </svg>
      );

    case "🍃":
    case "leaf":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 50 C12 24 30 11 54 11 C53 35 40 52 16 52 Z"
            fill="#00d67d"
            stroke={STROKE}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path d="M12 52 L44 21" stroke={STROKE} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M25 39 L23 29 M34 30 L33 21 M29 35 L39 36" stroke={STROKE} strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );

    case "🍅":
    case "tomato":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <ellipse cx="32" cy="37" rx="22" ry="19" fill="#ff453a" stroke={STROKE} strokeWidth="3.5" />
          <path
            d="M32 11 L35 19 L45 16 L38 23 L43 27 L32 23 L21 27 L26 23 L19 16 L29 19 Z"
            fill="#00c86f"
            stroke={STROKE}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path d="M18 33 C17 37 18 41 20 43" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="26" cy="39" r="2.2" fill={STROKE} />
          <circle cx="38" cy="39" r="2.2" fill={STROKE} />
          <path d="M29 44 Q32 47 35 44" stroke={STROKE} strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    case "🐟":
    case "blue-fish":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M46 32 L58 20 L58 44 Z" fill="#00c2ff" stroke={STROKE} strokeWidth="3.2" strokeLinejoin="round" />
          <ellipse cx="29" cy="32" rx="20" ry="14" fill="#38bdf8" stroke={STROKE} strokeWidth="3.5" />
          <path d="M25 18 Q32 10 38 19" fill="#00c2ff" stroke={STROKE} strokeWidth="3" strokeLinejoin="round" />
          <circle cx="19" cy="29" r="4.2" fill="#ffffff" stroke={STROKE} strokeWidth="2.5" />
          <circle cx="18" cy="29" r="1.8" fill={STROKE} />
          <path d="M29 22 C33 27 33 37 29 42" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case "🐠":
    case "fish":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M45 32 L58 19 L58 45 Z" fill="#ffe01b" stroke={STROKE} strokeWidth="3.2" strokeLinejoin="round" />
          <ellipse cx="29" cy="32" rx="20" ry="15" fill="#ff7a00" stroke={STROKE} strokeWidth="3.5" />
          <path d="M24 17 Q31 9 39 18" fill="#ffe01b" stroke={STROKE} strokeWidth="3" strokeLinejoin="round" />
          <path d="M28 18 C32 25 32 39 28 46" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M36 20 C39 26 39 38 36 44" stroke="#ffe01b" strokeWidth="4" strokeLinecap="round" />
          <circle cx="19" cy="29" r="4.2" fill="#ffffff" stroke={STROKE} strokeWidth="2.5" />
          <circle cx="18" cy="29" r="1.8" fill={STROKE} />
        </svg>
      );

    case "🐦":
    case "bird":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M46 35 L58 29 L55 41 Z" fill="#2563eb" stroke={STROKE} strokeWidth="3" strokeLinejoin="round" />
          <path
            d="M14 34 C14 21 24 14 35 16 C45 18 50 26 49 36 C48 46 39 51 28 51 C19 51 14 44 14 34 Z"
            fill="#38bdf8"
            stroke={STROKE}
            strokeWidth="3.5"
          />
          <path d="M27 31 C34 29 41 33 41 40 C34 42 27 38 27 31 Z" fill="#ffe01b" stroke={STROKE} strokeWidth="3" strokeLinejoin="round" />
          <polygon points="14,31 6,35 15,38" fill="#ff7a00" stroke={STROKE} strokeWidth="3" strokeLinejoin="round" />
          <circle cx="23" cy="27" r="3.6" fill="#ffffff" stroke={STROKE} strokeWidth="2.4" />
          <circle cx="22.2" cy="27" r="1.6" fill={STROKE} />
        </svg>
      );

    case "🦋":
    case "butterfly":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <ellipse cx="19" cy="24" rx="13" ry="11" fill="#9b1dff" stroke={STROKE} strokeWidth="3.2" />
          <ellipse cx="45" cy="24" rx="13" ry="11" fill="#9b1dff" stroke={STROKE} strokeWidth="3.2" />
          <ellipse cx="21" cy="42" rx="10" ry="9" fill="#ff2e93" stroke={STROKE} strokeWidth="3.2" />
          <ellipse cx="43" cy="42" rx="10" ry="9" fill="#ff2e93" stroke={STROKE} strokeWidth="3.2" />
          <circle cx="18" cy="24" r="4" fill="#ffe01b" />
          <circle cx="46" cy="24" r="4" fill="#ffe01b" />
          <rect x="28.5" y="16" width="7" height="34" rx="3.5" fill="#1b2559" />
          <path d="M30 16 L24 9 M34 16 L40 9" stroke={STROKE} strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );

    case "🔴":
    case "red-dot":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="32" r="22" fill="#ff3b5c" stroke={STROKE} strokeWidth="3.5" />
          <path d="M21 22 C24 18 29 17 33 17" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );

    case "🔵":
    case "blue-dot":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="32" r="22" fill="#2563eb" stroke={STROKE} strokeWidth="3.5" />
          <path d="M21 22 C24 18 29 17 33 17" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );

    case "🟣":
    case "purple-dot":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <circle cx="32" cy="32" r="22" fill="#8b1eff" stroke={STROKE} strokeWidth="3.5" />
          <path d="M21 22 C24 18 29 17 33 17" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );

    case "🟦":
    case "block":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect x="11" y="11" width="42" height="42" rx="10" fill="#2563eb" stroke={STROKE} strokeWidth="3.5" />
          <rect x="18" y="18" width="28" height="28" rx="6" fill="#38bdf8" stroke={STROKE} strokeWidth="2.5" />
          <path d="M23 24 L31 24" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );

    case "┃":
    case "stick":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <rect x="24" y="6" width="16" height="52" rx="8" fill="#ff8e1f" stroke={STROKE} strokeWidth="3.5" />
          <path d="M24 22 L40 22 M24 42 L40 42" stroke={STROKE} strokeWidth="3" />
          <path d="M29 12 L29 17" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case "🍬":
    case "candy":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <polygon points="8,20 20,32 8,44" fill="#ff2e93" stroke={STROKE} strokeWidth="3" strokeLinejoin="round" />
          <polygon points="56,20 44,32 56,44" fill="#ff2e93" stroke={STROKE} strokeWidth="3" strokeLinejoin="round" />
          <circle cx="32" cy="32" r="15" fill="#ffe01b" stroke={STROKE} strokeWidth="3.5" />
          <path d="M24 23 L40 41 M21 31 L33 43 M31 21 L43 33" stroke="#ff2e93" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );

    case "✏️":
    case "pencil":
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          <path d="M16 48 L22 32 L44 10 L54 20 L32 42 Z" fill="#ffe01b" stroke={STROKE} strokeWidth="3.2" strokeLinejoin="round" />
          <path d="M40 14 L50 24 L54 20 L44 10 Z" fill="#ff7eb6" stroke={STROKE} strokeWidth="3.2" strokeLinejoin="round" />
          <polygon points="16,48 22,32 32,42" fill="#fed7aa" stroke={STROKE} strokeWidth="3.2" strokeLinejoin="round" />
          <polygon points="16,48 19,40 24,45" fill={STROKE} />
        </svg>
      );

    default:
      return <span className="math-art-text" aria-hidden="true">{symbol}</span>;
  }
}
