// ============================================================
// File:        figurePng.js
// Path:        client/src/profiles/figurePng.js
// Project:     Seasonal Entertainment
// Description: "Download as image" of the player figure editor (FigureEditor.jsx; decided
//              2026-12-07): the full view as a transparent PNG 512 px tall (3:4, so 384 wide),
//              drawn in the browser from the kit's figureSvg; nothing is sent anywhere.
// ============================================================

import { figureSvg } from '@seasonal/kit';

const HEIGHT = 512;
const WIDTH = (HEIGHT * 3) / 4;

// The kit's SVG sizes itself to its box (100%); an image drawn into a canvas needs a size of its
// own (Firefox draws none without one), so the two numbers here replace those percentages.
const sizedSvg = (spec) =>
  figureSvg(spec, { view: 'full' }).replace(
    'width="100%" height="100%"',
    `width="${WIDTH}" height="${HEIGHT}"`
  );

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The figure could not be drawn.'));
    image.src = src;
  });
}

// Draws spec and saves it as player-figure.png.
export async function downloadFigurePng(spec) {
  const image = await loadImage(`data:image/svg+xml,${encodeURIComponent(sizedSvg(spec))}`);
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  canvas.getContext('2d').drawImage(image, 0, 0, WIDTH, HEIGHT);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('The figure could not be drawn.');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'player-figure.png';
  link.click();
  // Not at once: some browsers start the download only after the click's task.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
