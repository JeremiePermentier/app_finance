// Génère les icônes PNG de l'appli (dont les versions « maskable ») à partir d'un seul dessin SVG.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const mark = (scale) => {
  // Le motif tient dans la zone de sécurité (cercle de 80 %) pour les icônes maskable
  const t = (v) => 256 + (v - 256) * scale;
  return `<path d="M${t(136)} ${t(336)}L${t(216)} ${t(248)}L${t(280)} ${t(304)}L${t(376)} ${t(184)}" fill="none" stroke="#fff" stroke-width="${36 * scale}" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${t(376)}" cy="${t(184)}" r="${26 * scale}" fill="#ffd166"/>`;
};
const gradient =
  '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c5cff"/><stop offset="1" stop-color="#4b2bbf"/></linearGradient></defs>';
const rounded = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${gradient}<rect width="512" height="512" rx="112" fill="url(#g)"/>${mark(1)}</svg>`;
const square = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${gradient}<rect width="512" height="512" fill="url(#g)"/>${mark(1)}</svg>`;
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${gradient}<rect width="512" height="512" fill="url(#g)"/>${mark(0.72)}</svg>`;

await mkdir('public/icons', { recursive: true });
const render = (svg, size, file) =>
  sharp(Buffer.from(svg)).resize(size, size).png().toFile(`public/icons/${file}`);
await Promise.all([
  render(rounded, 192, 'icon-192.png'),
  render(rounded, 512, 'icon-512.png'),
  render(maskable, 192, 'maskable-192.png'),
  render(maskable, 512, 'maskable-512.png'),
  // iOS arrondit lui-même : icône carrée pleine
  render(square, 180, 'apple-touch-icon.png'),
  render(rounded, 96, 'shortcut-home.png'),
]);
const plus = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="24" fill="#4b2bbf"/><path d="M48 26v44M26 48h44" stroke="#fff" stroke-width="9" stroke-linecap="round"/></svg>`;
await render(plus, 96, 'shortcut-new.png');
console.log('Icônes générées dans public/icons');
