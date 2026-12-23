// Cắt ảnh các vùng khoanh từ trang PDF để chèn vào file Word (V03-P5).
// Ưu tiên bản PDF đã có trong máy; thiếu mới tải từ Google Drive, lần lượt từng file.
// Google chặn tải thì dừng tải ngay, không thử tiếp các file còn lại (tránh bị chặn lâu hơn).

import { downloadFile } from './drive.js';
import * as offline from './offline.js';
import { openPdf } from './pdf.js';
import { imageKey } from './note-word.js';

const DPI = 200;
const MAX_SIDE = 2400; // giới hạn bộ nhớ trên điện thoại
const cache = new Map(); // ảnh đã cắt trong phiên này: xuất lại không phải tải lại

/** Tài liệu cần tải thêm từ Google Drive để có đủ ảnh. */
export function docsToDownload(items) {
  const docs = new Set(items.filter((x) => x.kind === 'khoanh' && !cache.has(imageKey(x))).map((x) => x.doc));
  return [...docs].filter((d) => !offline.isSaved(d.id));
}

async function crop(page, rects) {
  const base = page.getViewport({ scale: 1 });
  const m = 4; // chừa mép 4 điểm
  const x0 = Math.max(0, Math.min(...rects.map((r) => r[0])) * base.width - m);
  const y0 = Math.max(0, Math.min(...rects.map((r) => r[1])) * base.height - m);
  const x1 = Math.min(base.width, Math.max(...rects.map((r) => r[0] + r[2])) * base.width + m);
  const y1 = Math.min(base.height, Math.max(...rects.map((r) => r[1] + r[3])) * base.height + m);
  const w = x1 - x0, h = y1 - y0;
  const scale = Math.min(DPI / 72, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  await page.render({ canvas, viewport: page.getViewport({ scale, offsetX: -x0 * scale, offsetY: -y0 * scale }) }).promise;
  const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.88));
  canvas.width = canvas.height = 0; // trả bộ nhớ ngay (Safari giữ lâu)
  if (!blob) throw new Error('Không tạo được ảnh');
  return { bytes: new Uint8Array(await blob.arrayBuffer()), w, h };
}

/**
 * @param {object[]} items
 * @param {{signal:AbortSignal, onStep?:(doc:object, i:number, n:number)=>void}} o
 * @returns {Promise<{images:Map, missing:number, blocked:boolean}>} missing: số vùng khoanh không lấy được ảnh
 */
export async function noteImages(items, { signal, onStep }) {
  const areas = items.filter((x) => x.kind === 'khoanh');
  const todo = areas.filter((x) => !cache.has(imageKey(x)));
  const docs = [...new Set(todo.map((x) => x.doc))];
  let blocked = false;
  for (const [i, doc] of docs.entries()) {
    signal.throwIfAborted();
    onStep?.(doc, i + 1, docs.length);
    let task = null;
    try {
      let data = await offline.read(doc, { stale: true });
      if (!data) {
        if (blocked) continue;
        data = await downloadFile(doc.driveId, { expectedSize: doc.dungLuong, signal });
      }
      signal.throwIfAborted();
      task = openPdf(data);
      const pdf = await task.promise;
      for (const x of todo.filter((t) => t.doc === doc)) {
        signal.throwIfAborted();
        if (x.page > pdf.numPages) continue;
        try { cache.set(imageKey(x), await crop(await pdf.getPage(x.page), x.rects)); } catch (e) { console.warn('Không cắt được ảnh', x.page, e); }
      }
    } catch (e) {
      if (signal.aborted) throw e;
      if (e?.kind === 'quota' || e?.kind === 'offline') blocked = true;
      console.warn(`Không lấy được ảnh của ${doc.soHieu}:`, e?.message);
    } finally {
      await task?.destroy();
    }
  }
  const images = new Map(areas.filter((x) => cache.has(imageKey(x))).map((x) => [imageKey(x), cache.get(imageKey(x))]));
  return { images, missing: areas.length - images.size, blocked };
}
