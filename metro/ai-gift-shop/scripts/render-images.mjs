/**
 * Draws the shop's squishes and the Shell's app icon, and renders them:
 *
 * - each squish to a 512px WebP, written as data URIs to apps/host/src/catalog/images.ts;
 * - the icon to a 1024px PNG at apps/shell/assets/icon.png.
 *
 * The squishes are original drawings in each provider's brand colors, with no logos. They are
 * inlined rather than `require`d: @module-federation/metro resolves a remote's bundled image
 * against the Shell's dev server, so an asset file would not load. Inline, an image ships and
 * updates with the Host. Run with `pnpm images` from metro/ai-gift-shop.
 */
import {writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ---------------------------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------------------------

const svg = (body, size = 512) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${body}</svg>`;

/** A radial gradient lit from the top left, as on a soft, shiny squish. */
const radial = (id, [light, mid, dark]) =>
  `<radialGradient id="${id}" cx="0.38" cy="0.32" r="0.78">` +
  `<stop offset="0" stop-color="${light}"/><stop offset="0.55" stop-color="${mid}"/>` +
  `<stop offset="1" stop-color="${dark}"/></radialGradient>`;

const shadow = (cx = 256, cy = 448, rx = 150) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="18" fill="#000" opacity="0.12"/>`;

const shine = (cx, cy, rx, ry, rotate = -25) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rotate} ${cx} ${cy})" fill="#fff" opacity="0.5"/>`;

/** Kawaii face: eyes with a highlight, blush, and a small "w" mouth. */
function face(
  cx,
  cy,
  s = 1,
  {ink = '#2B1B2E', blush = '#FF6F91', wink = false} = {},
) {
  const eye = (x, closed) =>
    closed
      ? `<path d="M${x - 13 * s} ${cy + 2 * s} q${13 * s} ${-14 * s} ${26 * s} 0" stroke="${ink}" stroke-width="${6 * s}" stroke-linecap="round" fill="none"/>`
      : `<ellipse cx="${x}" cy="${cy}" rx="${13 * s}" ry="${17 * s}" fill="${ink}"/>` +
        `<circle cx="${x + 4 * s}" cy="${cy - 6 * s}" r="${5 * s}" fill="#fff"/>`;
  return (
    eye(cx - 44 * s, false) +
    eye(cx + 44 * s, wink) +
    `<ellipse cx="${cx - 74 * s}" cy="${cy + 24 * s}" rx="${18 * s}" ry="${10 * s}" fill="${blush}" opacity="0.45"/>` +
    `<ellipse cx="${cx + 74 * s}" cy="${cy + 24 * s}" rx="${18 * s}" ry="${10 * s}" fill="${blush}" opacity="0.45"/>` +
    `<path d="M${cx - 13 * s} ${cy + 18 * s} q${6.5 * s} ${9 * s} ${13 * s} 0 q${6.5 * s} ${9 * s} ${13 * s} 0" stroke="${ink}" stroke-width="${5 * s}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
  );
}

const dots = (points, fill, opacity = 0.8) =>
  points
    .map(
      ([x, y, r]) =>
        `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" opacity="${opacity}"/>`,
    )
    .join('');

// ---------------------------------------------------------------------------------------------
// The squishes
// ---------------------------------------------------------------------------------------------

const squishes = {
  // OpenAI: a steamed bao bun in ChatGPT green.
  openai: svg(
    `<defs>${radial('bun', ['#F6FFFA', '#CDEFDF', '#78C9A6'])}</defs>` +
      shadow() +
      [
        'M200 120 q-16 -22 0 -44',
        'M256 108 q-16 -22 0 -44',
        'M312 120 q-16 -22 0 -44',
      ]
        .map(
          d =>
            `<path d="${d}" stroke="#10A37F" stroke-width="7" stroke-linecap="round" fill="none" opacity="0.35"/>`,
        )
        .join('') +
      `<path d="M92 380 C 76 252, 158 146, 256 146 C 354 146, 436 252, 420 380 C 414 426, 98 426, 92 380 Z" fill="url(#bun)"/>` +
      [
        'M256 156 C 232 174, 206 182, 178 180',
        'M256 156 C 244 182, 232 200, 214 212',
        'M256 156 C 268 182, 280 200, 298 212',
        'M256 156 C 280 174, 306 182, 334 180',
      ]
        .map(
          d =>
            `<path d="${d}" stroke="#7CC9A8" stroke-width="7" stroke-linecap="round" fill="none"/>`,
        )
        .join('') +
      `<circle cx="256" cy="154" r="16" fill="#E8FAF1"/>` +
      shine(170, 236, 34, 18) +
      face(256, 304, 1, {ink: '#0E3B2E'}),
  ),

  // Anthropic: a terracotta mochi with a sprout.
  anthropic: svg(
    `<defs>${radial('mochi', ['#F9CDB6', '#E58E68', '#BF5D37'])}</defs>` +
      shadow() +
      `<path d="M256 156 C 372 156, 424 232, 424 314 C 424 402, 352 432, 256 432 C 160 432, 88 402, 88 314 C 88 232, 140 156, 256 156 Z" fill="url(#mochi)"/>` +
      `<path d="M256 160 C 254 136, 258 120, 264 106" stroke="#5E7F45" stroke-width="7" stroke-linecap="round" fill="none"/>` +
      `<ellipse cx="238" cy="104" rx="26" ry="12" transform="rotate(-28 238 104)" fill="#8DB86B"/>` +
      `<ellipse cx="290" cy="98" rx="26" ry="12" transform="rotate(24 290 98)" fill="#A4CC80"/>` +
      shine(170, 230, 36, 18) +
      face(256, 304, 1, {ink: '#3A1A10', blush: '#FF5E5E'}),
  ),

  // Google: Gemini twins, two puffs in blue and violet-rose.
  google: svg(
    `<defs>${radial('blue', ['#B7D4FB', '#5C9FEA', '#2C66C4'])}${radial('rose', ['#E2D3F7', '#A184D4', '#C9667A'])}</defs>` +
      shadow(256, 448, 175) +
      `<circle cx="338" cy="292" r="104" fill="url(#rose)"/>` +
      `<circle cx="190" cy="318" r="116" fill="url(#blue)"/>` +
      shine(140, 262, 28, 14) +
      shine(306, 230, 22, 11) +
      face(190, 322, 0.78, {ink: '#14284F'}) +
      face(346, 292, 0.68, {ink: '#3B1E4A', wink: true}) +
      dots(
        [
          [92, 168, 9],
          [130, 128, 5],
          [420, 150, 8],
          [452, 196, 5],
          [262, 120, 6],
        ],
        '#9DB8F2',
      ),
  ),

  // Meta: a Llama, with wool tufts.
  meta: svg(
    `<defs>${radial('llama', ['#A9CBFF', '#4C93F5', '#0A5BC6'])}</defs>` +
      shadow(250, 448, 160) +
      [150, 202, 290, 340]
        .map(
          x =>
            `<rect x="${x}" y="370" width="38" height="66" rx="18" fill="#0B58C0"/>`,
        )
        .join('') +
      `<circle cx="112" cy="318" r="22" fill="#DCE9FF"/>` +
      `<ellipse cx="250" cy="336" rx="142" ry="82" fill="url(#llama)"/>` +
      `<rect x="300" y="176" width="84" height="186" rx="42" fill="#2D7FEA"/>` +
      `<ellipse cx="306" cy="104" rx="15" ry="32" transform="rotate(-16 306 104)" fill="#1F6FDB"/>` +
      `<ellipse cx="386" cy="104" rx="15" ry="32" transform="rotate(16 386 104)" fill="#1F6FDB"/>` +
      `<ellipse cx="346" cy="168" rx="74" ry="60" fill="url(#llama)"/>` +
      dots(
        [
          [158, 280, 28],
          [204, 266, 31],
          [252, 262, 31],
          [298, 268, 26],
          [346, 112, 20],
          [326, 118, 15],
          [366, 118, 15],
        ],
        '#E3EEFF',
        1,
      ) +
      shine(304, 150, 18, 9) +
      face(346, 176, 0.66, {ink: '#0B2150'}),
  ),

  // xAI: a Grok black hole with a bright accretion ring.
  xai: svg(
    `<defs>${radial('hole', ['#55555F', '#1D1D23', '#040405'])}` +
      `<radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0.6" stop-color="#C9CEDD" stop-opacity="0.35"/><stop offset="1" stop-color="#C9CEDD" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="ring" x1="0" x2="1"><stop offset="0" stop-color="#8A90A6"/><stop offset="0.5" stop-color="#FFFFFF"/><stop offset="1" stop-color="#8A90A6"/></linearGradient>` +
      `<clipPath id="front"><rect x="0" y="300" width="512" height="212"/></clipPath></defs>` +
      shadow(256, 450, 140) +
      dots(
        [
          [70, 110, 4],
          [120, 70, 3],
          [430, 90, 5],
          [470, 170, 3],
          [400, 440, 3],
          [60, 380, 4],
        ],
        '#A9AFC2',
        0.9,
      ) +
      `<circle cx="256" cy="292" r="178" fill="url(#glow)"/>` +
      `<g transform="rotate(-12 256 300)"><ellipse cx="256" cy="300" rx="214" ry="50" stroke="url(#ring)" stroke-width="16" fill="none" opacity="0.85"/></g>` +
      `<circle cx="256" cy="292" r="134" fill="url(#hole)"/>` +
      `<g transform="rotate(-12 256 300)"><ellipse cx="256" cy="300" rx="214" ry="50" stroke="url(#ring)" stroke-width="16" fill="none" clip-path="url(#front)"/></g>` +
      shine(196, 222, 30, 15) +
      face(256, 270, 0.9, {ink: '#F4F5FA', blush: '#B79CFF'}),
  ),

  // Mistral: Le Chat, in Mistral's sunset gradient.
  mistral: svg(
    `<defs><linearGradient id="cat" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="#FFD800"/><stop offset="0.35" stop-color="#FFAF00"/>` +
      `<stop offset="0.7" stop-color="#FF8205"/><stop offset="1" stop-color="#FA520F"/></linearGradient></defs>` +
      shadow() +
      `<path d="M400 380 C 470 370, 480 300, 446 268" stroke="#FA6A0F" stroke-width="30" stroke-linecap="round" fill="none"/>` +
      `<path d="M150 214 L 140 118 Q 142 102 156 110 L 228 170 Z" fill="#FFC300"/>` +
      `<path d="M362 214 L 372 118 Q 370 102 356 110 L 284 170 Z" fill="#FFC300"/>` +
      `<path d="M160 196 L 154 138 L 204 176 Z" fill="#FF9DB0"/>` +
      `<path d="M352 196 L 358 138 L 308 176 Z" fill="#FF9DB0"/>` +
      `<path d="M256 162 C 386 162, 424 250, 420 330 C 416 410, 360 434, 256 434 C 152 434, 96 410, 92 330 C 88 250, 126 162, 256 162 Z" fill="url(#cat)"/>` +
      shine(176, 230, 34, 16) +
      [-1, 1]
        .map(side =>
          [0, 16]
            .map(
              dy =>
                `<path d="M${256 + side * 98} ${330 + dy} l${side * 54} ${dy / 2 - 6}" stroke="#7A3300" stroke-width="4" stroke-linecap="round" opacity="0.6"/>`,
            )
            .join(''),
        )
        .join('') +
      face(256, 304, 1, {ink: '#4A1E00', blush: '#FF4F6E'}),
  ),

  // DeepSeek: a deep-sea whale with a spout and glowing freckles.
  deepseek: svg(
    `<defs>${radial('whale', ['#B3C0FF', '#5C78FE', '#2F42C9'])}</defs>` +
      shadow(260, 448, 165) +
      `<path d="M226 150 C 214 120, 196 106, 176 110 M226 150 C 226 116, 234 96, 250 88 M226 150 C 238 120, 258 110, 280 116" stroke="#8FD3FF" stroke-width="9" stroke-linecap="round" fill="none"/>` +
      dots(
        [
          [172, 104, 9],
          [252, 82, 9],
          [286, 112, 9],
        ],
        '#8FD3FF',
        1,
      ) +
      `<path d="M392 300 C 424 278, 436 232, 470 214 C 482 248, 472 274, 452 290 C 484 296, 494 330, 474 350 C 448 344, 426 334, 396 338 Z" fill="#3A50D9"/>` +
      `<path d="M84 316 C 84 218, 186 170, 276 180 C 368 190, 420 246, 420 318 C 420 394, 340 426, 248 426 C 148 426, 84 392, 84 316 Z" fill="url(#whale)"/>` +
      `<path d="M120 360 C 170 410, 330 418, 396 360 C 370 404, 300 420, 248 420 C 190 420, 140 400, 120 360 Z" fill="#DCE3FF" opacity="0.9"/>` +
      shine(160, 236, 34, 16) +
      dots(
        [
          [320, 232, 6],
          [352, 258, 5],
          [300, 264, 4],
          [370, 296, 4],
        ],
        '#C8F2FF',
        0.9,
      ) +
      face(206, 300, 0.95, {ink: '#0E1A5C'}),
  ),
};

// ---------------------------------------------------------------------------------------------
// The Shell's app icon: a squishy gift box.
// ---------------------------------------------------------------------------------------------

const icon = svg(
  `<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF9BB4"/><stop offset="1" stop-color="#E8436E"/></linearGradient>` +
    `${radial('box', ['#FFFFFF', '#FFF1EA', '#F6D6CB'])}</defs>` +
    `<rect width="1024" height="1024" fill="url(#bg)"/>` +
    `<ellipse cx="512" cy="846" rx="270" ry="30" fill="#000" opacity="0.12"/>` +
    `<rect x="282" y="456" width="460" height="380" rx="76" fill="url(#box)"/>` +
    `<rect x="250" y="380" width="524" height="136" rx="60" fill="#FFFFFF"/>` +
    `<rect x="480" y="380" width="64" height="456" fill="#FFC93C"/>` +
    `<ellipse cx="440" cy="330" rx="92" ry="56" transform="rotate(-24 440 330)" fill="#FFC93C"/>` +
    `<ellipse cx="584" cy="330" rx="92" ry="56" transform="rotate(24 584 330)" fill="#FFC93C"/>` +
    `<circle cx="512" cy="372" r="40" fill="#FFB000"/>` +
    face(512, 640, 1.7, {ink: '#3A1626'}),
  1024,
);

// ---------------------------------------------------------------------------------------------

const images = await Promise.all(
  Object.entries(squishes).map(async ([id, drawing]) => {
    const webp = await sharp(Buffer.from(drawing))
      .resize(512, 512)
      .webp({quality: 88, alphaQuality: 90})
      .toBuffer();
    return `  ${id}: 'data:image/webp;base64,${webp.toString('base64')}',`;
  }),
);

await writeFile(
  path.join(root, 'apps/host/src/catalog/images.ts'),
  '// Generated by scripts/render-images.mjs. Run `pnpm images` to change it.\n' +
    `export const squishImages = {\n${images.join('\n')}\n};\n`,
);

await sharp(Buffer.from(icon))
  .png()
  .toFile(path.join(root, 'apps/shell/assets/icon.png'));
