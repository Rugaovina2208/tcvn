// Nút "←" trong Trình đọc quay về màn hình danh sách vừa xem: Thư viện hoặc Ghi chú (kèm bộ lọc).
// Nhớ trong phiên (sessionStorage) để F5 trong Trình đọc vẫn quay về đúng chỗ.

const KEY = 'tcvn.ui.back';
let back = null;

export function setBack(hash, name) {
  back = { hash, name };
  try { sessionStorage.setItem(KEY, JSON.stringify(back)); } catch { /* bỏ qua */ }
}

export function getBack() {
  if (!back) {
    try { back = JSON.parse(sessionStorage.getItem(KEY)); } catch { /* bỏ qua */ }
    if (typeof back?.hash !== 'string' || !back.hash.startsWith('#/') || typeof back.name !== 'string') back = null;
  }
  return back ?? { hash: '#/', name: 'Thư viện' };
}
