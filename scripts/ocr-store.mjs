// Kết quả nhận dạng chữ (OCR) của các trang scan — dùng chung cho `npm run ocr` và `npm run text`.
//
// data/ocr/<id>.json  = { id, dpi, pages: { "3": { text, conf } } }   ← kết quả gốc, giữ lại (không phải OCR lại)
// public/data/text/<id>.json: trang scan được điền chữ OCR; index.json ghi `ocrPages` để webapp gắn nhãn
// "chữ nhận dạng, có thể sai".

import { readFile, writeFile, mkdir, stat, rename } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { letters } from '../src/pagetext.js';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const OCR_DIR = join(ROOT, 'data', 'ocr');
export const TEXT_DIR = join(ROOT, 'public', 'data', 'text');
const MIN_OCR_LETTERS = 20; // ít hơn: coi như trang không có chữ (hình vẽ, trang trắng)
const MIN_OCR_CONF = 50; // độ tin cậy thấp hơn: thường là trang hình vẽ / bảng → chữ ra vô nghĩa, bỏ

export async function loadOcr(id) {
  try { return JSON.parse(await readFile(join(OCR_DIR, `${id}.json`), 'utf8')); } catch { return null; }
}

/** Ghi an toàn (ghi file tạm rồi đổi tên) — bị ngắt giữa chừng cũng không hỏng file cũ. */
export async function saveJson(file, data, pretty = false) {
  await mkdir(dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  await writeFile(tmp, JSON.stringify(data, null, pretty ? 1 : 0));
  await rename(tmp, file);
}

/**
 * Điền chữ OCR vào các trang scan (chỉ trang không có lớp chữ).
 * @returns {{ pages: string[], ocrPages: number[], ocrConf: number|null }}
 */
export function applyOcr(pages, scanPages, ocr) {
  const out = [...pages];
  const ocrPages = [];
  let confSum = 0;
  for (const n of scanPages) {
    const r = ocr?.pages?.[n];
    if (!r || letters(r.text) < MIN_OCR_LETTERS || r.conf < MIN_OCR_CONF) continue;
    out[n - 1] = r.text;
    ocrPages.push(n);
    confSum += r.conf;
  }
  return { pages: out, ocrPages, ocrConf: ocrPages.length ? Math.round(confSum / ocrPages.length) : null };
}

/** Ghép kết quả OCR của 1 tài liệu vào public/data/text/ (sau khi `npm run ocr` xong tài liệu đó). */
export async function mergeIntoPublic(id) {
  const indexFile = join(TEXT_DIR, 'index.json');
  const index = JSON.parse(await readFile(indexFile, 'utf8'));
  const entry = index.docs[id];
  const docFile = join(TEXT_DIR, `${id}.json`);
  const doc = JSON.parse(await readFile(docFile, 'utf8'));
  const ocr = await loadOcr(id);
  // Trang scan lúc này có thể đã chứa chữ OCR cũ → xoá đi rồi điền lại từ data/ocr
  const base = doc.pages.map((p, i) => (entry.scanPages.includes(i + 1) ? '' : p));
  const { pages, ocrPages, ocrConf } = applyOcr(base, entry.scanPages, ocr);
  await saveJson(docFile, { id, pages });
  entry.bytes = (await stat(docFile)).size;
  if (ocrPages.length) Object.assign(entry, { ocrPages, ocrConf });
  else { delete entry.ocrPages; delete entry.ocrConf; }
  await saveJson(indexFile, index, true);
  return entry;
}
