import { useRef, type SVGProps } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

type MascotProps = SVGProps<SVGSVGElement>;

function isJsdomOrReducedMotion(): boolean {
  if (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent)) {
    return true;
  }
  if (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  ) {
    return true;
  }
  return false;
}

/**
 * Pop-Art / Scandinavian Flat Graphic Catemy Avatar
 * Inspired by bold lineless colorful flat-vector cats:
 * white cat silhouette, bright turquoise eye-rings, pink inner ears,
 * orange triangle nose, crisp whiskers, and a royal-blue/yellow grad cap.
 */
export function CatemyAvatarSvg({ className, ...props }: MascotProps) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      role="img"
      aria-label="Catemy"
      {...props}
    >
      <circle cx="60" cy="60" r="60" fill="#131b3a" />
      {/* Cat head & ears */}
      <path
        d="M24 98 C24 62 28 38 34 26 L48 44 C55 42 65 42 72 44 L86 26 C92 38 96 62 96 98 Z"
        fill="#ffffff"
      />
      {/* Hot-pink inner ears */}
      <polygon points="35,34 44,46 31,52" fill="#ff2e88" />
      <polygon points="85,34 76,46 89,52" fill="#ff2e88" />
      {/* Forehead stripes */}
      <rect x="54" y="45" width="4" height="10" rx="2" fill="#131b3a" />
      <rect x="61" y="44" width="4" height="12" rx="2" fill="#131b3a" />
      {/* Big turquoise eye-rings */}
      <circle cx="44" cy="68" r="12" fill="#00c8d7" />
      <circle cx="76" cy="68" r="12" fill="#00c8d7" />
      <circle cx="45" cy="68" r="6" fill="#131b3a" />
      <circle cx="75" cy="68" r="6" fill="#131b3a" />
      <circle cx="47" cy="65" r="2.2" fill="#ffffff" />
      <circle cx="77" cy="65" r="2.2" fill="#ffffff" />
      {/* Rosy cheek dots */}
      <ellipse cx="32" cy="80" rx="5.5" ry="3.5" fill="#ff85b3" />
      <ellipse cx="88" cy="80" rx="5.5" ry="3.5" fill="#ff85b3" />
      {/* Orange nose + cute w mouth */}
      <polygon points="56,76 64,76 60,82" fill="#ff6b00" />
      <path
        d="M52 84 Q56 89 60 83 Q64 89 68 84"
        fill="none"
        stroke="#131b3a"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Whiskers */}
      <g stroke="#131b3a" strokeWidth="2.2" strokeLinecap="round">
        <line x1="20" y1="74" x2="31" y2="75" />
        <line x1="18" y1="81" x2="30" y2="80" />
        <line x1="100" y1="74" x2="89" y2="75" />
        <line x1="102" y1="81" x2="90" y2="80" />
      </g>
      {/* Star bandana peek */}
      <polygon points="36,96 84,96 60,114" fill="#ff2e88" />
      <polygon
        points="60,99 62,104 67,104 63,107 64,112 60,109 56,112 57,107 53,104 58,104"
        fill="#ffe01b"
      />
      {/* Tilted graduation cap */}
      <polygon points="60,12 92,24 60,36 28,24" fill="#2b4eff" />
      <rect x="46" y="29" width="28" height="9" rx="3" fill="#ffe01b" />
      <line x1="88" y1="25" x2="90" y2="41" stroke="#ffe01b" strokeWidth="3" strokeLinecap="round" />
      <circle cx="90" cy="43" r="3.5" fill="#ffe01b" />
    </svg>
  );
}

/**
 * Full-bleed Hero Scene: Catemy & Colorful Pop-Art Cat Squad!
 * Recreates the joyful dense colorful flat-vector cats energy:
 * yellow, periwinkle, tangerine, black, and our star White Catemy with turquoise eye-rings & star bandana.
 */
export function CatemyHeroSceneSvg({ className, ...props }: MascotProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useGSAP(
    () => {
      if (isJsdomOrReducedMotion() || !svgRef.current) return;

      // 1. Center Star Catemy: glance left/right + natural blink + periodic happy laugh
      const mainPupils = svgRef.current.querySelector(".hero-main-pupils");
      if (mainPupils) {
        const glanceTl = gsap.timeline({ repeat: -1, repeatDelay: 1.4 });
        glanceTl
          .to(mainPupils, { x: 4.5, y: -1, duration: 0.45, ease: "power2.inOut" })
          .to(mainPupils, { x: 4.5, y: -1, duration: 1.1 })
          .to(mainPupils, { x: -4.5, y: 0, duration: 0.55, ease: "power2.inOut" })
          .to(mainPupils, { x: -4.5, y: 0, duration: 0.9 })
          .to(mainPupils, { x: 0, y: 0, duration: 0.45, ease: "power2.out" });
      }

      const mainEyes = svgRef.current.querySelector(".hero-main-eyes");
      if (mainEyes) {
        const blinkTl = gsap.timeline({ repeat: -1, repeatDelay: 3.4 });
        blinkTl
          .to(mainEyes, { scaleY: 0.1, svgOrigin: "112 106", duration: 0.08, ease: "power2.in" })
          .to(mainEyes, { scaleY: 1, svgOrigin: "112 106", duration: 0.1, ease: "power2.out" });
      }

      const mainLaugh = svgRef.current.querySelector(".hero-main-laugh");
      const mainSmile = svgRef.current.querySelector(".hero-main-smile");
      if (mainLaugh && mainSmile) {
        const laughTl = gsap.timeline({ repeat: -1, repeatDelay: 3.2, delay: 1.2 });
        laughTl
          .set(mainSmile, { opacity: 0 })
          .to(mainLaugh, { opacity: 1, scaleY: 1, svgOrigin: "112 138", duration: 0.16, ease: "back.out(2)" })
          .to(mainLaugh, { scaleY: 0.85, svgOrigin: "112 138", duration: 0.18, yoyo: true, repeat: 3, ease: "sine.inOut" })
          .to(mainLaugh, { opacity: 0, duration: 0.14 })
          .set(mainSmile, { opacity: 1 });
      }

      // 2. Back-left Sunny Yellow Cat: playful side-to-side eye glance
      const yellowEyes = svgRef.current.querySelector(".hero-yellow-eyes");
      if (yellowEyes) {
        const yGlance = gsap.timeline({ repeat: -1, repeatDelay: 1.8, delay: 0.5 });
        yGlance
          .to(yellowEyes, { x: 4, duration: 0.4, ease: "power2.inOut" })
          .to(yellowEyes, { x: 4, duration: 1.0 })
          .to(yellowEyes, { x: -3.5, duration: 0.45, ease: "power2.inOut" })
          .to(yellowEyes, { x: -3.5, duration: 0.8 })
          .to(yellowEyes, { x: 0, duration: 0.4, ease: "power2.out" });
      }

      // 3. Back-right Tangerine Curious Cat: wide-eyed glance left & right
      const orangePupils = svgRef.current.querySelector(".hero-orange-pupils");
      if (orangePupils) {
        const oGlance = gsap.timeline({ repeat: -1, repeatDelay: 1.2, delay: 0.9 });
        oGlance
          .to(orangePupils, { x: 6, y: -1.5, duration: 0.38, ease: "power2.inOut" })
          .to(orangePupils, { x: 6, y: -1.5, duration: 1.15 })
          .to(orangePupils, { x: -2.5, y: 1, duration: 0.42, ease: "power2.inOut" })
          .to(orangePupils, { x: -2.5, y: 1, duration: 0.9 })
          .to(orangePupils, { x: 0, y: 0, duration: 0.35, ease: "power2.out" });
      }

      // 4. Mid-right Pink-Patch Cat: glance with its pink-patch eye
      const pinkPupil = svgRef.current.querySelector(".hero-pink-pupil");
      if (pinkPupil) {
        const pGlance = gsap.timeline({ repeat: -1, repeatDelay: 2.1, delay: 1.5 });
        pGlance
          .to(pinkPupil, { x: -4.5, duration: 0.35, ease: "power2.inOut" })
          .to(pinkPupil, { x: -4.5, duration: 0.95 })
          .to(pinkPupil, { x: 4, duration: 0.4, ease: "power2.inOut" })
          .to(pinkPupil, { x: 4, duration: 0.85 })
          .to(pinkPupil, { x: 0, duration: 0.35, ease: "power2.out" });
      }

      // 5. Back-center Periwinkle & Mid-left Black Cat: happy laughing bob
      const blueCat = svgRef.current.querySelector(".hero-blue-cat");
      if (blueCat) {
        gsap.to(blueCat, {
          y: -5,
          duration: 1.6,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
      }

      const blackCat = svgRef.current.querySelector(".hero-black-cat");
      if (blackCat) {
        const blackTl = gsap.timeline({ repeat: -1, repeatDelay: 2.2, delay: 0.8 });
        blackTl
          .to(blackCat, { y: -6, duration: 0.22, ease: "power2.out" })
          .to(blackCat, { y: 0, duration: 0.2, ease: "power2.in" })
          .to(blackCat, { y: -4, duration: 0.18, ease: "power2.out" })
          .to(blackCat, { y: 0, duration: 0.2, ease: "power2.in" });
      }

      // 6. Floating math badges (1, +, 3) & cap tassel sway
      gsap.to(svgRef.current.querySelectorAll(".hero-float-badge"), {
        y: -5,
        duration: 1.8,
        stagger: 0.35,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });

      const tassel = svgRef.current.querySelector(".hero-cap-tassel");
      if (tassel) {
        gsap.to(tassel, {
          rotation: 8,
          svgOrigin: "162 18",
          duration: 1.4,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
      }
    },
    { scope: svgRef },
  );

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 460 360"
      className={className}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="Mèo Catemy và những người bạn mèo học Toán"
      {...props}
    >
      {/* Rich dark-navy backdrop */}
      <rect width="460" height="360" fill="#131b3a" />

      {/* Back-left: Sunny Yellow Cat */}
      <g transform="translate(8, 22)">
        <path d="M12 220 L18 55 L42 18 L58 48 L92 48 L108 18 L132 55 L138 220 Z" fill="#ffe01b" />
        <polygon points="40,28 50,48 28,50" fill="#ff6b00" />
        <polygon points="110,28 100,48 122,50" fill="#ff6b00" />
        <rect x="68" y="48" width="6" height="16" rx="3" fill="#131b3a" />
        <rect x="78" y="48" width="6" height="12" rx="3" fill="#131b3a" />
        <g className="hero-yellow-eyes">
          <circle cx="52" cy="86" r="7" fill="#131b3a" />
          <circle cx="98" cy="86" r="7" fill="#131b3a" />
        </g>
        <ellipse cx="36" cy="100" rx="8" ry="5" fill="#ff85b3" />
        <ellipse cx="114" cy="100" rx="8" ry="5" fill="#ff85b3" />
        <polygon points="70,94 80,94 75,102" fill="#ff6b00" />
        <path d="M64 105 Q70 112 75 104 Q80 112 86 105" fill="none" stroke="#131b3a" strokeWidth="3.5" strokeLinecap="round" />
      </g>

      {/* Back-center: Periwinkle Blue Happy Cat */}
      <g transform="translate(138, 6)">
        <g className="hero-blue-cat">
          <path d="M14 230 L20 56 L46 14 L64 46 L112 46 L130 14 L156 56 L162 230 Z" fill="#6c8cff" />
          <polygon points="44,24 56,46 32,48" fill="#ff85b3" />
          <polygon points="132,24 120,46 144,48" fill="#ff85b3" />
          {/* Happy closed eyes */}
          <path d="M48 86 Q60 76 72 86" fill="none" stroke="#131b3a" strokeWidth="4" strokeLinecap="round" />
          <path d="M104 86 Q116 76 128 86" fill="none" stroke="#131b3a" strokeWidth="4" strokeLinecap="round" />
          <ellipse cx="40" cy="100" rx="9" ry="5.5" fill="#ff85b3" />
          <ellipse cx="136" cy="100" rx="9" ry="5.5" fill="#ff85b3" />
          <polygon points="82,92 94,92 88,101" fill="#131b3a" />
          <path d="M74 104 Q81 112 88 103 Q95 112 102 104" fill="none" stroke="#131b3a" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      </g>

      {/* Back-right: Tangerine Orange Curious Cat */}
      <g transform="translate(296, 18)">
        <path d="M10 230 L18 58 L42 18 L60 48 L104 48 L122 18 L146 58 L154 230 Z" fill="#ff5500" />
        <polygon points="42,28 54,48 30,50" fill="#ffe01b" />
        <polygon points="122,28 110,48 134,50" fill="#ffe01b" />
        {/* Big white expressive eyes */}
        <circle cx="56" cy="86" r="14" fill="#ffffff" />
        <circle cx="108" cy="86" r="14" fill="#ffffff" />
        <g className="hero-orange-pupils">
          <circle cx="52" cy="86" r="7" fill="#131b3a" />
          <circle cx="104" cy="86" r="7" fill="#131b3a" />
        </g>
        <ellipse cx="36" cy="104" rx="9" ry="5.5" fill="#ff85b3" />
        <ellipse cx="128" cy="104" rx="9" ry="5.5" fill="#ff85b3" />
        <polygon points="76,98 88,98 82,106" fill="#131b3a" />
        <circle cx="82" cy="116" r="5" fill="#131b3a" />
      </g>

      {/* Mid-left: Jet-Black Smiling Cat with Pink Ears */}
      <g transform="translate(-8, 152)">
        <g className="hero-black-cat">
          <path d="M12 220 L20 58 L44 16 L62 48 L104 48 L122 16 L146 58 L154 220 Z" fill="#1c1118" />
          <polygon points="44,26 56,48 32,50" fill="#ff2e88" />
          <polygon points="122,26 110,48 134,50" fill="#ff2e88" />
          <circle cx="58" cy="86" r="13" fill="#ffffff" />
          <circle cx="108" cy="86" r="13" fill="#ffffff" />
          <path d="M51 86 Q58 78 65 86" fill="none" stroke="#1c1118" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M101 86 Q108 78 115 86" fill="none" stroke="#1c1118" strokeWidth="3.5" strokeLinecap="round" />
          <polygon points="78,96 88,96 83,104" fill="#ff2e88" />
          <path d="M72 107 Q78 114 83 106 Q88 114 94 107" fill="none" stroke="#ff2e88" strokeWidth="3" strokeLinecap="round" />
          {/* Yellow fur ticks */}
          <line x1="68" y1="138" x2="68" y2="152" stroke="#ffe01b" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="78" y1="142" x2="78" y2="154" stroke="#ffe01b" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      </g>

      {/* Mid-right: Cheeky Winking White Cat with Pink Eye Patch */}
      <g transform="translate(306, 158)">
        <path d="M10 220 L18 56 L42 18 L58 46 L102 46 L118 18 L142 56 L150 220 Z" fill="#ffffff" />
        <polygon points="42,28 52,46 30,48" fill="#ff85b3" />
        <polygon points="118,28 108,46 130,48" fill="#ff85b3" />
        {/* Hot-pink eye patch */}
        <circle cx="54" cy="84" r="17" fill="#ff2e88" />
        <g className="hero-pink-pupil">
          <circle cx="54" cy="84" r="6" fill="#131b3a" />
        </g>
        {/* Winking eye */}
        <path d="M94 84 Q104 75 114 84" fill="none" stroke="#131b3a" strokeWidth="4" strokeLinecap="round" />
        <polygon points="75,92 85,92 80,100" fill="#131b3a" />
        <path d="M68 103 Q74 110 80 102 Q86 110 92 103" fill="none" stroke="#131b3a" strokeWidth="3.5" strokeLinecap="round" />
        <polygon points="34,132 126,132 80,174" fill="#00d67d" />
      </g>

      {/* CENTER HERO: Star White Catemy */}
      <g transform="translate(118, 94)">
        {/* Body & head */}
        <path
          d="M22 270 L32 86 C34 62 42 36 52 20 L76 54 C94 48 130 48 148 54 L172 20 C182 36 190 62 192 86 L202 270 Z"
          fill="#ffffff"
        />
        {/* Playful orange & sky patches on sides */}
        <path d="M26 200 L64 218 L24 238 Z" fill="#ff6b00" />
        <path d="M198 190 L162 212 L200 232 Z" fill="#00c8d7" />
        {/* Hot-pink inner ears */}
        <polygon points="54,32 70,56 44,62" fill="#ff2e88" />
        <polygon points="170,32 154,56 180,62" fill="#ff2e88" />
        {/* Forehead stripes */}
        <rect x="98" y="54" width="6" height="16" rx="3" fill="#131b3a" />
        <rect x="110" y="52" width="6" height="20" rx="3" fill="#131b3a" />
        <rect x="122" y="54" width="6" height="16" rx="3" fill="#131b3a" />
        {/* Signature huge turquoise eye-rings */}
        <g className="hero-main-eyes">
          <circle cx="80" cy="106" r="22" fill="#00c8d7" />
          <circle cx="144" cy="106" r="22" fill="#00c8d7" />
          <g className="hero-main-pupils">
            <circle cx="82" cy="106" r="11" fill="#131b3a" />
            <circle cx="142" cy="106" r="11" fill="#131b3a" />
            <circle cx="86" cy="101" r="4" fill="#ffffff" />
            <circle cx="146" cy="101" r="4" fill="#ffffff" />
          </g>
        </g>
        {/* Rosy cheeks */}
        <ellipse cx="52" cy="128" rx="10" ry="6" fill="#ff85b3" />
        <ellipse cx="172" cy="128" rx="10" ry="6" fill="#ff85b3" />
        {/* Orange nose & cheerful smile + periodic happy laugh */}
        <polygon points="104,120 120,120 112,131" fill="#ff6b00" />
        <path
          className="hero-main-smile"
          d="M96 135 Q104 145 112 134 Q120 145 128 135"
          fill="none"
          stroke="#131b3a"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g className="hero-main-laugh" opacity="0">
          <path d="M97 134 Q112 154 127 134 Z" fill="#131b3a" />
          <ellipse cx="112" cy="143" rx="8" ry="4" fill="#ff2e88" />
        </g>
        {/* Crisp whiskers */}
        <g stroke="#131b3a" strokeWidth="3.2" strokeLinecap="round">
          <line x1="16" y1="116" x2="44" y2="120" />
          <line x1="12" y1="128" x2="42" y2="128" />
          <line x1="18" y1="140" x2="44" y2="136" />
          <line x1="208" y1="116" x2="180" y2="120" />
          <line x1="212" y1="128" x2="182" y2="128" />
          <line x1="206" y1="140" x2="180" y2="136" />
        </g>
        {/* Signature Hot-Pink Star Bandana */}
        <polygon points="56,162 168,162 112,210" fill="#ff2e88" />
        <polygon
          points="112,171 116,181 127,181 118,187 121,197 112,191 103,197 106,187 97,181 108,181"
          fill="#ffe01b"
        />
        {/* Tilted Royal-Blue Graduation Cap */}
        <polygon points="112,-6 168,16 112,38 56,16" fill="#2b4eff" />
        <rect x="86" y="24" width="52" height="16" rx="5" fill="#ffe01b" />
        <g className="hero-cap-tassel">
          <line x1="162" y1="18" x2="166" y2="48" stroke="#ffe01b" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="166" cy="51" r="6" fill="#ffe01b" />
        </g>
        {/* Floating vibrant math badges */}
        <g fontWeight="900" fontSize="26">
          <g className="hero-float-badge">
            <circle cx="18" cy="24" r="18" fill="#ffe01b" />
            <text x="11" y="33" fill="#131b3a">1</text>
          </g>
          <g className="hero-float-badge">
            <circle cx="206" cy="28" r="18" fill="#00e8a5" />
            <text x="198" y="37" fill="#131b3a">+</text>
          </g>
          <g className="hero-float-badge">
            <circle cx="212" cy="76" r="16" fill="#ff2e88" />
            <text x="205" y="84" fill="#ffffff">3</text>
          </g>
        </g>
      </g>
    </svg>
  );
}

/**
 * Pop-Art Explorer Cat (for "Phiêu lưu cùng mèo" band)
 * Cheeky white cat with hot-pink eye patch, star bandana, and bright magnifying glass.
 */
export function CatemyExploreSvg({ className, ...props }: MascotProps) {
  return (
    <svg
      viewBox="0 0 160 140"
      className={className}
      role="img"
      aria-label="Mèo Phiêu Lưu"
      {...props}
    >
      <rect width="160" height="140" rx="12" fill="#ffe01b" />
      {/* Background graphic dots */}
      <circle cx="26" cy="26" r="12" fill="#00d67d" />
      <circle cx="136" cy="28" r="16" fill="#6c8cff" />
      <circle cx="142" cy="114" r="10" fill="#ff6b00" />

      {/* White Explorer Cat */}
      <path
        d="M34 140 L40 62 C42 46 46 32 52 22 L66 42 C76 38 94 38 104 42 L118 22 C124 32 128 46 130 62 L136 140 Z"
        fill="#ffffff"
      />
      <polygon points="54,30 64,44 46,48" fill="#ff2e88" />
      <polygon points="116,30 106,44 124,48" fill="#ff2e88" />
      {/* Forehead stripes */}
      <rect x="78" y="42" width="4" height="10" rx="2" fill="#131b3a" />
      <rect x="85" y="41" width="4" height="12" rx="2" fill="#131b3a" />
      {/* Signature pink eye patch + curious eye */}
      <circle cx="66" cy="72" r="15" fill="#ff2e88" />
      <circle cx="66" cy="72" r="5.5" fill="#131b3a" />
      <circle cx="68" cy="70" r="2" fill="#ffffff" />
      <circle cx="102" cy="72" r="11" fill="#00c8d7" />
      <circle cx="101" cy="72" r="5.5" fill="#131b3a" />
      <circle cx="103" cy="70" r="2" fill="#ffffff" />
      {/* Nose & smile */}
      <polygon points="80,82 90,82 85,89" fill="#ff6b00" />
      <path
        d="M74 92 Q80 98 85 91 Q90 98 96 92"
        fill="none"
        stroke="#131b3a"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Whiskers */}
      <g stroke="#131b3a" strokeWidth="2.4" strokeLinecap="round">
        <line x1="26" y1="80" x2="42" y2="82" />
        <line x1="24" y1="88" x2="42" y2="88" />
        <line x1="142" y1="80" x2="126" y2="82" />
        <line x1="144" y1="88" x2="126" y2="88" />
      </g>
      {/* Emerald star bandana */}
      <polygon points="52,108 118,108 85,134" fill="#00b86b" />
      <polygon
        points="85,112 87,118 93,118 88,121 90,127 85,124 80,127 82,121 77,118 83,118"
        fill="#ffe01b"
      />
      {/* Magnifying glass */}
      <circle cx="128" cy="92" r="16" fill="#38bdf8" stroke="#131b3a" strokeWidth="4" />
      <circle cx="124" cy="87" r="4" fill="#ffffff" opacity="0.85" />
      <line x1="116" y1="104" x2="104" y2="120" stroke="#ff6b00" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

export type MiniCatVariant =
  | "catemy"
  | "yellow"
  | "blue"
  | "orange"
  | "black"
  | "pinkpatch";

/**
 * Compact Pop-Art Flat Graphic Cat Badge — used in place of generic icons
 * on lesson cards, topic headers, and student navigation elements.
 */
export function CatemyMiniCatSvg({
  variant = "catemy",
  className,
  ...props
}: MascotProps & { variant?: MiniCatVariant }) {
  const palette: Record<
    MiniCatVariant,
    { bg: string; body: string; ear: string; nose: string; cheek: string; ink: string }
  > = {
    catemy: { bg: "#131b3a", body: "#ffffff", ear: "#ff2e88", nose: "#ff6b00", cheek: "#ff85b3", ink: "#131b3a" },
    yellow: { bg: "#2b4eff", body: "#ffe01b", ear: "#ff6b00", nose: "#ff6b00", cheek: "#ff85b3", ink: "#131b3a" },
    blue: { bg: "#ff6b00", body: "#6c8cff", ear: "#ff85b3", nose: "#131b3a", cheek: "#ff85b3", ink: "#131b3a" },
    orange: { bg: "#00b86b", body: "#ff5500", ear: "#ffe01b", nose: "#131b3a", cheek: "#ff85b3", ink: "#131b3a" },
    black: { bg: "#ffe01b", body: "#1c1118", ear: "#ff2e88", nose: "#ff2e88", cheek: "#ff2e88", ink: "#ff2e88" },
    pinkpatch: { bg: "#00c4d4", body: "#ffffff", ear: "#ff85b3", nose: "#131b3a", cheek: "#ff85b3", ink: "#131b3a" },
  };
  const c = palette[variant];

  return (
    <svg
      viewBox="0 0 80 80"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <rect width="80" height="80" rx="14" fill={c.bg} />
      {/* Cat silhouette */}
      <path
        d="M14 80 L18 34 L26 14 L34 28 C38 26 42 26 46 28 L54 14 L62 34 L66 80 Z"
        fill={c.body}
      />
      <polygon points="26,20 32,29 22,32" fill={c.ear} />
      <polygon points="54,20 48,29 58,32" fill={c.ear} />

      {/* Variant-specific expressive eyes */}
      {variant === "catemy" ? (
        <>
          <circle cx="30" cy="46" r="8.5" fill="#00c8d7" />
          <circle cx="50" cy="46" r="8.5" fill="#00c8d7" />
          <circle cx="30.5" cy="46" r="4.2" fill="#131b3a" />
          <circle cx="49.5" cy="46" r="4.2" fill="#131b3a" />
          <circle cx="32" cy="44" r="1.5" fill="#ffffff" />
          <circle cx="51" cy="44" r="1.5" fill="#ffffff" />
        </>
      ) : variant === "pinkpatch" ? (
        <>
          <circle cx="30" cy="46" r="9.5" fill="#ff2e88" />
          <circle cx="30" cy="46" r="3.6" fill="#131b3a" />
          <path d="M44 46 Q50 40 56 46" fill="none" stroke="#131b3a" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : variant === "blue" ? (
        <>
          <path d="M24 46 Q30 40 36 46" fill="none" stroke="#131b3a" strokeWidth="3" strokeLinecap="round" />
          <path d="M44 46 Q50 40 56 46" fill="none" stroke="#131b3a" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : variant === "black" ? (
        <>
          <circle cx="30" cy="46" r="7.5" fill="#ffffff" />
          <circle cx="50" cy="46" r="7.5" fill="#ffffff" />
          <path d="M26 46 Q30 41 34 46" fill="none" stroke="#1c1118" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M46 46 Q50 41 54 46" fill="none" stroke="#1c1118" strokeWidth="2.6" strokeLinecap="round" />
        </>
      ) : variant === "orange" ? (
        <>
          <circle cx="30" cy="46" r="8" fill="#ffffff" />
          <circle cx="50" cy="46" r="8" fill="#ffffff" />
          <circle cx="28" cy="46" r="4" fill="#131b3a" />
          <circle cx="48" cy="46" r="4" fill="#131b3a" />
        </>
      ) : (
        <>
          <circle cx="30" cy="46" r="4.5" fill="#131b3a" />
          <circle cx="50" cy="46" r="4.5" fill="#131b3a" />
          <circle cx="31.5" cy="44.5" r="1.5" fill="#ffffff" />
          <circle cx="51.5" cy="44.5" r="1.5" fill="#ffffff" />
        </>
      )}

      {/* Cheeks, nose, smile */}
      <ellipse cx="21" cy="54" rx="4" ry="2.5" fill={c.cheek} opacity="0.85" />
      <ellipse cx="59" cy="54" rx="4" ry="2.5" fill={c.cheek} opacity="0.85" />
      <polygon points="37,52 43,52 40,56" fill={c.nose} />
      <path
        d="M34 58 Q37 62 40 57 Q43 62 46 58"
        fill="none"
        stroke={c.ink}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
