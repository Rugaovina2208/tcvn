// Ứng dụng cài được + báo phiên bản mới (V02-P7: V-40, V-41, V-45).

let deferred = null; // sự kiện cài đặt của Chrome / Edge
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());
export function onInstallChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
/** iPhone / iPad (iPad mới tự xưng là Mac nhưng có màn hình cảm ứng). */
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const canInstall = () => Boolean(deferred) && !isStandalone();
export async function promptInstall() {
  const e = deferred;
  deferred = null;
  if (!e) return;
  e.prompt();
  await e.userChoice.catch(() => {});
  emit();
}

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; emit(); });
window.addEventListener('appinstalled', () => { deferred = null; emit(); });

function showUpdate(worker) {
  if (document.getElementById('upd')) return;
  const el = document.createElement('div');
  el.id = 'upd';
  el.className = 'upd';
  el.setAttribute('role', 'status');
  el.innerHTML = '<span><b>Có phiên bản mới</b> của Đọc TCVN.</span><button type="button" class="btn" data-u="go">Tải lại</button><button type="button" class="linkbtn" data-u="later">Để sau</button>';
  el.addEventListener('click', (e) => {
    const a = e.target.closest('[data-u]')?.dataset.u;
    if (a === 'go') { e.target.disabled = true; worker.postMessage('SKIP_WAITING'); }
    else if (a === 'later') el.remove();
  });
  document.body.append(el);
}

/** @param {() => void} beforeReload lưu những gì đang gõ dở trước khi tải lại trang */
export async function initPwa(beforeReload) {
  if (!('serviceWorker' in navigator)) return;
  if (!import.meta.env.PROD) return; // `npm run dev`: không giữ bản cũ trong máy
  const sw = navigator.serviceWorker;
  let controlled = Boolean(sw.controller);
  sw.addEventListener('controllerchange', () => {
    if (!controlled) { controlled = true; return; } // lần đầu cài: không cần tải lại
    beforeReload();
    location.reload();
  });
  try {
    const reg = await sw.register(`${import.meta.env.BASE_URL}sw.js`);
    if (reg.waiting && sw.controller) showUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed' && sw.controller) showUpdate(w); });
    });
    let last = Date.now();
    const check = () => {
      if (document.visibilityState === 'hidden' || navigator.onLine === false || Date.now() - last < 30 * 60_000) return;
      last = Date.now();
      reg.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', check);
    setInterval(check, 5 * 60_000);
  } catch (e) {
    console.warn('Không bật được chế độ offline:', e);
  }
}
