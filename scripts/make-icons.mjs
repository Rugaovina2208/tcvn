// Vẽ biểu tượng ứng dụng (V02-P7) → public/icons/. Chỉ chạy lại khi muốn đổi biểu tượng: node scripts/make-icons.mjs
import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
mkdirSync(out, { recursive: true });

/** @param {boolean} full nền kín cả ô vuông (iPhone và Android tự bo góc) */
function draw(size, full) {
  const c = createCanvas(size, size);
  const g = c.getContext('2d');
  const u = size / 512;
  g.fillStyle = '#087a3d';
  g.beginPath();
  if (full) g.rect(0, 0, size, size); else g.roundRect(0, 0, size, size, 104 * u);
  g.fill();
  // Trang giấy + dấu trang
  g.fillStyle = '#ffffff';
  g.beginPath(); g.roundRect(146 * u, 112 * u, 220 * u, 288 * u, 20 * u); g.fill();
  g.fillStyle = '#f2b01e';
  g.beginPath(); g.moveTo(296 * u, 112 * u); g.lineTo(340 * u, 112 * u); g.lineTo(340 * u, 204 * u); g.lineTo(318 * u, 184 * u); g.lineTo(296 * u, 204 * u); g.closePath(); g.fill();
  g.fillStyle = '#087a3d';
  g.font = `800 ${92 * u}px Montserrat, "Segoe UI", Arial, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillText('TC', 256 * u, 306 * u);
  g.fillStyle = '#b9d9c6';
  g.fillRect(182 * u, 334 * u, 148 * u, 12 * u);
  g.fillRect(182 * u, 360 * u, 100 * u, 12 * u);
  return c.toBuffer('image/png');
}
writeFileSync(join(out, 'icon-192.png'), draw(192, false));
writeFileSync(join(out, 'icon-512.png'), draw(512, false));
writeFileSync(join(out, 'maskable-512.png'), draw(512, true));
writeFileSync(join(out, 'apple-touch-icon.png'), draw(180, true));
console.log('Đã vẽ biểu tượng vào public/icons/');
