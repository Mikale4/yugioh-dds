// Keyboard (Game Boy style buttons) + mouse/touch mapped to the 160x144 logical screen.
(function () {
  const KEYMAP = {
    ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
    w: "up", s: "down", a: "left", d: "right", W: "up", S: "down", A: "left", D: "right",
    z: "a", Z: "a", Enter: "a", x: "b", X: "b", Escape: "b", Backspace: "b",
    "`": "select", "~": "select", c: "start", C: "start", " ": "sort", Tab: "filter",
  };
  const held = {}, pressedNow = {}, repeatTimer = {};
  const Input = {
    click: null, hover: { x: -1, y: -1 }, wheel: 0, anyKey: false,
    pressed(name) { return !!pressedNow[name]; },
    held(name) { return !!held[name]; },
    consume(name) { pressedNow[name] = false; },
    consumeAll() { for (const k in pressedNow) pressedNow[k] = false; Input.click = null; Input.wheel = 0; },
    // true if the mouse was clicked inside the rect this frame
    hit(x, y, w, h) { const c = Input.click; return !!c && c.x >= x && c.y >= y && c.x < x + w && c.y < y + h; },
    over(x, y, w, h) { const c = Input.hover; return c.x >= x && c.y >= y && c.x < x + w && c.y < y + h; },
  };

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && window.Demo && Demo.available()) { e.preventDefault(); if (!e.repeat) Demo.toggle(); return; }
    const n = KEYMAP[e.key];
    if (n) {
      e.preventDefault();
      if (!held[n]) { pressedNow[n] = true; repeatTimer[n] = 0; }
      held[n] = true;
    }
    Input.anyKey = true;
    unlockAudio();
  });
  window.addEventListener("keyup", (e) => { const n = KEYMAP[e.key]; if (n) { held[n] = false; } });
  window.addEventListener("blur", () => { for (const k in held) held[k] = false; });

  const canvas = document.getElementById("screen");
  function toLogical(e) {
    const r = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / r.width * 160);
    const y = Math.floor((e.clientY - r.top) / r.height * 144);
    return { x, y };
  }
  canvas.addEventListener("mousemove", (e) => { Input.hover = toLogical(e); });
  canvas.addEventListener("mousedown", (e) => {
    e.preventDefault();
    unlockAudio();
    if (e.button === 2) { pressedNow.b = true; return; }
    Input.click = toLogical(e); Input.hover = Input.click;
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); Input.wheel += Math.sign(e.deltaY); }, { passive: false });
  // Touch: a tap is a click when the finger comes up where it went down (like any phone button), and a finger
  // dragged up or down the screen scrolls lists the way the mouse wheel does, one row per row's height dragged.
  // Phones only let a page start sound from a finished tap (touchend), so audio is unlocked there too.
  function unlockAudio() {
    if (window.Sfx && window.Sfx.unlock) window.Sfx.unlock();
    if (window.Music) window.Music.unlock();
  }
  Input.unlockAudio = unlockAudio;
  let touch = null; // { id, x0, y0, at (logical point), dragged, rest (CSS px not yet turned into wheel steps) }
  canvas.addEventListener("touchstart", (e) => {
    e.preventDefault();
    unlockAudio();
    if (touch) return;                       // a second finger on the screen is ignored
    const t = e.changedTouches[0];
    touch = { id: t.identifier, x0: t.clientX, y0: t.clientY, yLast: t.clientY, at: toLogical(t), dragged: false };
    Input.hover = touch.at;
  }, { passive: false });
  canvas.addEventListener("touchmove", (e) => {
    e.preventDefault();
    if (!touch) return;
    const t = Array.from(e.changedTouches).find((x) => x.identifier === touch.id); if (!t) return;
    if (!touch.dragged && Math.hypot(t.clientX - touch.x0, t.clientY - touch.y0) > 10) { touch.dragged = true; Input.hover = { x: -1, y: -1 }; }
    if (!touch.dragged) return;
    const row = 8 * (window.G ? G.scale : 2);  // one list row on screen, in CSS pixels
    const dy = touch.yLast - t.clientY;        // finger up = further down the list, like scrolling a page
    const steps = Math.trunc(dy / row);
    if (steps) { Input.wheel += steps; touch.yLast -= steps * row; }
  }, { passive: false });
  function touchEnd(e) {
    e.preventDefault();
    unlockAudio();
    if (!touch) return;
    const t = Array.from(e.changedTouches).find((x) => x.identifier === touch.id); if (!t) return;
    if (!touch.dragged && e.type === "touchend") { Input.click = touch.at; Input.hover = touch.at; }
    touch = null;
  }
  canvas.addEventListener("touchend", touchEnd, { passive: false });
  canvas.addEventListener("touchcancel", touchEnd, { passive: false });

  // the on-screen buttons (touchpad.js): a button held down is a key held down, auto-repeat included
  Input.down = function (name) {
    if (!held[name]) { pressedNow[name] = true; repeatTimer[name] = 0; }
    held[name] = true; Input.anyKey = true;
  };
  Input.up = function (name) { held[name] = false; };

  Input.inject = function (name) { pressedNow[name] = true; };
  Input.injectClick = function (x, y) { Input.click = { x, y }; Input.hover = { x, y }; };
  // called once per frame after the game has processed input
  Input.endFrame = function () {
    for (const k in pressedNow) pressedNow[k] = false;
    Input.click = null; Input.wheel = 0; Input.anyKey = false;
    // key auto-repeat for directions
    for (const n of ["up", "down", "left", "right"]) {
      if (held[n]) {
        repeatTimer[n] = (repeatTimer[n] || 0) + 1;
        if (repeatTimer[n] > 14 && (repeatTimer[n] - 14) % 4 === 0) pressedNow[n] = true;
      }
    }
  };
  window.Input = Input;
})();
