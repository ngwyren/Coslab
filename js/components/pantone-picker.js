/* ==========================================================
   COSLAB — Drag a colour, get the closest Pantone code.
   The tube always shows the Pantone colour, never the free one.
   ========================================================== */
(function (CL) {
  let open = false;
  let last = null; // { hsv, code }: keeps the dragged spot while the panel re-renders

  /**
   * value: current Pantone entry · ink: print colour (text) or material
   * onInput(entry): code changed while dragging · onCommit(): drag finished
   */
  CL.PantonePicker = function ({ value, ink = false, onInput, onCommit }) {
    const toHex = (c) => CL.color.rgbToHex(CL.color.hsvToRgb(c));
    const hsv = last && value && last.code === value.code && last.ink === ink
      ? Object.assign({}, last.hsv)
      : CL.color.rgbToHsv(CL.color.hexToRgb(value ? value.screen : '#c8102e'));
    let code = value ? value.code : '';

    const dot = CL.h('i.pp-dot');
    const area = CL.h('div.pp-area', { tabindex: '0', role: 'slider', 'aria-label': t('ui.satBright') }, dot);
    const hue = CL.h('input.pp-hue', { type: 'range', min: '0', max: '360', step: '1', value: String(Math.round(hsv.h)), 'aria-label': t('ui.hue') });
    const swFree = CL.h('i'), swPt = CL.h('i');
    const name = CL.h('strong');
    const near = CL.h('div.pp-near');

    function paint() {
      const hex = toHex(hsv);
      area.style.backgroundColor = toHex({ h: hsv.h, s: 1, v: 1 });
      dot.style.left = hsv.s * 100 + '%';
      dot.style.top = (1 - hsv.v) * 100 + '%';
      dot.style.background = hex;
      const list = CL.pantone.closest(hex, 5, { ink });
      const p = CL.pantone.byCode.get(code) && list.find((x) => x.code === code) || list[0];
      swFree.style.background = hex;
      swPt.style.background = p.screen;
      name.textContent = CL.pantone.label(p);
      area.setAttribute('aria-valuetext', CL.pantone.label(p));
      near.replaceChildren(...list.map((x) => CL.h('button', {
        type: 'button',
        class: x.code === p.code ? 'is-active' : '',
        title: CL.pantone.label(x),
        'aria-label': CL.pantone.label(x),
        onclick: () => { take(x); onCommit(); },
      }, CL.h('i', { style: { background: x.screen } }), CL.h('span', { text: x.special ? 'White' : x.code }))));
    }

    function take(p) {
      last = { hsv: Object.assign({}, hsv), code: p.code, ink };
      if (p.code === code) return;
      code = p.code;
      onInput(p);
    }

    function change() {
      take(CL.pantone.closest(toHex(hsv), 1, { ink })[0]);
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
        onCommit();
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
    area.addEventListener('keyup', (e) => { if (e.key.startsWith('Arrow')) { e.stopPropagation(); onCommit(); } });
    hue.addEventListener('input', () => { hsv.h = Number(hue.value); change(); });
    hue.addEventListener('change', () => onCommit());

    paint();

    // a typed colour: a Pantone code ("7416 C", "7416c", "Pantone 186") or a HEX ("#e5554f")
    const typed = CL.h('input.pp-type', {
      type: 'text', spellcheck: false, autocomplete: 'off', enterkeyhint: 'done',
      placeholder: t('ui.typeColour'), 'aria-label': t('ui.typeColour'),
    });
    const typedDot = CL.h('i.pp-type-dot', { 'aria-hidden': 'true' });
    const allowed = (p) => p && p.code !== 'Clear' && !(p.special && (p.material ? ink : !ink));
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
      onCommit();
    }
    typed.addEventListener('keydown', (e) => {
      e.stopPropagation(); // typing here never reaches the editor's shortcuts
      if (e.key === 'Enter') { e.preventDefault(); applyTyped(); }
      if (e.key === 'Escape') { typed.value = ''; typedDot.style.background = ''; typed.blur(); }
    });
    typed.addEventListener('change', applyTyped);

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
      if (anim) anim.cancel();
      box.classList.toggle('is-closing', !opening);
      box.classList.toggle('is-opening', opening && !from);
      box.open = true;
      const to = opening ? body.scrollHeight : 0;
      anim = body.animate(
        [{ height: from + 'px', opacity: opening ? (from ? 1 : 0) : 1 }, { height: to + 'px', opacity: opening ? 1 : 0 }],
        { duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      anim.onfinish = () => {
        anim = null;
        box.classList.remove('is-closing', 'is-opening');
        if (!opening) box.open = false;
      };
    });

    return CL.h('div.pp-wrap', null,
      CL.h('label.pp-type-row', null, typedDot, typed),
      box);
  };
})(window.CL);
