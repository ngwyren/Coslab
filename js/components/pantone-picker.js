/* ==========================================================
   COSLAB — Drag a colour, get the closest Pantone code.
   The tube always shows the Pantone colour, never the free one.
   ========================================================== */
(function (CL) {
  let open = false;
  let last = null; // { hsv, code }: keeps the dragged spot while the panel re-renders

  /**
   * value: current Pantone entry · ink: print colour (text) or material
   * materials: may pick clear / white plastic (packaging parts yes, the lip colour inside no)
   * onInput(entry): code changed while dragging · onCommit(): drag finished
   */
  let liveCopied = null; // the 'cl:colour-copied' listener of the picker on screen

  CL.PantonePicker = function ({ value, ink = false, materials = !ink, onInput, onCommit }) {
    const toHex = (c) => CL.color.rgbToHex(CL.color.hsvToRgb(c));
    const hsv = last && value && last.code === value.code && last.ink === ink
      ? Object.assign({}, last.hsv)
      : CL.color.rgbToHsv(CL.color.hexToRgb(value ? value.screen : '#c8102e'));
    let code = value ? value.code : '';
    // the code last handed to onCommit: a key or hue change that lands on the same code redraws nothing
    let committed = code;
    const commitNow = () => { committed = code; onCommit(); };
    const commitIfNew = () => { if (code !== committed) commitNow(); };

    const dot = CL.h('i.pp-dot');
    const area = CL.h('div.pp-area', { tabindex: '0', role: 'slider', 'aria-label': t('ui.satBright'), 'aria-valuemin': '0', 'aria-valuemax': '100' }, dot);
    const hue = CL.h('input.pp-hue', { type: 'range', min: '0', max: '360', step: '1', value: String(Math.round(hsv.h)), 'aria-label': t('ui.hue') });
    const swFree = CL.h('i'), swPt = CL.h('i');
    const name = CL.h('strong');
    const near = CL.h('div.pp-near');
    // one rule for the typed field, the paste button and the drag panel
    function allowed(p) {
      return !!p && p.code !== 'Clear' && !(p.special && (p.material ? ink : !ink)) && !(p.material && !materials);
    }
    // a few extra candidates so filtering out a material still leaves five
    const nearest = (hex, n) => CL.pantone.closest(hex, n + 2, { ink }).filter(allowed).slice(0, n);

    function paint() {
      const hex = toHex(hsv);
      area.style.backgroundColor = toHex({ h: hsv.h, s: 1, v: 1 });
      dot.style.left = hsv.s * 100 + '%';
      dot.style.top = (1 - hsv.v) * 100 + '%';
      dot.style.background = hex;
      const list = nearest(hex, 5);
      const p = CL.pantone.byCode.get(code) && list.find((x) => x.code === code) || list[0];
      swFree.style.background = hex;
      swPt.style.background = p.screen;
      name.textContent = CL.pantone.label(p);
      area.setAttribute('aria-valuenow', String(Math.round(hsv.s * 100))); // required on role=slider; the text says the colour
      area.setAttribute('aria-valuetext', CL.pantone.label(p));
      near.replaceChildren(...list.map((x) => CL.h('button', {
        type: 'button',
        class: x.code === p.code ? 'is-active' : '',
        title: CL.pantone.label(x),
        'aria-label': CL.pantone.label(x),
        onclick: () => { take(x); commitNow(); },
        // the grey families are shortened (CG 1 C) so the number still shows in a one-line label
      }, CL.h('i', { style: { background: x.screen } }), CL.h('span', { text: x.special ? 'White' : x.code.replace(/^Cool Gray /, 'CG ').replace(/^Warm Gray /, 'WG ') }))));
    }

    function take(p) {
      last = { hsv: Object.assign({}, hsv), code: p.code, ink };
      if (p.code === code) return;
      code = p.code;
      onInput(p);
    }

    function change() {
      take(nearest(toHex(hsv), 1)[0]);
      paint();
    }

    area.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      area.focus({ preventScroll: true });
      area.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const b = area.getBoundingClientRect();
        hsv.s = CL.clamp((ev.clientX - b.left) / b.width, 0, 1);
        hsv.v = 1 - CL.clamp((ev.clientY - b.top) / b.height, 0, 1);
        change();
      };
      const up = () => {
        area.removeEventListener('pointermove', move);
        area.removeEventListener('pointerup', up);
        area.removeEventListener('pointercancel', up);
        commitNow();
      };
      area.addEventListener('pointermove', move);
      area.addEventListener('pointerup', up);
      area.addEventListener('pointercancel', up);
      move(e);
    });
    area.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, 3], ArrowDown: [0, -3] }[e.key];
      if (!d) return;
      e.preventDefault();
      e.stopPropagation();
      hsv.s = CL.clamp(hsv.s + d[0] / 100, 0, 1);
      hsv.v = CL.clamp(hsv.v + d[1] / 100, 0, 1);
      change();
    });
    area.addEventListener('keyup', (e) => { if (e.key.startsWith('Arrow')) { e.stopPropagation(); commitIfNew(); } });
    hue.addEventListener('input', () => { hsv.h = Number(hue.value); change(); });
    hue.addEventListener('change', () => commitIfNew());

    paint();

    // a typed colour: a Pantone code ("7416 C", "7416c", "Pantone 186") or a HEX ("#e5554f")
    const typed = CL.h('input.pp-type', {
      type: 'text', spellcheck: false, autocomplete: 'off', enterkeyhint: 'done',
      placeholder: t('ui.typeColour'), 'aria-label': t('ui.typeColour'),
    });
    const typedDot = CL.h('i.pp-type-dot', { 'aria-hidden': 'true' });
    function findCode(s) {
      const q = s.replace(/^pantone\s*/i, '').replace(/\s+/g, ' ').trim().toUpperCase();
      if (!q) return null;
      const tries = [q, q + ' C', q.replace(/^(\d+)\s*([A-Z]+)$/, '$1 $2')];
      for (const p of CL.pantone.LIST) if (tries.includes(p.code.toUpperCase()) && allowed(p)) return p;
      return null;
    }
    function readTyped() {
      const s = typed.value.trim();
      if (!s) return null;
      const hex = s.replace(/^#/, '');
      if (s.startsWith('#') && /^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) return { hex };
      const p = findCode(s);
      if (p) return { p };
      if (/^[0-9a-f]{6}$/i.test(hex)) return { hex };
      return null;
    }
    const full = (h) => '#' + (h.length === 3 ? h.replace(/./g, '$&$&') : h).toLowerCase();
    typed.addEventListener('input', () => {
      const r = readTyped();
      typed.classList.remove('is-wrong');
      typedDot.style.background = r ? (r.p ? r.p.screen : full(r.hex)) : '';
    });
    function applyTyped() {
      if (!typed.value.trim()) return;
      const r = readTyped();
      if (!r) {
        typed.classList.remove('is-wrong');
        void typed.offsetWidth;
        typed.classList.add('is-wrong'); // shakes once: not a code we know
        return;
      }
      Object.assign(hsv, CL.color.rgbToHsv(CL.color.hexToRgb(r.p ? r.p.screen : full(r.hex))));
      hue.value = String(Math.round(hsv.h));
      if (r.p) { take(r.p); paint(); } else change();
      typed.value = '';
      typedDot.style.background = '';
      commitNow();
    }
    typed.addEventListener('keydown', (e) => {
      e.stopPropagation(); // typing here never reaches the editor's shortcuts
      if (e.key === 'Enter') { e.preventDefault(); applyTyped(); }
      if (e.key === 'Escape') { typed.value = ''; typedDot.style.background = ''; typed.blur(); }
    });
    // a pasted code waits for Enter; a typed one is also taken when the field is left
    let pasted = false;
    typed.addEventListener('input', (e) => { if (e.isTrusted) pasted = false; });
    typed.addEventListener('change', () => { if (!pasted) applyTyped(); });

    // A colour code copied in the Studio (the copy buttons) comes back here as a paste button
    const pasteBtn = CL.h('button.pp-paste', { type: 'button', hidden: true });
    const showPaste = (c) => {
      const p = c && findCode(c);
      pasteBtn.hidden = !p;
      if (!p) return;
      pasteBtn.dataset.code = p.code;
      pasteBtn.title = t('ui.pasteColour', { code: p.code });
      pasteBtn.setAttribute('aria-label', t('ui.pasteColour', { code: p.code }));
      pasteBtn.replaceChildren(CL.h('i', { style: { background: p.screen } }), CL.h('span', { html: CL.icon('paste') }));
    };
    showPaste(CL.copiedColour);
    // keeps focus in the field: a blur would apply the typed code and rebuild the panel before the click
    pasteBtn.addEventListener('pointerdown', (e) => e.preventDefault());
    pasteBtn.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation(); // inside the label: the field is focused below instead
      if (!pasteBtn.dataset.code) return;
      // the code goes into the field (its swatch shows); Enter applies it, as with a typed code
      typed.value = pasteBtn.dataset.code;
      typed.dispatchEvent(new Event('input'));
      pasted = true;
      typed.focus();
      typed.setSelectionRange(typed.value.length, typed.value.length);
      // used once: the button goes until another code is copied; it shrinks away and the code fades in
      delete pasteBtn.dataset.code;
      CL.copiedColour = null;
      if (pasteBtn.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        typed.animate([{ opacity: 0, transform: 'translateX(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        pasteBtn.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.7)', filter: 'blur(2px)' }], { duration: 160, easing: 'ease-in' })
          .onfinish = () => { if (!pasteBtn.dataset.code) pasteBtn.hidden = true; };
      } else pasteBtn.hidden = true;
    });
    const onCopied = (e) => {
      if (!typed.isConnected) return;
      showPaste(e.detail);
      if (!pasteBtn.hidden && pasteBtn.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) pasteBtn.animate([{ opacity: 0, transform: 'scale(0.8)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
    };
    // only one picker is on screen at a time: the new one takes over the listener, so redrawn
    // panels are not kept alive by it
    if (liveCopied) window.removeEventListener('cl:colour-copied', liveCopied);
    liveCopied = onCopied;
    window.addEventListener('cl:colour-copied', onCopied);

    const summary = CL.h('summary', null, CL.h('i', { 'aria-hidden': 'true' }), CL.h('span', { text: t('ui.dragOwnColour') }));
    const body = CL.h('div.pp-body', null,
      CL.h('div.pp-inner', null,
        area, hue,
        CL.h('div.pp-result', null,
          CL.h('span.pp-pair', { 'aria-hidden': 'true' }, swFree, swPt),
          CL.h('span.pp-text', null, CL.h('small', { text: t('ui.closestCode') }), name)),
        near));
    const box = CL.h('details.pp', null, summary, body);
    box.open = open;
    box.addEventListener('toggle', () => { open = box.open; });

    // opening and closing slide the panel's height instead of popping
    let anim = null;
    summary.addEventListener('click', (e) => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches || !body.animate) return;
      e.preventDefault();
      const opening = !box.open || box.classList.contains('is-closing');
      const from = box.open ? body.getBoundingClientRect().height : 0; // a closed one still reports its height
      // a reversed slide carries on from the opacity it had reached (read before cancel resets it)
      const op = anim ? parseFloat(getComputedStyle(body).opacity) : (box.open ? 1 : 0);
      if (anim) anim.cancel();
      box.classList.toggle('is-closing', !opening);
      box.classList.toggle('is-opening', opening && !from);
      box.open = true;
      const to = opening ? body.scrollHeight : 0;
      // unhurried and even: a gentle start and a long settle; folding is a little quicker
      anim = body.animate(
        [{ height: from + 'px', opacity: op }, { height: to + 'px', opacity: opening ? 1 : 0 }],
        { duration: opening ? 620 : 440, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' });
      anim.onfinish = () => {
        anim = null;
        box.classList.remove('is-closing', 'is-opening');
        if (!opening) box.open = false;
      };
    });

    return CL.h('div.pp-wrap', null,
      CL.h('label.pp-type-row', null, typedDot, typed, pasteBtn),
      box);
  };
})(window.CL);
