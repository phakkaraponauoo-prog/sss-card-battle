// WHITE ROOM — menu entry. The 3D and network code is downloaded only when a player opens the room.
(() => {
  const btn = document.getElementById('sb-whiteroom-btn');
  if (!btn) return;
  const sub = btn.querySelector('.sb-cat-sub');
  const idleText = sub.textContent;
  let busy = false;
  let leaving = Promise.resolve();

  btn.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    sub.textContent = 'กำลังโหลดห้อง…';
    try {
      const [mod] = await Promise.all([import('./whiteroom.js?v=3'), leaving]);
      window.WhiteRoom = mod.openWhiteRoom({
        name: window.GameEngine.getState().username,
        onClose(done) {
          leaving = done;
          window.WhiteRoom = null;
          busy = false;
          btn.focus();
        },
      });
      sub.textContent = idleText;
    } catch (err) {
      console.error('[white-room]', err);
      busy = false;
      sub.textContent = 'เปิดห้องไม่ได้ แตะเพื่อลองใหม่';
    }
  });
})();
