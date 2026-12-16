import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

export type CatCinemaMood = "happy" | "pointing" | "shake" | "celebrate";

export type CatStagePose =
  | "peek-left"
  | "peek-right"
  | "hang-ceiling"
  | "box-peek"
  | "pounce-left"
  | "hero-big";

export type PawOrigin = "bottom" | "top" | "left" | "right";

export type FlatCatVariant =
  | "calico"
  | "tuxedo"
  | "siamese"
  | "tabby"
  | "ginger"
  | "black";

type CatRigSpec = {
  bodyOrigin: string;
  headOrigin: string;
  eyesOrigin: string;
  tailOrigin: string;
  pawOrigin: string;
  mouthOrigin: string;
  baseHeadRot: number;
  tailSwing: number;
  pawAngle: number;
};

const CAT_RIG: Record<FlatCatVariant, CatRigSpec> = {
  calico: {
    bodyOrigin: "110 174",
    headOrigin: "146 98",
    eyesOrigin: "147 82",
    tailOrigin: "58 118",
    pawOrigin: "144 134",
    mouthOrigin: "147 95.5",
    baseHeadRot: 0,
    tailSwing: 7,
    pawAngle: -10,
  },
  tuxedo: {
    bodyOrigin: "110 172",
    headOrigin: "118 92",
    eyesOrigin: "118 72",
    tailOrigin: "74 166",
    pawOrigin: "128 148",
    mouthOrigin: "118 89",
    baseHeadRot: 0,
    tailSwing: -8,
    pawAngle: -10,
  },
  siamese: {
    bodyOrigin: "110 174",
    headOrigin: "98 84",
    eyesOrigin: "98 65",
    tailOrigin: "134 170",
    pawOrigin: "92 122",
    mouthOrigin: "98 79.5",
    baseHeadRot: 0,
    tailSwing: 6,
    pawAngle: 10,
  },
  tabby: {
    bodyOrigin: "110 172",
    headOrigin: "112 96",
    eyesOrigin: "112 76",
    tailOrigin: "74 156",
    pawOrigin: "126 122",
    mouthOrigin: "112 92",
    baseHeadRot: 6,
    tailSwing: -7,
    pawAngle: -12,
  },
  ginger: {
    bodyOrigin: "110 160",
    headOrigin: "88 120",
    eyesOrigin: "88 113",
    tailOrigin: "156 144",
    pawOrigin: "88 156",
    mouthOrigin: "88 128.5",
    baseHeadRot: 0,
    tailSwing: 6,
    pawAngle: 0,
  },
  black: {
    bodyOrigin: "118 170",
    headOrigin: "112 96",
    eyesOrigin: "111 79",
    tailOrigin: "108 168",
    pawOrigin: "132 146",
    mouthOrigin: "111 95",
    baseHeadRot: 0,
    tailSwing: -6,
    pawAngle: -8,
  },
};

const PAW_COLORS: Record<
  FlatCatVariant,
  { fur: string; tip: string; pad: string }
> = {
  calico: { fur: "#ffffff", tip: "#ff9f1c", pad: "#f9a8d4" },
  tuxedo: { fur: "#181b20", tip: "#ffffff", pad: "#f9a8d4" },
  siamese: { fur: "#f4e6cf", tip: "#2c1d18", pad: "#d6b49c" },
  tabby: { fur: "#8c969e", tip: "#ffffff", pad: "#f9a8d4" },
  ginger: { fur: "#f59e0b", tip: "#ffffff", pad: "#fbcfe8" },
  black: { fur: "#181b20", tip: "#374151", pad: "#f472b6" },
};

function isJsdomEnvironment(): boolean {
  return (
    typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent)
  );
}

/**
 * 6 crisp lineless flat-vector cats with natural feline proportions,
 * animated at 60fps via GSAP (`@gsap/react`) using exact `svgOrigin` joints
 * so eyes blink cleanly in place and limbs/tail stay 100% anchored.
 */
export function CatemyCinemaActor({
  cat,
  pose,
  mood,
  isSpeaking = false,
}: {
  cat: FlatCatVariant;
  pose: CatStagePose;
  mood: CatCinemaMood;
  isSpeaking?: boolean;
}) {
  const scopeRef = useRef<HTMLDivElement | null>(null);
  const rig = CAT_RIG[cat];

  // 1. Continuous gentle tail swish & in-place natural eye blink
  useGSAP(
    () => {
      if (isJsdomEnvironment()) return;
      const tail = scopeRef.current?.querySelector(".cat-tail");
      if (tail) {
        gsap.to(tail, {
          rotation: rig.tailSwing,
          svgOrigin: rig.tailOrigin,
          duration: 1.65,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
      }

      const eyes = scopeRef.current?.querySelector(".cat-eyes");
      if (eyes) {
        const blinkTl = gsap.timeline({ repeat: -1, repeatDelay: 3.1 });
        blinkTl
          .to(eyes, {
            scaleY: 0.1,
            svgOrigin: rig.eyesOrigin,
            duration: 0.075,
            ease: "power2.in",
          })
          .to(eyes, {
            scaleY: 1,
            svgOrigin: rig.eyesOrigin,
            duration: 0.095,
            ease: "power2.out",
          });
      }
    },
    { scope: scopeRef, dependencies: [cat] },
  );

  // 2. Mood choreography (happy / pointing / shake / celebrate)
  useGSAP(
    () => {
      if (isJsdomEnvironment()) return;
      const body = scopeRef.current?.querySelector(".cat-body-group");
      const head = scopeRef.current?.querySelector(".cat-head");
      const paw = scopeRef.current?.querySelector(".cat-paw-front");
      if (!body || !head) return;

      gsap.set(body, {
        x: 0,
        y: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        svgOrigin: rig.bodyOrigin,
      });
      gsap.set(head, {
        rotation: rig.baseHeadRot,
        y: 0,
        svgOrigin: rig.headOrigin,
      });
      if (paw) {
        gsap.set(paw, {
          rotation: 0,
          x: 0,
          y: 0,
          svgOrigin: rig.pawOrigin,
        });
      }

      if (mood === "happy") {
        gsap.to(body, {
          scaleY: 1.018,
          scaleX: 0.992,
          svgOrigin: rig.bodyOrigin,
          duration: 1.55,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
        gsap.to(head, {
          rotation: rig.baseHeadRot + 2.5,
          svgOrigin: rig.headOrigin,
          duration: 2.2,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
      } else if (mood === "pointing") {
        if (paw && rig.pawAngle !== 0) {
          gsap.to(paw, {
            rotation: rig.pawAngle,
            svgOrigin: rig.pawOrigin,
            duration: 0.48,
            repeat: -1,
            yoyo: true,
            ease: "sine.inOut",
          });
        }
        gsap.to(head, {
          rotation: rig.baseHeadRot + 4,
          svgOrigin: rig.headOrigin,
          duration: 0.5,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
      } else if (mood === "shake") {
        const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.4 });
        tl.to(head, {
          rotation: rig.baseHeadRot - 10,
          svgOrigin: rig.headOrigin,
          duration: 0.14,
          ease: "power2.out",
        })
          .to(head, {
            rotation: rig.baseHeadRot + 10,
            svgOrigin: rig.headOrigin,
            duration: 0.18,
            ease: "power2.inOut",
          })
          .to(head, {
            rotation: rig.baseHeadRot - 6,
            svgOrigin: rig.headOrigin,
            duration: 0.16,
            ease: "power2.inOut",
          })
          .to(head, {
            rotation: rig.baseHeadRot + 6,
            svgOrigin: rig.headOrigin,
            duration: 0.16,
            ease: "power2.inOut",
          })
          .to(head, {
            rotation: rig.baseHeadRot,
            svgOrigin: rig.headOrigin,
            duration: 0.15,
            ease: "power2.out",
          });
      } else if (mood === "celebrate") {
        const tl = gsap.timeline({ repeat: -1 });
        tl.to(body, {
          scaleY: 0.92,
          scaleX: 1.05,
          y: 2,
          svgOrigin: rig.bodyOrigin,
          duration: 0.12,
          ease: "power2.in",
        })
          .to(body, {
            scaleY: 1.05,
            scaleX: 0.96,
            y: -14,
            svgOrigin: rig.bodyOrigin,
            duration: 0.24,
            ease: "power2.out",
          })
          .to(body, {
            scaleY: 0.96,
            scaleX: 1.03,
            y: 1,
            svgOrigin: rig.bodyOrigin,
            duration: 0.18,
            ease: "power2.in",
          })
          .to(body, {
            scaleY: 1,
            scaleX: 1,
            y: 0,
            svgOrigin: rig.bodyOrigin,
            duration: 0.16,
            ease: "back.out(1.7)",
          });

        if (paw && rig.pawAngle !== 0) {
          gsap.to(paw, {
            rotation: rig.pawAngle * 1.2,
            svgOrigin: rig.pawOrigin,
            duration: 0.26,
            repeat: -1,
            yoyo: true,
            ease: "sine.inOut",
          });
        }
      }
    },
    { scope: scopeRef, dependencies: [cat, mood] },
  );

  // 3. Synchronized in-place mouth movement while audio plays
  useGSAP(
    () => {
      if (isJsdomEnvironment()) return;
      const idleMouth = scopeRef.current?.querySelector(".cat-mouth-idle");
      const talkMouth = scopeRef.current?.querySelector(".cat-mouth-talk");
      if (!idleMouth || !talkMouth) return;

      if (isSpeaking) {
        gsap.set(idleMouth, { opacity: 0 });
        gsap.set(talkMouth, { opacity: 1, svgOrigin: rig.mouthOrigin });
        gsap.to(talkMouth, {
          scaleY: 0.35,
          svgOrigin: rig.mouthOrigin,
          duration: 0.15,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
      } else {
        gsap.set(idleMouth, { opacity: 1 });
        gsap.set(talkMouth, {
          opacity: 0,
          scaleY: 1,
          svgOrigin: rig.mouthOrigin,
        });
      }
    },
    { scope: scopeRef, dependencies: [cat, isSpeaking] },
  );

  const posClass =
    pose === "hang-ceiling"
      ? "ilp-actor--ceiling"
      : pose === "peek-left"
        ? "ilp-actor--left"
        : pose === "peek-right"
          ? "ilp-actor--right"
          : pose === "box-peek"
            ? "ilp-actor--box"
            : pose === "pounce-left"
              ? "ilp-actor--pounce"
              : "ilp-actor--hero";

  const flipHoriz = pose === "peek-right";

  return (
    <div
      ref={scopeRef}
      className={`ilp-actor is-gsap ${posClass}`}
      aria-hidden="true"
    >
      <div
        className="ilp-flatcat-wrap"
        style={flipHoriz ? { transform: "scaleX(-1)" } : undefined}
      >
        <svg className="ilp-flatcat-svg" viewBox="0 0 220 200" fill="none">
          {cat === "calico" ? (
            <g className="cat-body-group">
              <g className="cat-tail">
                <path
                  d="M58 118 C34 114 26 96 34 80 C40 68 54 70 50 82 C48 88 42 86 42 82"
                  stroke="#ffffff"
                  strokeWidth="11"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M36 96 C32 88 33 80 39 75"
                  stroke="#ff9f1c"
                  strokeWidth="11"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M46 72 C51 73 53 79 49 83"
                  stroke="#1e2228"
                  strokeWidth="10"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
              <path d="M68 134 L62 172 L74 172 L82 142 Z" fill="#e8eef5" />
              <path d="M126 134 L126 172 L138 172 L138 138 Z" fill="#e8eef5" />
              <path
                d="M56 120 C56 96 76 86 112 88 C142 90 156 106 154 130 C152 146 136 148 106 148 C74 148 56 142 56 120 Z"
                fill="#ffffff"
              />
              <path
                d="M74 92 C92 86 114 90 116 108 C118 122 100 130 82 126 C68 122 64 102 74 92 Z"
                fill="#ff9f1c"
              />
              <path
                d="M88 98 C104 94 120 104 116 120 C112 132 92 134 84 122 C78 112 80 100 88 98 Z"
                fill="#1e2228"
              />
              <path d="M76 134 L74 174 L86 174 L90 138 Z" fill="#ffffff" />
              <g className="cat-paw-front">
                <path d="M138 132 L144 174 L156 174 L150 132 Z" fill="#ffffff" />
              </g>
              <g className="cat-head">
                <polygon points="122,74 120,44 142,62" fill="#1e2228" />
                <polygon points="124,69 124,51 137,62" fill="#f9a8d4" />
                <polygon points="154,62 174,44 172,74" fill="#ff9f1c" />
                <polygon points="158,62 170,51 169,69" fill="#f9a8d4" />
                <ellipse cx="147" cy="84" rx="28" ry="23" fill="#ffffff" />
                <path
                  d="M119 82 C120 65 134 60 144 61 L142 86 C132 90 120 88 119 82 Z"
                  fill="#1e2228"
                />
                <path
                  d="M150 61 C164 62 175 70 175 84 C166 88 156 86 152 78 Z"
                  fill="#ff9f1c"
                />
                <g className="cat-eyes">
                  <circle cx="135" cy="82" r="5.5" fill="#fde047" />
                  <circle cx="135" cy="82" r="3" fill="#111827" />
                  <circle cx="136.5" cy="80.5" r="1.1" fill="#ffffff" />
                  <circle cx="159" cy="82" r="5.5" fill="#fde047" />
                  <circle cx="159" cy="82" r="3" fill="#111827" />
                  <circle cx="160.5" cy="80.5" r="1.1" fill="#ffffff" />
                </g>
                <polygon points="144,88 150,88 147,91.5" fill="#f472b6" />
                <path
                  className="cat-mouth-idle"
                  d="M142 94 Q144.5 97 147 93.5 Q149.5 97 152 94"
                  stroke="#1e2228"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <ellipse
                  className="cat-mouth-talk"
                  cx="147"
                  cy="95.5"
                  rx="3.8"
                  ry="3.2"
                  fill="#f43f5e"
                  opacity="0"
                />
                <path
                  d="M123 89 L111 87 M123 93 L112 95 M171 89 L183 87 M171 93 L182 95"
                  stroke="#cbd5e1"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </g>
            </g>
          ) : null}

          {cat === "tuxedo" ? (
            <g className="cat-body-group">
              <g className="cat-tail">
                <path
                  d="M74 166 C52 164 46 146 56 130"
                  stroke="#181b20"
                  strokeWidth="11"
                  strokeLinecap="round"
                  fill="none"
                />
                <circle cx="56" cy="130" r="5.5" fill="#ffffff" />
              </g>
              <path
                d="M68 168 C62 134 74 102 98 92 L134 96 C144 120 144 152 134 172 L76 172 C71 172 69 170 68 168 Z"
                fill="#181b20"
              />
              <path
                d="M104 94 L134 96 C138 118 134 134 122 142 C110 132 104 114 104 94 Z"
                fill="#ffffff"
              />
              <g className="cat-paw-front">
                <rect
                  x="122"
                  y="146"
                  width="12"
                  height="26"
                  rx="6"
                  fill="#181b20"
                />
                <ellipse cx="131" cy="171" rx="9" ry="5" fill="#ffffff" />
              </g>
              <ellipse cx="110" cy="171" rx="9" ry="5" fill="#ffffff" />
              <g className="cat-head">
                <polygon points="94,64 95,32 114,52" fill="#181b20" />
                <polygon points="97,59 98,40 110,53" fill="#ffffff" />
                <polygon points="124,52 143,32 142,64" fill="#181b20" />
                <polygon points="128,53 140,40 139,59" fill="#ffffff" />
                <ellipse cx="118" cy="74" rx="28" ry="24" fill="#181b20" />
                <path
                  d="M96 86 C102 78 111 72 118 64 C125 72 134 78 140 86 C135 96 127 99 118 99 C109 99 101 96 96 86 Z"
                  fill="#ffffff"
                />
                <g className="cat-eyes">
                  <circle cx="105" cy="72" r="6" fill="#fde047" />
                  <circle cx="105" cy="72" r="3.4" fill="#111827" />
                  <circle cx="106.5" cy="70.5" r="1.2" fill="#ffffff" />
                  <circle cx="131" cy="72" r="6" fill="#fde047" />
                  <circle cx="131" cy="72" r="3.4" fill="#111827" />
                  <circle cx="132.5" cy="70.5" r="1.2" fill="#ffffff" />
                </g>
                <polygon points="115,80 121,80 118,84" fill="#181b20" />
                <path
                  className="cat-mouth-idle"
                  d="M113 87 Q115.5 90 118 86 Q120.5 90 123 87"
                  stroke="#181b20"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <ellipse
                  className="cat-mouth-talk"
                  cx="118"
                  cy="89"
                  rx="3.8"
                  ry="3.2"
                  fill="#f43f5e"
                  opacity="0"
                />
              </g>
            </g>
          ) : null}

          {cat === "siamese" ? (
            <g className="cat-body-group">
              <g className="cat-tail">
                <path
                  d="M134 170 C158 172 178 168 186 154"
                  stroke="#2c1d18"
                  strokeWidth="8.5"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
              <path
                d="M96 86 C116 86 138 112 142 150 C144 166 136 174 118 174 L92 174 C90 144 86 112 96 86 Z"
                fill="#f4e6cf"
              />
              <path d="M98 134 L98 174 L109 174 L109 134 Z" fill="#2c1d18" />
              <path d="M92 170 L108 170 L108 174 L90 174 Z" fill="#2c1d18" />
              <g className="cat-paw-front">
                <path
                  d="M92 122 L72 134 L70 156"
                  stroke="#2c1d18"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              </g>
              <g className="cat-head">
                <polygon points="74,56 70,26 94,44" fill="#2c1d18" />
                <polygon points="75,51 74,34 89,45" fill="#d6b49c" />
                <polygon points="104,44 126,26 122,56" fill="#2c1d18" />
                <polygon points="108,45 122,34 120,51" fill="#d6b49c" />
                <ellipse cx="98" cy="66" rx="25" ry="22" fill="#f4e6cf" />
                <ellipse cx="98" cy="67" rx="22" ry="19" fill="#2c1d18" />
                <g className="cat-eyes">
                  <circle cx="88" cy="65" r="5.5" fill="#38bdf8" />
                  <circle cx="88" cy="65" r="2.8" fill="#0f172a" />
                  <circle cx="89.4" cy="63.6" r="1.1" fill="#ffffff" />
                  <circle cx="108" cy="65" r="5.5" fill="#38bdf8" />
                  <circle cx="108" cy="65" r="2.8" fill="#0f172a" />
                  <circle cx="109.4" cy="63.6" r="1.1" fill="#ffffff" />
                </g>
                <polygon points="95.5,72 100.5,72 98,75" fill="#e2b99b" />
                <path
                  className="cat-mouth-idle"
                  d="M94 78 Q96 80.5 98 77.5 Q100 80.5 102 78"
                  stroke="#f4e6cf"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <ellipse
                  className="cat-mouth-talk"
                  cx="98"
                  cy="79.5"
                  rx="3.4"
                  ry="2.8"
                  fill="#f43f5e"
                  opacity="0"
                />
              </g>
            </g>
          ) : null}

          {cat === "tabby" ? (
            <g className="cat-body-group">
              <g className="cat-tail">
                <path
                  d="M74 156 C48 152 44 126 56 112 C62 104 72 108 68 116"
                  stroke="#8c969e"
                  strokeWidth="11"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M52 136 L60 132 M50 124 L59 124 M58 112 L65 117"
                  stroke="#5b646e"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </g>
              <path
                d="M76 168 C72 132 84 104 110 100 C134 102 146 130 142 168 C134 174 84 174 76 168 Z"
                fill="#8c969e"
              />
              <ellipse cx="114" cy="144" rx="16" ry="24" fill="#ffffff" />
              <path
                d="M78 134 L94 134 M76 146 L94 146 M78 158 L92 158"
                stroke="#5b646e"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <g className="cat-paw-front">
                <path
                  d="M126 122 L152 114"
                  stroke="#8c969e"
                  strokeWidth="13"
                  strokeLinecap="round"
                />
                <circle cx="154" cy="113" r="7" fill="#ffffff" />
              </g>
              <ellipse cx="100" cy="171" rx="9" ry="5" fill="#ffffff" />
              <ellipse cx="126" cy="171" rx="9" ry="5" fill="#ffffff" />
              <g className="cat-head">
                <polygon points="86,68 88,36 108,56" fill="#8c969e" />
                <polygon points="90,63 91,44 104,57" fill="#f9a8d4" />
                <polygon points="118,56 138,36 138,68" fill="#8c969e" />
                <polygon points="122,57 135,44 134,63" fill="#f9a8d4" />
                <ellipse cx="112" cy="78" rx="29" ry="23" fill="#8c969e" />
                <path
                  d="M106 56 L108 66 M112 55 L112 66 M118 56 L116 66"
                  stroke="#5b646e"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <ellipse cx="112" cy="88" rx="18" ry="11" fill="#ffffff" />
                <g className="cat-eyes">
                  <circle cx="99" cy="76" r="6" fill="#ffffff" />
                  <circle cx="99" cy="76" r="3.6" fill="#1e293b" />
                  <circle cx="100.5" cy="74.5" r="1.2" fill="#ffffff" />
                  <circle cx="125" cy="76" r="6" fill="#ffffff" />
                  <circle cx="125" cy="76" r="3.6" fill="#1e293b" />
                  <circle cx="126.5" cy="74.5" r="1.2" fill="#ffffff" />
                </g>
                <polygon points="109,83 115,83 112,86.5" fill="#f472b6" />
                <path
                  className="cat-mouth-idle"
                  d="M107 89 Q109.5 92 112 88.5 Q114.5 92 117 89"
                  stroke="#334155"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <ellipse
                  className="cat-mouth-talk"
                  cx="112"
                  cy="92"
                  rx="4"
                  ry="3.5"
                  fill="#f43f5e"
                  opacity="0"
                />
              </g>
            </g>
          ) : null}

          {cat === "ginger" ? (
            <g className="cat-body-group">
              <g className="cat-tail">
                <path
                  d="M156 144 C180 144 186 164 168 172 C154 178 136 172 132 166"
                  stroke="#f59e0b"
                  strokeWidth="11"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M174 152 L166 158 M160 170 L156 176"
                  stroke="#d97706"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <circle cx="132" cy="166" r="5.5" fill="#ffffff" />
              </g>
              <path
                d="M52 146 C52 108 82 96 122 98 C154 100 172 118 168 148 C164 162 56 162 52 146 Z"
                fill="#f59e0b"
              />
              <path
                d="M114 99 L118 118 M132 101 L134 120 M148 106 L146 124"
                stroke="#d97706"
                strokeWidth="5.5"
                strokeLinecap="round"
              />
              <g className="cat-paw-front">
                <ellipse cx="74" cy="156" rx="14" ry="7" fill="#ffffff" />
                <ellipse cx="102" cy="156" rx="14" ry="7" fill="#ffffff" />
              </g>
              <g className="cat-head">
                <polygon points="62,102 64,72 82,90" fill="#f59e0b" />
                <polygon points="66,97 67,80 78,91" fill="#fbcfe8" />
                <polygon points="94,90 112,72 114,102" fill="#f59e0b" />
                <polygon points="98,91 109,80 110,97" fill="#fbcfe8" />
                <ellipse cx="88" cy="114" rx="30" ry="24" fill="#f59e0b" />
                <path
                  d="M62 122 C66 112 78 108 84 96 L92 96 C98 108 110 112 114 122 C110 134 99 138 88 138 C77 138 66 134 62 122 Z"
                  fill="#ffffff"
                />
                <path
                  d="M84 91 L85 98 M92 91 L91 98"
                  stroke="#d97706"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <g className="cat-eyes">
                  <circle cx="75" cy="113" r="6" fill="#fef08a" />
                  <circle cx="75" cy="113" r="3.4" fill="#1e293b" />
                  <circle cx="76.5" cy="111.5" r="1.2" fill="#ffffff" />
                  <circle cx="101" cy="113" r="6" fill="#fef08a" />
                  <circle cx="101" cy="113" r="3.4" fill="#1e293b" />
                  <circle cx="102.5" cy="111.5" r="1.2" fill="#ffffff" />
                </g>
                <polygon points="85,120 91,120 88,123.5" fill="#fb7185" />
                <path
                  className="cat-mouth-idle"
                  d="M83 126 Q85.5 129 88 125.5 Q90.5 129 93 126"
                  stroke="#78350f"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
                <ellipse
                  className="cat-mouth-talk"
                  cx="88"
                  cy="128.5"
                  rx="3.8"
                  ry="3.2"
                  fill="#f43f5e"
                  opacity="0"
                />
              </g>
            </g>
          ) : null}

          {cat === "black" ? (
            <g className="cat-body-group">
              <g className="cat-tail">
                <path
                  d="M108 168 C78 176 66 158 84 148 C96 142 110 148 110 156"
                  stroke="#181b20"
                  strokeWidth="9.5"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
              <path
                d="M98 166 C94 134 108 104 126 98 C144 106 146 142 138 170 L102 170 Z"
                fill="#181b20"
              />
              <g className="cat-paw-front">
                <rect
                  x="128"
                  y="142"
                  width="10"
                  height="28"
                  rx="5"
                  fill="#181b20"
                />
              </g>
              <g className="cat-head">
                <polygon points="88,72 86,42 106,60" fill="#181b20" />
                <polygon points="90,67 90,50 102,61" fill="#374151" />
                <polygon points="116,60 136,42 134,72" fill="#181b20" />
                <polygon points="120,61 132,50 131,67" fill="#374151" />
                <ellipse cx="111" cy="80" rx="27" ry="22" fill="#181b20" />
                <g className="cat-eyes">
                  <circle cx="99" cy="79" r="6.8" fill="#fde047" />
                  <circle cx="99" cy="79" r="3.6" fill="#0f172a" />
                  <circle cx="100.6" cy="77.2" r="1.3" fill="#ffffff" />
                  <circle cx="123" cy="79" r="6.8" fill="#fde047" />
                  <circle cx="123" cy="79" r="3.6" fill="#0f172a" />
                  <circle cx="124.6" cy="77.2" r="1.3" fill="#ffffff" />
                </g>
                <polygon points="108.5,87 113.5,87 111,90" fill="#f472b6" />
                <path
                  className="cat-mouth-idle"
                  d="M107 93 Q109 95.5 111 92.5 Q113 95.5 115 93"
                  stroke="#94a3b8"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <ellipse
                  className="cat-mouth-talk"
                  cx="111"
                  cy="95"
                  rx="3.4"
                  ry="2.8"
                  fill="#f43f5e"
                  opacity="0"
                />
              </g>
            </g>
          ) : null}
        </svg>
      </div>
    </div>
  );
}

/**
 * Crisp lineless flat-vector cat paw matching the active scene's cat.
 */
export function CatemyReachingArm({
  x,
  y,
  origin,
  tapKey,
  cat = "calico",
}: {
  x: number;
  y: number;
  origin: PawOrigin;
  tapKey: number;
  cat?: FlatCatVariant;
}) {
  const colors = PAW_COLORS[cat];

  const rotation =
    origin === "top"
      ? 180
      : origin === "left"
        ? 90
        : origin === "right"
          ? -90
          : 0;

  return (
    <div
      className={`ilp-paw-cursor is-from-${origin}`}
      style={{ transform: `translate(${x}px, ${y}px)` }}
      aria-hidden="true"
    >
      <div
        key={tapKey}
        className="ilp-paw-tap"
        style={{ transform: `rotate(${rotation}deg)` }}
      >
        <svg viewBox="0 0 72 150" width="56" height="118" fill="none">
          <path
            d="M23 38 L20 144 C20 147 52 147 52 144 L49 38 Z"
            fill={colors.fur}
          />
          <ellipse cx="36" cy="33" rx="21" ry="19" fill={colors.tip} />
          <ellipse cx="36" cy="39" rx="7.5" ry="5.5" fill={colors.pad} />
          <circle cx="24.5" cy="27" r="3.8" fill={colors.pad} />
          <circle cx="36" cy="22.5" r="4" fill={colors.pad} />
          <circle cx="47.5" cy="27" r="3.8" fill={colors.pad} />
        </svg>
        <span className="ilp-paw-ripple" />
      </div>
    </div>
  );
}
