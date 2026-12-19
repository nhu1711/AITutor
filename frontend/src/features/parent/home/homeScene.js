// Parent hero scene: the Teacher V4 campus scene with the school swapped for a family house.
// Decorative only (aria-hidden); the cats can be tapped to hop.
import cat1 from "../../teacher/campus/assets/01-meo-chuong.svg";
import cat2 from "../../teacher/campus/assets/02-meo-tam-the.svg";
import cat3 from "../../teacher/campus/assets/03-meo-vang.svg";
import cat5 from "../../teacher/campus/assets/05-meo-no.svg";
const CATS = { "01-meo-chuong": cat1, "02-meo-tam-the": cat2, "03-meo-vang": cat3, "05-meo-no": cat5 };
export function homeScene() {
  const place = (id, x, y, s = 1) =>
    `<use href="#${id}" transform="translate(${x} ${y}) scale(${s})"/>`;
  const trees = (points) =>
    points
      .map(
        ([x, y, s], i) =>
          `<g transform="translate(${x} ${y}) scale(${s})"><g class="breeze" style="animation-delay:-${i * 1.27}s">${place(i % 3 === 1 ? "goldTree" : "limeTree", 0, 0)}</g></g>`,
      )
      .join("");
  const flowers = Array.from({ length: 25 }, (_, i) => {
    const x = 12 + i * 32 + Math.sin(i * 3.8) * 12,
      y = 215 - ((i * 71) % 23) + Math.sin(x / 75) * 7;
    return place(i % 4 ? "daisy" : "pink", x, y, 0.37 + ((i * 31) % 11) / 16);
  }).join("");
  const windows = [-60, -41, 30, 49]
    .map((x) => place("windowPane", x, -36))
    .join("");
  return `<div class="campus" aria-hidden="true">
  <svg viewBox="0 0 800 230" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="ridge" x2="0" y2="1"><stop stop-color="#60c6c5"/><stop offset="1" stop-color="#c2f3cb"/></linearGradient>
      <linearGradient id="field" x2=".1" y2="1"><stop stop-color="#ddf77e"/><stop offset=".43" stop-color="#a5e357"/><stop offset="1" stop-color="#5cc962"/></linearGradient>
      <radialGradient id="leaf" cx=".28" cy=".2" r=".82"><stop stop-color="#e6f984"/><stop offset=".48" stop-color="#94e64a"/><stop offset="1" stop-color="#2db678"/></radialGradient>
      <radialGradient id="autumn" cx=".28" cy=".2" r=".82"><stop stop-color="#fff682"/><stop offset=".48" stop-color="#ffcd43"/><stop offset="1" stop-color="#fb883c"/></radialGradient>
      <linearGradient id="roof" x2="0" y2="1"><stop stop-color="#ffa55b"/><stop offset="1" stop-color="#f05a44"/></linearGradient>
      <linearGradient id="fluff" x2="0" y2="1"><stop stop-color="white"/><stop offset=".7" stop-color="#fffef7"/><stop offset="1" stop-color="#caedff"/></linearGradient>
      <g id="cloudPuff"><path d="M-56 0c-20 0-14-20 0-19q2-18 22-15c9-38 55-35 60 2q22-9 28 11c27 0 25 21 9 21Z" fill="url(#fluff)"/></g>
      <g id="trunk"><path d="M0 2V-42m0 24q-13-3-14-13m14 6q12-3 12-10" fill="none" stroke="#ae6642" stroke-linecap="round" stroke-width="5"/></g>
      <g id="limeTree"><path d="M-25-25C-39-38-21-85 0-87C20-90 40-36 21-21Q-4-6-25-25" fill="url(#leaf)"/>${place("trunk", 0, 0)}</g>
      <g id="goldTree"><ellipse cy="-55" rx="27" ry="42" fill="url(#autumn)"/>${place("trunk", 0, 0)}</g>
      <g id="flower"><path d="M0 12v-12" stroke="#409f57" stroke-width="2"/><path d="M0 10Q-11 10-9 5Q-4 2 0 10M1 11Q4 4 10 5Q11 11 1 11" fill="#3db55a"/>
      <path d="M-3-4a3.5 3.5 0 1 1 6 0a3.5 3.5 0 1 1 2 6a3.5 3.5 0 1 1-5 3a3.5 3.5 0 1 1-5-3a3.5 3.5 0 1 1 2-6"/><circle r="3.5" fill="#ffbe1b"/></g>
      <use id="daisy" href="#flower" fill="white"/><use id="pink" href="#flower" fill="#ff9ab2"/>
      <g id="windowPane"><rect width="12" height="19" rx="4" fill="#72cafa" stroke="#e99656" stroke-width="2"/><path d="M6 1V18M0 8H12" stroke="white" stroke-width="1.6"/></g>
    </defs>
    <g class="skyDepth">
      <g class="cloudSlide">${place("cloudPuff", 202, 83, 0.72)}${place("cloudPuff", 435, 50, 0.47)}${place("cloudPuff", 688, 83, 0.85)}</g>
      <g class="cloudSlide slow">${place("cloudPuff", 75, 148, 0.58)}${place("cloudPuff", 337, 126, 0.82)}${place("cloudPuff", 805, 50, 0.55)}</g>
      <path d="M-22 192Q34 157 101 164Q149 108 203 133Q256 42 319 136Q353 80 392 122Q426 65 487 126Q538 99 580 124Q638 39 711 107Q780 49 843 111V240H-22" fill="#82d8e6"/>
      <path d="M-12 193Q95 115 197 155Q221 130 255 152Q324 78 393 150Q505 106 567 145Q676 140 718 130Q790 54 836 109V240H-12" fill="url(#ridge)"/>
      <g stroke="#4492ba" stroke-width="2.3" fill="none" stroke-linecap="round" class="flock"><path d="M351 66q7-2 11 6q1-9 10-10m6-12q5-1 8 4q0-5 6-7"/></g>
    </g>
    <g class="midDepth">
      <path d="M-22 226Q151 124 310 152T581 160Q697 121 824 144V250H-22" fill="#78d887"/>
      ${trees([
        [125, 173, 0.49],
        [157, 171, 0.76],
        [180, 176, 0.37],
        [330, 165, 0.58],
        [355, 167, 0.79],
        [398, 164, 0.54],
        [686, 156, 0.7],
        [732, 143, 0.61],
        [710, 151, 0.41],
      ])}
      <g transform="translate(254 168) scale(.95)">
        <rect x="-58" y="-52" width="116" height="53" rx="6" fill="#fff4d6" stroke="#e9a560" stroke-width="3"/>
        <path d="M-72-48L0-100L72-48Z" fill="url(#roof)" stroke="#dc604d" stroke-linejoin="round" stroke-width="4"/>
        <rect x="26" y="-96" width="14" height="26" rx="3" fill="#c9785a"/>
        <circle cx="33" cy="-108" r="6" fill="#fff" opacity=".8" class="smoke"/><circle cx="41" cy="-120" r="8" fill="#fff" opacity=".6" class="smoke"/>
        <circle cy="-66" r="10" fill="#72cafa" stroke="#e99656" stroke-width="2.5"/><path d="M0-75V-57M-9-66H9" stroke="#fff" stroke-width="1.8"/>
        <rect x="-46" y="-38" width="26" height="22" rx="5" fill="#ffd98a" stroke="#e99656" stroke-width="2.5"/><path d="M-33-38V-16M-46-27H-20" stroke="#fff6d8" stroke-width="2"/>
        <rect x="20" y="-38" width="26" height="22" rx="5" fill="#ffd98a" stroke="#e99656" stroke-width="2.5"/><path d="M33-38V-16M20-27H46" stroke="#fff6d8" stroke-width="2"/>
        <path d="M-11 1V-24a11 11 0 1 1 22 0V1Z" fill="#ac6448"/><circle cx="6" cy="-12" r="2" fill="#ffd56b"/>
        <path d="M-70 1H70" stroke="#ffe2a0" stroke-width="5" stroke-linecap="round"/>
        <path d="M60-2v-16m8 16v-16m8 16v-16M56-12h26" stroke="#fff8d7" stroke-width="3.5" stroke-linecap="round"/>
      </g>
      ${trees([
        [168, 172, 0.97],
        [321, 173, 0.78],
        [341, 177, 0.54],
        [125, 187, 0.82],
        [373, 180, 0.85],
        [638, 172, 0.76],
      ])}
    </g>
    <g class="fieldDepth">
      <path d="M-28 228Q102 157 261 165Q460 182 560 154Q686 120 840 145V268H-28" fill="url(#field)"/>
      <path d="M246 165C230 170 198 175 218 183S334 196 192 246H305C404 171 154 189 266 165" fill="#ffdf88"/>
      <path d="M300 231Q545 160 823 176V250H300" fill="#98dc48"/>
      <g stroke="#fff8d7" stroke-linecap="round"><path d="M625 160L809 129M625 169L809 138" stroke-width="5"/>
      ${Array.from({ length: 9 }, (_, i) => `<path d="M${628 + i * 22} ${152 - i * 3.7}v25" stroke-width="8"/>`).join("")}</g>
      ${trees([
        [66, 211, 1.13],
        [705, 174, 1.15],
        [749, 188, 1.7],
        [798, 188, 1.29],
        [675, 177, 0.84],
      ])}
      <path d="M630 234C622 208 647 197 668 209C658 177 691 173 708 189C711 158 747 155 758 173C781 116 839 167 839 178V261H620" fill="url(#leaf)"/>
      <path d="M-24 204Q-19 148 37 174Q63 125 87 183C118 154 162 202 153 220L192 246H-24" fill="url(#leaf)"/>
      ${flowers}
    </g>
  </svg>
    <svg viewBox="0 0 64 86" class="balloon">
      <path d="M22 55L27 76H38L43 55Z" fill="none" stroke="#995947" stroke-width="2"/>
      <rect x="24" y="72" rx="3" width="17" height="12" fill="#a55c3a"/>
      <rect x="22" y="71" rx="2" width="21" height="5" fill="#ffb13c"/>
      <path d="M22 62C-42 -18 108 -18 42 62Z" fill="#ff635d"/>
      <path d="M26 62C-14 -19 79 -19 38 62" fill="#fff4ce"/>
      <path d="M30 62C16 -18 48 -18 34 62" fill="#ffae32"/>
      <path d="M23 61H42" stroke-linecap="round" stroke="#ea7151" stroke-width="5"/>
    </svg></div>
  <div class="sunbeam" aria-hidden="true"></div>
  <span class="companions" aria-hidden="true">
    ${["02-meo-tam-the", "03-meo-vang", "01-meo-chuong", "05-meo-no"].map((name, k) => `<span class="kit kit-${k}"><img src="${CATS[name]}" draggable="false" alt=""></span>`).join("")}
  </span>`;
}

