// Chép tài nguyên phụ của PDF.js (bảng mã chữ, phông chuẩn, bộ giải mã ảnh scan)
// vào public/pdfjs/ để trình đọc dùng. Tự chạy sau `npm install` và trước `npm run dev/build`.
import { cpSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules', 'pdfjs-dist');
const dst = join(root, 'public', 'pdfjs');
for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
  if (existsSync(join(src, dir))) cpSync(join(src, dir), join(dst, dir), { recursive: true });
}
console.log('Đã chép tài nguyên PDF.js vào public/pdfjs/');
