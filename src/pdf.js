// PDF.js dùng chung cho Trình đọc và xuất Word.
//
// Dùng bản "legacy" của PDF.js: chạy được cả trên trình duyệt cũ hơn (iPhone/iPad chưa cập nhật iOS,
// trình duyệt trong Zalo/Messenger). Bản thường chỉ chạy trên trình duyệt rất mới → trên iPhone trang bị trắng.
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
const ASSETS = `${import.meta.env.BASE_URL}pdfjs/`;

export const { TextLayer } = pdfjsLib;

/** @returns {{promise:Promise<object>, destroy:()=>Promise<void>}} PDF.js lấy luôn vùng nhớ của `data`. */
export const openPdf = (data) => pdfjsLib.getDocument({
  data,
  cMapUrl: `${ASSETS}cmaps/`,
  cMapPacked: true,
  standardFontDataUrl: `${ASSETS}standard_fonts/`,
  wasmUrl: `${ASSETS}wasm/`,
  iccUrl: `${ASSETS}iccs/`,
});
