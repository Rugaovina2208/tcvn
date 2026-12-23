// Hộp hỏi dùng chung (thay cho confirm() khi cần nhiều lựa chọn hoặc cần giải thích rõ).

/**
 * @param {{title:string, html:string, actions:{id:string,label:string,kind?:'ghost'|'danger'}[]}} o  html phải được esc() sẵn
 * @returns {Promise<string|null>} id của nút đã bấm; null nếu đóng (Esc / nút Huỷ)
 */
export function ask({ title, html, actions }) {
  return new Promise((resolve) => {
    const before = document.activeElement;
    const d = document.createElement('dialog');
    d.className = 'ask';
    d.setAttribute('aria-labelledby', 'ask-h');
    d.innerHTML = `<h2 id="ask-h"></h2><div class="ask-body">${html}</div>
      <div class="ask-acts">${actions.map((a) => `<button type="button" class="btn ${a.kind ?? ''}" data-ask="${a.id}">${a.label}</button>`).join('')}
      <button type="button" class="linkbtn" data-ask="">Huỷ</button></div>`;
    d.querySelector('h2').textContent = title;
    let done = false;
    const finish = (v) => {
      if (done) return;
      done = true;
      d.remove();
      if (before?.isConnected) before.focus?.();
      resolve(v || null);
    };
    d.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = e.target.closest('[data-ask]');
      if (b) finish(b.dataset.ask);
    });
    d.addEventListener('cancel', (e) => { e.preventDefault(); finish(null); });
    d.addEventListener('close', () => finish(null));
    d.addEventListener('keydown', (e) => e.stopPropagation()); // phím tắt của trang không chạy khi đang hỏi
    document.body.append(d);
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  });
}
