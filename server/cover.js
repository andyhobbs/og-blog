// Загальна обкладинка поста для веб-версії: абстрактний SVG без тексту (градієнт, м'які плями, візерунок).
// Використовується, коли автор не завантажив власну обкладинку. Детермінована: той самий пост — та сама картинка.
import crypto from 'node:crypto';

const W = 1600;
const H = 900;

export function coverSvg(seed) {
  const b = crypto.createHash('sha256').update(String(seed)).digest();
  let i = 0;
  const rnd = () => b[i++ % b.length] / 255; // псевдовипадкові числа з хешу
  const hue = Math.round(rnd() * 360);
  const hue2 = (hue + 30 + Math.round(rnd() * 60)) % 360;
  const hue3 = (hue + 180 + Math.round(rnd() * 40)) % 360;
  const angle = Math.round(rnd() * 360);
  const pattern = Math.floor(rnd() * 3); // 0 — крапки, 1 — діагоналі, 2 — сітка

  const blobs = Array.from({ length: 5 }, (_, k) => {
    const h = [hue, hue2, hue3][k % 3];
    const r = 180 + rnd() * 320;
    return `<circle cx="${(rnd() * W).toFixed(0)}" cy="${(rnd() * H).toFixed(0)}" r="${r.toFixed(0)}" fill="hsl(${h},85%,${60 + rnd() * 15}%)" opacity="${(0.35 + rnd() * 0.35).toFixed(2)}"/>`;
  }).join('');

  const shapes = Array.from({ length: 4 }, () => {
    const s = 60 + rnd() * 140;
    const x = rnd() * (W - s);
    const y = rnd() * (H - s);
    const rot = Math.round(rnd() * 90);
    return rnd() > 0.5
      ? `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${s.toFixed(0)}" height="${s.toFixed(0)}" rx="${(s / 5).toFixed(0)}" transform="rotate(${rot} ${(x + s / 2).toFixed(0)} ${(y + s / 2).toFixed(0)})" fill="none" stroke="white" stroke-opacity="0.35" stroke-width="3"/>`
      : `<circle cx="${(x + s / 2).toFixed(0)}" cy="${(y + s / 2).toFixed(0)}" r="${(s / 2).toFixed(0)}" fill="white" fill-opacity="0.12"/>`;
  }).join('');

  const patterns = [
    '<pattern id="p" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="2" fill="white" fill-opacity="0.18"/></pattern>',
    '<pattern id="p" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2" height="24" fill="white" fill-opacity="0.12"/></pattern>',
    '<pattern id="p" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M48 0H0V48" fill="none" stroke="white" stroke-opacity="0.12" stroke-width="1.5"/></pattern>',
  ];

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="g" gradientTransform="rotate(${angle} .5 .5)">
      <stop offset="0" stop-color="hsl(${hue},70%,45%)"/>
      <stop offset="1" stop-color="hsl(${hue2},75%,35%)"/>
    </linearGradient>
    <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="90"/></filter>
    ${patterns[pattern]}
  </defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/>
  <g filter="url(#blur)">${blobs}</g>
  <rect width="${W}" height="${H}" fill="url(#p)"/>
  ${shapes}
</svg>`;
}
