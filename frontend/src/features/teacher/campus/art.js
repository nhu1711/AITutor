// Illustrations from Kha's Teacher V4 design (art.js), kept verbatim as SVG strings.
// Small animated illustrations drawn in layers. Each layer has its own rigid pivot.
const sketch = (body, box = "0 0 80 80", cls = "") =>
  '<svg viewBox="' +
  box +
  '" class="drawing ' +
  cls +
  '" aria-hidden="true" fill="none" stroke-linejoin="round" stroke-linecap="round">' +
  body +
  "</svg>";
const stars =
  '<path d="M12 9v10m-5-5h10m51 44v8m-4-4h8" stroke="#ffaf28" stroke-width="3" class="glint"/><circle cx="63" cy="14" r="3" fill="#ffb557"/>';
function kitten(coat, ear) {
  return (
    '<path d="M9 32Q5 23 9 9Q10 5 24 15Q32 13 40 15Q53 4 55 10Q59 24 55 32C57 57 5 57 9 32Z" fill="' +
    coat +
    '" stroke="#573955" stroke-width="2.4"/><path d="M12 22l1-9 8 6m22 0 8-6 1 9" fill="' +
    ear +
    '"/><ellipse cx="32" cy="39" rx="13" ry="9" fill="#fff5e7"/><path class="blink" d="M20 29v3m24-3v3" stroke="#443049" stroke-width="4.2"/><path d="M27 36q2 4 5 0 3 4 5 0" stroke="#50324b" stroke-width="2"/><path d="M29 33h6l-3 3Z" fill="#ff7987"/><path d="M15 36h4m25 0h4" stroke="#ff9a91" stroke-width="4"/>'
  );
}
const pencil =
  '<path d="M52 49l9-32a5.5 5.5 0 0 1 11 3l-9 32-9 10Z" fill="#ffce54" stroke="#a45c3a" stroke-width="2.3"/><path d="M53 48l10 3-9 11Z" fill="#ffedc5" stroke="#a45c3a" stroke-width="2"/><path d="M61 19l10 3 1.4-5q1-6-4-7.3T62 14Z" fill="#ff8796" stroke="#ad544f" stroke-width="2"/><path d="M60 22l10 3" stroke="#fff7da" stroke-width="4"/><path d="M57 44l5-17" stroke="#fff1ae" stroke-width="2"/>';
const stickers = {
  kids:
    '<g transform="translate(21 5) scale(.94)"><g class="peek">' +
    kitten("#aaa2ef", "#ffb4b5") +
    '</g></g><g transform="translate(-3 23) scale(.99)">' +
    kitten("#ffbf61", "#ff9485") +
    '<path d="M29 16v5m6-5v5" stroke="#de7d31" stroke-width="3"/></g>',
  tasks:
    '<g transform="rotate(-9 40 40)"><path d="M9 23v41l31 5 31-5V23L40 30Z" stroke="#3667b3" fill="#709fec" stroke-width="3"/><path d="M13 16q14-2 27 7 13-9 27-7v42q-13-2-27 6-14-8-27-6Z" fill="#fff" stroke="#456abd" stroke-width="2.7"/><path d="M18 29l15 3m-15 6 15 3m-15 6 9 2m13-24v37" stroke-width="3" stroke="#a6c9f5"/><g class="pageFlip"><path d="M40 24Q48 14 63 10v42q-15 2-23 11Z" fill="#def4ff" stroke="#5484ca" stroke-width="2"/><path d="M46 30l12-6m-12 14 12-6m-12 14 6-3" stroke="#85b7e0" stroke-width="3"/></g><path d="M22 17v21l5-4 5 6V19" fill="#ff879c" stroke="#d55d74" stroke-width="1.7"/></g>',
  grade:
    '<g transform="rotate(-7 35 43)"><rect x="11" y="14" rx="8" width="49" height="57" fill="#ffbd4e" stroke="#ae6334" stroke-width="2.6"/><rect x="16" y="18" rx="4" width="39" height="47" fill="#fffbef"/><path d="M26 21v-8h6a4 4 0 1 1 8 0h6v8Z" fill="#9e89ea" stroke="#594e93" stroke-width="2"/><path d="M23 32l3 3 5-7m-8 17 3 3 5-7" stroke="#2ca887" stroke-width="3"/><path d="M36 33h12m-12 13h7M23 56h11" stroke="#cdb498" stroke-width="3"/></g><g class="scribe">' +
    pencil +
    "</g>",
  support:
    '<g class="sway"><path d="M40 54C-11 20 30 3 40 21 51 3 92 20 40 54Z" fill="#ff889a" stroke="#be4567" stroke-width="2.6"/><path d="M23 26q1-6 7-6" stroke="white" stroke-width="3"/><path d="M31 32q3-4 5 0m8 0q3-4 5 0m-13 4q4 6 8 0" stroke="#713451" stroke-width="2.4"/></g><path d="M10 64l15-15q4-4 10 0l10 3c6 2 3 8-1 8l-8-2 12 2 17-12c6-4 10 3 5 7L51 70q-4 3-12 1l-11-2-5 6" fill="#ffd8b1" stroke="#ad6656" stroke-width="2.5"/><path d="M9 60l7-8 15 17-7 8Z" fill="#8d7be3" stroke="#5d51b1" stroke-width="2"/>',
  plus: '<g transform="rotate(-10 40 40)"><rect x="14" y="14" width="51" height="55" rx="11" fill="#9275ef" stroke="#534494" stroke-width="3"/><path d="M17 58q19 8 45 0" stroke="#7353cc" stroke-width="5"/><path class="sway" d="M26 39h27M40 25v28" stroke="#fff" stroke-width="9"/></g>',
  compare:
    '<path d="M39 22v41m-13 4h27" stroke="#663e65" stroke-width="7"/><g class="sway"><path d="M10 27l58-8" stroke="#da8738" stroke-width="6"/><path d="M5 49l11-21 12 21m21-6 12-22 12 22" stroke="#986142" stroke-width="2.5"/><path d="M2 47h28c0 19-28 19-28 0M47 40h28c0 19-28 19-28 0" fill="#ffbf50" stroke="#b17125" stroke-width="2"/></g><circle cx="39" cy="23" r="6" fill="#ffe4a1" stroke="#aa6828" stroke-width="2"/>',
  box: '<g class="peek"><path d="M11 26l28-14 29 14v33L39 73 11 59Z" fill="#62dbb8" stroke="#298672" stroke-width="3"/><path d="M11 26l28-14 29 14-29 14Z" fill="#baf4cd"/><path d="M39 40l29-14v33L39 73Z" fill="#2fb39d"/><path d="M11 26l28 14 29-14M39 40v31" stroke="#288b7e" stroke-width="2.5"/><path d="M20 42l8 4v9l-8-4Z" fill="#fff"/></g>',
  clock:
    '<path d="M19 16l-6-6M59 16l6-6M18 65l-6 6m48-6 6 6" stroke="#514179" stroke-width="6"/><circle cx="39" cy="40" r="30" fill="#ffbd76" stroke="#a36352" stroke-width="3"/><circle cx="39" cy="40" r="24" fill="#fff9eb"/><path d="M39 40l-10-5" stroke="#4c446d" stroke-width="5"/><path class="tick" d="M39 40V22" stroke="#e67a52" stroke-width="4"/>',
  leaf: '<path d="M40 63Q34 38 52 22" stroke="#308f78" stroke-width="5"/><g class="sway"><path d="M39 48Q9 52 10 23q30 0 29 25M43 37Q37 9 70 10 69 40 43 37Z" fill="#68d3a1" stroke="#398f72" stroke-width="2.5"/></g><path d="M18 54h44l-7 19H25Z" fill="#ffb37d" stroke="#b55e49" stroke-width="3"/>',
  school:
    '<path d="M39 23V5l18 6-18 7" fill="#ff899f" stroke="#bb5f77" stroke-width="2.5" class="sway"/><rect x="7" y="38" width="66" height="30" rx="4" fill="#ffce72" stroke="#a87258" stroke-width="2.5"/><path d="M22 68V36l18-15 18 15v32Z" fill="#fff4c9" stroke="#997167" stroke-width="2.5"/><path d="M17 39l23-19 23 19" stroke="#db6860" stroke-width="7"/><path d="M33 68V53h14v15" fill="#a18bec"/><circle cx="40" cy="38" r="6" fill="#7fc6e7"/><path d="M14 46v12m52-12v12" stroke="#fffbe5" stroke-width="6"/>',
};
function sticker(name) {
  return sketch(
    stars + (stickers[name] || stickers.tasks),
    "0 0 80 80",
    "sticker",
  );
}
const trail =
  '<span class="pawTrail" aria-hidden="true">' +
  [1, 2, 3]
    .map(() =>
      sketch(
        '<path d="M6 14Q12 4 18 14T12 21Q0 24 6 14Z" fill="currentColor"/><g fill="currentColor"><ellipse cx="4" cy="10" rx="2" ry="3"/><ellipse cx="9" cy="5" rx="2" ry="3"/><ellipse cx="15" cy="5" rx="2" ry="3"/><ellipse cx="20" cy="10" rx="2" ry="3"/></g>',
        "0 0 24 24",
      ),
    )
    .join("") +
  "</span>";

export { sticker, trail };
