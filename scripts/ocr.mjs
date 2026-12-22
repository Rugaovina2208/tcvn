// Nhận dạng chữ (OCR) các trang scan bằng Tesseract tiếng Việt (V02-P5, V-25).
//
// Cách chạy:   npm run ocr                              (mọi trang scan còn thiếu chữ)
//              npm run ocr -- --only tcvn-2097-2015      (1 tài liệu)
//              npm run ocr -- --limit 10                 (chạy thử 10 trang)
//              npm run ocr -- --workers 4 --dpi 300      (số luồng, độ phân giải)
//              npm run ocr -- --redo                     (nhận dạng lại cả trang đã làm)
//
// Cần chạy `npm run text` trước (để biết trang nào là trang scan).
// Bị ngắt giữa chừng (Ctrl+C, tắt máy) → chạy lại lệnh, script làm tiếp từ trang chưa xong.
// Kết quả: data/ocr/<id>.json (gốc) + điền vào public/data/text/ (webapp tìm được).
// Màn hình CHỈ in số liệu (số trang, độ tin cậy), không in chữ nhận dạng được.

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import os from 'node:os';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { createCanvas } from '@napi-rs/canvas';
import { createWorker, createScheduler, OEM } from 'tesseract.js';
import { tidy, letters } from '../src/pagetext.js';
import { ROOT, OCR_DIR, TEXT_DIR, loadOcr, saveJson, mergeIntoPublic } from './ocr-store.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const SRC_DIR = arg('--src') ?? 'D:\\TCVN';
const ONLY = arg('--only');
const LIMIT = Number(arg('--limit')) || Infinity;
const DPI = Number(arg('--dpi')) || 300;
const WORKERS = Number(arg('--workers')) || Math.max(1, Math.min(6, os.cpus().length - 2));
const REDO = process.argv.includes('--redo');
const ASSETS = join(ROOT, 'node_modules', 'pdfjs-dist');

const fmtTime = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} giờ ${Math.round((s % 3600) / 60)} phút` : s >= 60 ? `${Math.round(s / 60)} phút` : `${Math.round(s)} giây`);

// ---------- Việc cần làm ----------
const cat = JSON.parse(await readFile(join(ROOT, 'public', 'data', 'documents.json'), 'utf8'));
let index;
try { index = JSON.parse(await readFile(join(TEXT_DIR, 'index.json'), 'utf8')); } catch {
  console.error('Chưa có public/data/text/index.json — chạy "npm run text" trước.');
  process.exit(1);
}
const jobs = [];
for (const d of cat.taiLieu) {
  if (ONLY && d.id !== ONLY) continue;
  const scan = index.docs[d.id]?.scanPages ?? [];
  if (!scan.length) continue;
  const ocr = (await loadOcr(d.id)) ?? { id: d.id, dpi: DPI, pages: {} };
  const todo = REDO ? scan : scan.filter((n) => !ocr.pages[n]);
  jobs.push({ d, ocr, todo, scan });
}
let totalTodo = jobs.reduce((n, j) => n + j.todo.length, 0);
const already = jobs.reduce((n, j) => n + j.scan.length - j.todo.length, 0);
if (totalTodo > LIMIT) totalTodo = LIMIT;
console.log(`OCR tiếng Việt · ${jobs.length} tài liệu có trang scan · đã xong trước đó: ${already} trang · lần này: ${totalTodo} trang`);
console.log(`Độ phân giải ${DPI} dpi · ${WORKERS} luồng song song · thư mục PDF: ${SRC_DIR}\n`);
if (!totalTodo) {
  // Không còn trang nào: chỉ ghép lại (phòng khi data/ocr có sẵn mà public/data/text chưa có)
  for (const j of jobs) await mergeIntoPublic(j.d.id);
  console.log('Không còn trang nào cần nhận dạng. Đã ghép kết quả có sẵn vào dữ liệu tìm kiếm.');
  process.exit(0);
}

// ---------- Tesseract ----------
console.log('Đang khởi động Tesseract (lần đầu tự tải gói tiếng Việt)…');
const scheduler = createScheduler();
const cachePath = join(ROOT, 'node_modules', '.cache', 'tesseract');
await Promise.all(Array.from({ length: WORKERS }, async () => {
  const w = await createWorker('vie', OEM.LSTM_ONLY, { cachePath });
  scheduler.addWorker(w);
}));

let stopping = false;
process.on('SIGINT', () => {
  if (stopping) process.exit(130);
  stopping = true;
  console.log('\nĐang dừng… (các trang đã xong đều đã lưu; chạy lại lệnh để làm tiếp)');
});

// ---------- Vẽ trang PDF thành ảnh ----------
async function renderPng(pdf, n) {
  const page = await pdf.getPage(n);
  const vp = page.getViewport({ scale: DPI / 72 });
  // Trang quá to (bản vẽ khổ lớn) → giảm độ phân giải cho vừa ~40 triệu điểm ảnh
  const k = Math.min(1, Math.sqrt(40e6 / (vp.width * vp.height)));
  const v = k < 1 ? page.getViewport({ scale: (DPI / 72) * k }) : vp;
  const canvas = createCanvas(Math.ceil(v.width), Math.ceil(v.height));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: ctx, viewport: v }).promise;
  page.cleanup();
  return canvas.encode('png');
}

// ---------- Chạy ----------
const t0 = Date.now();
let done = 0;
let budget = totalTodo;
const report = [];
let lastLine = 0;

function progress(doc) {
  const el = (Date.now() - t0) / 1000;
  const eta = done ? (el / done) * (totalTodo - done) : 0;
  const now = Date.now();
  if (now - lastLine < 3000 && done < totalTodo) return;
  lastLine = now;
  console.log(`  ${done}/${totalTodo} trang · ${(el / Math.max(1, done)).toFixed(1)} giây/trang · còn khoảng ${fmtTime(eta)}   (${doc.soHieu})`);
}

for (const j of jobs) {
  if (stopping || budget <= 0) break;
  const pages = j.todo.slice(0, budget);
  budget -= pages.length;
  if (!pages.length) { await mergeIntoPublic(j.d.id); continue; }
  const data = new Uint8Array(await readFile(join(SRC_DIR, j.d.tenFile)));
  const task = pdfjs.getDocument({
    data,
    cMapUrl: join(ASSETS, 'cmaps') + '/',
    cMapPacked: true,
    standardFontDataUrl: join(ASSETS, 'standard_fonts') + '/',
    wasmUrl: join(ASSETS, 'wasm') + '/',
    iccUrl: join(ASSETS, 'iccs') + '/',
    isEvalSupported: false,
    verbosity: 0,
  });
  const pdf = await task.promise;
  const inflight = new Set();
  let saving = Promise.resolve();
  for (const n of pages) {
    if (stopping) break;
    while (inflight.size >= WORKERS * 2) await Promise.race(inflight);
    const png = await renderPng(pdf, n);
    const p = scheduler.addJob('recognize', png).then(({ data: r }) => {
      j.ocr.pages[n] = { text: tidy(r.text || ''), conf: Math.round(r.confidence || 0) };
      j.ocr.dpi = DPI;
      done++;
      saving = saving.then(() => saveJson(join(OCR_DIR, `${j.d.id}.json`), j.ocr)); // lưu ngay từng trang
      progress(j.d);
    }).finally(() => inflight.delete(p));
    inflight.add(p);
  }
  await Promise.all(inflight);
  await saving;
  await task.destroy();
  const entry = await mergeIntoPublic(j.d.id);
  const got = j.scan.filter((n) => j.ocr.pages[n]);
  const conf = got.length ? Math.round(got.reduce((s, n) => s + j.ocr.pages[n].conf, 0) / got.length) : 0;
  report.push({ d: j.d, scan: j.scan.length, got: got.length, withText: entry.ocrPages?.length ?? 0, conf });
  console.log(`✔ ${j.d.soHieu}: ${got.length}/${j.scan.length} trang scan đã nhận dạng · ${entry.ocrPages?.length ?? 0} trang có chữ · độ tin cậy TB ${conf}%`);
}

await scheduler.terminate();

// ---------- Báo cáo ----------
const el = (Date.now() - t0) / 1000;
console.log(`\n— Tổng hợp lần chạy này: ${done} trang trong ${fmtTime(el)} (${(el / Math.max(1, done)).toFixed(1)} giây/trang) —`);
const lowConf = report.filter((r) => r.withText && r.conf < 70);
const allDocs = Object.entries(index.docs);
const fresh = JSON.parse(await readFile(join(TEXT_DIR, 'index.json'), 'utf8'));
const ocrTotal = Object.values(fresh.docs).reduce((n, e) => n + (e.ocrPages?.length ?? 0), 0);
const searchable = Object.values(fresh.docs).filter((e) => e.textPages > 0 || e.ocrPages?.length).length;
console.log(`Toàn bộ: ${ocrTotal} trang có chữ nhận dạng · ${searchable}/${allDocs.length} tài liệu tìm được trong nội dung.`);
if (lowConf.length) console.log(`Độ tin cậy thấp (< 70%, chữ có thể sai nhiều): ${lowConf.map((r) => `${r.d.soHieu} (${r.conf}%)`).join(', ')}`);
const left = jobs.reduce((n, j) => n + j.scan.filter((p) => !j.ocr.pages[p]).length, 0);
console.log(left ? `Còn ${left} trang chưa nhận dạng — chạy lại "npm run ocr" để làm tiếp.` : 'Đã nhận dạng hết các trang scan.');
process.exit(0);
