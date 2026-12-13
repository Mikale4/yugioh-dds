// On-screen controls for phones and tablets: a direction pad, A and B, and the small keys (SELECT, SPACE, TAB,
// START) that otherwise only exist on a keyboard - plus DEMO, the Esc key that hands a demo game over to the player
// and back. They press the same buttons the keyboard does (Input.down / Input.up), so every screen works with them
// unchanged. Shown when the device's main pointer is a finger, or as soon as anything is touched.
(function () {
  const body = document.body;
  const padL = document.getElementById("padL"), padR = document.getElementById("padR");
  if (!padL || !padR) return;

  const TouchPad = { on: false };
  function show() {
    if (TouchPad.on) return;
    TouchPad.on = true; body.classList.add("touch");
    if (window.G && G.fit) { G.fit(); requestAnimationFrame(() => G.fit()); }
    refresh();
  }
  TouchPad.show = show;
  // iOS Safari ignores user-scalable=no: stop the pinch gesture from zooming the page
  document.addEventListener("gesturestart", (e) => e.preventDefault());

  // ---------------------------------------------------------------- buttons
  function bindKey(el, key) {
    let pid = null;
    const release = () => { if (pid === null) return; pid = null; el.classList.remove("on"); Input.up(key); };
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (pid !== null) return;
      pid = e.pointerId;
      try { el.setPointerCapture(pid); } catch (err) { }
      el.classList.add("on"); Input.down(key);
    });
    el.addEventListener("pointerup", (e) => { if (e.pointerId === pid) { Input.unlockAudio(); release(); } });
    el.addEventListener("pointercancel", (e) => { if (e.pointerId === pid) release(); });
    el.addEventListener("lostpointercapture", (e) => { if (e.pointerId === pid) release(); });
    el.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  for (const el of document.querySelectorAll(".pad [data-key]")) bindKey(el, el.dataset.key);

  // ---------------------------------------------------------------- direction pad
  // One element: the direction is whichever arm the thumb is nearest, so rolling the thumb round the pad changes
  // direction without lifting it, and holding it scrolls (the keyboard's auto-repeat).
  const dpad = document.getElementById("dpad");
  const arms = {}; for (const d of ["up", "down", "left", "right"]) arms[d] = dpad.querySelector("." + d);
  let dPid = null, dDir = null;
  function setDir(dir) {
    if (dir === dDir) return;
    if (dDir) { Input.up(dDir); arms[dDir].classList.remove("on"); }
    dDir = dir;
    if (dDir) { Input.down(dDir); arms[dDir].classList.add("on"); }
  }
  function dirAt(e) {
    const r = dpad.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    if (Math.hypot(dx, dy) < r.width * 0.12) return dDir;          // the middle keeps whatever is held
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
  }
  dpad.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (dPid !== null) return;
    dPid = e.pointerId;
    try { dpad.setPointerCapture(dPid); } catch (err) { }
    const r = dpad.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    setDir(Math.hypot(dx, dy) < r.width * 0.12 ? null : dirAt(e));
  });
  dpad.addEventListener("pointermove", (e) => { if (e.pointerId === dPid) setDir(dirAt(e)); });
  const dEnd = (e) => { if (e.pointerId !== dPid) return; dPid = null; setDir(null); };
  dpad.addEventListener("pointerup", (e) => { if (e.pointerId === dPid) Input.unlockAudio(); dEnd(e); });
  dpad.addEventListener("pointercancel", dEnd);
  dpad.addEventListener("lostpointercapture", dEnd);
  dpad.addEventListener("contextmenu", (e) => e.preventDefault());

  // ---------------------------------------------------------------- DEMO and FULL
  // DEMO is the Esc key of a demo game: shown only while Esc would do something (window.Demo, runner.js)
  const demoBtn = document.getElementById("demoBtn");
  demoBtn.addEventListener("click", (e) => { e.preventDefault(); if (window.Demo && Demo.available()) { Demo.toggle(); refresh(); } });
  // FULL: full screen hides the browser bars (Android, iPad; an iPhone has no full screen for pages - "Add to Home
  // Screen" does the same there)
  const fsBtn = document.getElementById("fsBtn");
  const fsOk = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  fsBtn.addEventListener("click", (e) => {
    e.preventDefault(); Input.unlockAudio();
    const root = document.documentElement;
    if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else { const p = (root.requestFullscreen || root.webkitRequestFullscreen).call(root); if (p && p.catch) p.catch(() => { }); }
  });
  // INSTALL: puts the game on the home screen as an app (it then opens full screen and plays offline, see sw.js).
  // Chrome on Android can show its install dialog (beforeinstallprompt), but only once it decides the page has been
  // used enough; Firefox, Safari and the rest never do - so the button is always there, and when there is no dialog
  // to show it says where the browser keeps "Add to Home screen". Hidden once the game runs as the installed app.
  const installBtn = document.getElementById("installBtn");
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let installPrompt = null;
  const installed = () => navigator.standalone === true || (window.matchMedia && (matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches));
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt = e; refresh(); });
  window.addEventListener("appinstalled", () => { installPrompt = null; refresh(); });
  function tip(text) {
    let el = document.getElementById("tip");
    if (!el) { el = document.createElement("div"); el.id = "tip"; el.addEventListener("click", () => { el.hidden = true; }); document.body.appendChild(el); }
    el.textContent = text; el.hidden = false;
    clearTimeout(tip.t); tip.t = setTimeout(() => { el.hidden = true; }, 8000);
  }
  installBtn.addEventListener("click", (e) => {
    e.preventDefault(); Input.unlockAudio();
    if (installPrompt) { const p = installPrompt; installPrompt = null; p.prompt(); p.userChoice.finally(refresh); return; }
    tip(ios ? "To install: tap the Share button in Safari, then \"Add to Home Screen\". The game then opens like an app and plays offline."
      : "To install: open your browser's menu (⋮), then tap \"Install app\" or \"Add to Home screen\". The game then opens like an app and plays offline.");
  });
  function refresh() {
    const demo = !!(window.Demo && Demo.available());
    if (demoBtn.hidden === demo) demoBtn.hidden = !demo;
    const label = demo && Demo.active ? "TAKE OVER" : "DEMO ON";
    if (demoBtn.textContent !== label) demoBtn.textContent = label;
    fsBtn.hidden = !fsOk || installed();
    installBtn.hidden = installed();
    const fl = fsEl() ? "EXIT FULL" : "FULL";
    if (fsBtn.textContent !== fl) fsBtn.textContent = fl;
  }
  TouchPad.refresh = refresh;
  setInterval(() => { if (TouchPad.on) refresh(); }, 250);
  document.addEventListener("fullscreenchange", refresh);
  document.addEventListener("webkitfullscreenchange", refresh);
  window.TouchPad = TouchPad;
  const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
  const fine = window.matchMedia && window.matchMedia("(any-pointer: fine)").matches;
  if (coarse || (navigator.maxTouchPoints > 0 && !fine)) show();
  window.addEventListener("touchstart", show, { passive: true, capture: true });
})();
