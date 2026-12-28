// DOM side of the page. Talks to the engine only through window events:
//   in:  plan:scene {key, index, beat}, plan:progress 0..1
//   out: plan:layout
import { SECTIONS, KEY_SECTION } from './content.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initUI() {
  const root = document.documentElement;
  if (root.classList.contains('js')) return;
  root.classList.add('js');

  initModals();
  initStrips();
  const flow = initFlow(root);
  initAnchors(root, flow);
  initChapterState();
  initLayoutSignal(root);
}

/* ---------- lightbox ---------- */
let openLayer = null; // { el, close }

// Everything behind an open layer is inert, which also traps focus.
function setModal(el, on) {
  for (const node of document.body.children) {
    if (node !== el && node.tagName !== 'SCRIPT') node.inert = on;
  }
  document.documentElement.classList.toggle('locked', on);
  el.hidden = !on;
}

function trapTab(e, el) {
  const items = $$('a[href], button', el).filter((n) => !n.hidden && n.offsetParent !== null);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  const at = document.activeElement;
  if (e.shiftKey && (at === first || !el.contains(at))) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && (at === last || !el.contains(at))) { e.preventDefault(); first.focus(); }
}

function initModals() {
  initLightbox();
  document.addEventListener('keydown', (e) => {
    if (!openLayer) return;
    if (e.key === 'Escape') { e.preventDefault(); openLayer.close(); }
    else if (e.key === 'Tab') trapTab(e, openLayer.el);
    else openLayer.key?.(e);
  });
}

function initLightbox() {
  const lb = $('#lb');
  if (!lb) return;
  const img = $('#lbImg', lb);
  const capEl = $('.lb-cap', lb);
  const count = $('.lb-count', lb);
  const prev = $('.lb-nav.prev', lb);
  const next = $('.lb-nav.next', lb);
  let list = [];
  let i = 0;
  let returnTo = null;

  // One entry per data-i within a group, whichever trigger comes first.
  const collect = (group) => {
    const out = [];
    for (const a of $$(`[data-lb="${group}"]`)) {
      const n = Number(a.dataset.i);
      if (!out[n]) {
        out[n] = { src: a.getAttribute('href'), cap: $(`[data-cap="${group}-${n}"]`), alt: $('img', a)?.alt || '' };
      }
    }
    return out;
  };

  const show = () => {
    const item = list[i];
    img.src = item.src;
    img.alt = item.cap ? item.cap.textContent.trim() : item.alt;
    capEl.innerHTML = item.cap ? item.cap.innerHTML : '';
    for (const link of $$('a', capEl)) link.replaceWith(link.textContent); // a title link would be a dead end here
    count.textContent = `${i + 1} / ${list.length}`;
    prev.hidden = next.hidden = list.length < 2;
  };
  const step = (d) => { i = (i + d + list.length) % list.length; show(); };

  const close = () => {
    setModal(lb, false);
    openLayer = null;
    img.removeAttribute('src');
    // The 3D print trigger is out of the tab order; return to its visible twin.
    let to = returnTo;
    if (to?.tabIndex < 0) to = $(`[data-lb="${to.dataset.lb}"][data-i="${to.dataset.i}"]:not([tabindex="-1"])`) || to;
    to?.focus({ preventScroll: true });
  };

  const open = (trigger) => {
    list = collect(trigger.dataset.lb);
    i = Number(trigger.dataset.i);
    returnTo = trigger;
    setModal(lb, true);
    openLayer = {
      el: lb,
      close,
      key(e) {
        if (list.length < 2) return;
        if (e.key === 'ArrowRight') step(1);
        else if (e.key === 'ArrowLeft') step(-1);
      },
    };
    show();
    $('.x', lb).focus();
  };

  // Without scripts these are plain links to the image; with them they are buttons.
  for (const a of $$('a[data-lb]')) {
    a.setAttribute('role', 'button');
    a.setAttribute('aria-haspopup', 'dialog');
    a.addEventListener('keydown', (e) => {
      if (e.key === ' ') { e.preventDefault(); a.click(); }
    });
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-lb]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    open(a);
  });

  $('.x', lb).addEventListener('click', close);
  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));

  let x = null;
  lb.addEventListener('touchstart', (e) => {
    x = e.touches.length === 1 ? e.touches[0].clientX : null;
  }, { passive: true });
  lb.addEventListener('touchend', (e) => {
    if (x === null || list.length < 2) return;
    const dx = e.changedTouches[0].clientX - x;
    if (Math.abs(dx) > 48 && (window.visualViewport?.scale ?? 1) < 1.05) step(dx < 0 ? 1 : -1);
    x = null;
  }, { passive: true });
}

/* ---------- drawing strips ---------- */
function initStrips() {
  for (const board of $$('.board')) {
    const strip = $('.sheets', board);
    const prev = $('.arrow.prev', board);
    const next = $('.arrow.next', board);
    if (!prev) continue; // three sheets fit; only long rows have arrows
    const sync = () => {
      const max = strip.scrollWidth - strip.clientWidth;
      board.classList.toggle('fits', max < 2);
      prev.disabled = strip.scrollLeft < 2;
      next.disabled = strip.scrollLeft > max - 2;
    };
    const step = (d) => {
      const card = strip.firstElementChild.offsetWidth;
      const n = Math.max(1, Math.floor(strip.clientWidth / card) - 1);
      strip.scrollBy({ left: d * n * (card + 18), behavior: still() ? 'instant' : 'smooth' });
    };
    prev.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));
    strip.addEventListener('scroll', sync, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(sync).observe(strip);
    sync();
  }
}

/* ---------- the flowing text ----------
   With the 3D running, every beat of text is a fixed layer and the scroll moves it: lines rise,
   rest and drift slowly while they are read, then carry on up and thin out.
   u = distance from the beat's resting point, in screen heights. A pure function of the scroll. */
const clamp01 = (x) => clamp(x);
const smooth = (x) => x * x * (3 - 2 * x);

// Rebuild a plain-text element as one block per visual line. textContent stays the same.
function splitLines(el) {
  const text = (el.dataset.text ??= el.textContent.trim().replace(/\s+/g, ' '));
  el.textContent = '';
  const words = text.split(' ').map((w) => {
    const span = document.createElement('span');
    span.textContent = w;
    span.style.whiteSpace = 'nowrap'; // measure as the finished line will set: no break at a hyphen
    el.append(span, ' ');
    return span;
  });
  const lines = [];
  let top = null;
  for (const w of words) {
    if (top === null || Math.abs(w.offsetTop - top) > 4) { lines.push([]); top = w.offsetTop; }
    lines[lines.length - 1].push(w.textContent);
  }
  el.textContent = '';
  lines.forEach((line, i) => {
    const span = document.createElement('span');
    span.className = 'ln';
    span.textContent = line.join(' ') + (i < lines.length - 1 ? ' ' : '');
    el.append(span);
  });
}

function initFlow(root) {
  const beats = $$('.beat').map((el) => ({
    el,
    stick: $('.stick', el),
    box: $('.stick>.col, .stick>.board', el),
    section: el.closest('section'),
    q: parseFloat(el.style.getPropertyValue('--q')),
    hero: el.classList.contains('b-hero'),
    final: el.classList.contains('b-final'),
    units: [],
    y: 0, E: 0.6, over: 0,
  }));
  const foot = $('.foot-shade'); // only shown on an upright phone
  let on = false;
  let queued = false;
  let pending = 0;
  let width = 0;
  let height = 0;

  const reset = (beat) => {
    for (const u of beat.units) u.el.style.opacity = u.el.style.transform = u.el.style.filter = '';
    beat.units = [];
    for (const el of $$('[data-text]', beat.el)) el.textContent = el.dataset.text;
    beat.stick.classList.remove('off', 'live');
  };

  const layout = () => {
    clearTimeout(pending);
    on = root.classList.contains('webgl');
    beats.forEach(reset);
    foot.style.opacity = '';
    width = innerWidth;
    height = innerHeight;
    if (!on) return;
    const max = root.scrollHeight - height;
    for (const b of beats) {
      const r = b.section.getBoundingClientRect();
      b.y = clamp(r.top + scrollY + b.q * r.height - height / 2, 0, max);
    }
    beats.forEach((b, i) => {
      const before = i ? (b.y - beats[i - 1].y) / height : 2;
      const after = i < beats.length - 1 ? (beats[i + 1].y - b.y) / height : 2;
      b.E = clamp(Math.min(before, after) / 2, 0.3, 0.62);
    });
    for (const b of beats) $$('.split', b.box).forEach(splitLines);
    for (const b of beats) {
      b.units = $$('.ln, .u', b.box).filter((el) => el.getClientRects().length)
        .map((el) => ({ el, speed: 0.1 })); // one speed, so the lines of a block keep their distance
      const cs = getComputedStyle(b.stick);
      const room = b.stick.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      b.over = Math.max(0, b.box.offsetHeight - room);
    }
    frame();
  };

  const frame = () => {
    queued = false;
    if (!on) return;
    const reduce = still();
    let dusk = 0;
    for (const b of beats) {
      let u = (scrollY - b.y) / height;
      if (b.hero) u = Math.max(u, 0);
      if (b.final) u = Math.min(u, 0);
      const { E } = b;
      if (Math.abs(u) >= E) {
        b.stick.classList.add('off');
        b.stick.classList.remove('live');
        continue;
      }
      // most of the window is rest; coming and going are short
      const R = b.hero ? 0.16 : E * 0.72;
      const span = E - R;
      const n = b.units.length;
      const stag = (span * 0.4) / Math.max(1, n);
      const each = span - stag * Math.max(0, n - 1);
      // text taller than its window walks up through it while it is being read
      const walk = b.over * clamp01((u + R * 0.8) / (R * 1.6));
      b.stick.classList.remove('off');
      b.stick.classList.toggle('live', Math.abs(u) < R + span * 0.5);
      b.units.forEach(({ el, speed }, i) => {
        const a = b.hero ? 1 : clamp01((u + E - i * stag) / each);
        const z = b.final ? 0 : clamp01((u - R - i * stag) / each);
        const y = reduce ? -walk : (1 - smooth(a)) * 44 - z * z * 32 - u * height * speed - walk;
        const blur = reduce ? 0 : Math.max(0, 1 - a / 0.6) * 3 + Math.max(0, z - 0.3) * 4;
        el.style.opacity = (smooth(a) * (1 - smooth(z))).toFixed(3);
        el.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`;
        el.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : '';
      });
      const lead = b.hero ? 1 : clamp01((u + E) / (span * 0.7));
      const tail = b.final ? 1 : clamp01((E - u) / (span * 0.7));
      const shade = smooth(Math.min(lead, tail));
      b.stick.style.setProperty('--shade', shade.toFixed(3));
      dusk = Math.max(dusk, shade);
    }
    foot.style.opacity = dusk.toFixed(3);
  };

  const queue = () => {
    if (on && !queued) { queued = true; requestAnimationFrame(frame); }
  };
  const relayout = () => {
    clearTimeout(pending);
    pending = setTimeout(layout, 80);
  };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', () => {
    // a phone's address bar changes only the height a little; do not split again for that
    if (innerWidth === width && Math.abs(innerHeight - height) < 120) queue();
    else relayout();
  });
  new MutationObserver(() => {
    if (root.classList.contains('webgl') !== on) layout();
  }).observe(root, { attributes: true, attributeFilter: ['class'] });
  document.fonts?.ready.then(layout);
  addEventListener('load', relayout);
  layout();

  // Tabbing to something that has flowed away brings its beat back.
  document.addEventListener('focusin', (e) => {
    const b = on && beats.find((x) => x.box.contains(e.target));
    if (!b) return;
    b.stick.scrollTop = 0;
    if (e.target.matches(':focus-visible') && Math.abs(scrollY - b.y) / height > b.E * 0.6) {
      scrollTo({ top: b.y, behavior: 'instant' });
    }
  });

  return { layout, restOf: (section) => beats.find((b) => b.section === section).y };
}

/* ---------- links land where the text is readable ---------- */
function initAnchors(root, flow) {
  const target = (hash) => SECTIONS.includes(hash.slice(1)) && document.getElementById(hash.slice(1));
  const jump = (section, focus) => {
    if (focus) {
      section.tabIndex = -1;
      section.focus({ preventScroll: true });
    }
    // without the 3D scene the sections are ordinary blocks, so their top is the place
    if (!root.classList.contains('webgl')) { section.scrollIntoView({ behavior: 'instant' }); return; }
    flow.layout();
    scrollTo({ top: section.id === 'top' ? 0 : flow.restOf(section), behavior: 'instant' });
  };
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const a = e.target.closest('a[href^="#"]');
    const section = a && target(a.hash);
    if (!section) return;
    e.preventDefault();
    if (location.hash !== a.hash) history.pushState(null, '', a.hash);
    jump(section, true);
  });
  addEventListener('popstate', () => {
    const section = target(location.hash);
    if (section) jump(section);
  });
  // A link opened with a #section: land again once the walk has its full height.
  const first = target(location.hash);
  if (!first) return;
  let moved = false;
  for (const type of ['wheel', 'touchstart', 'keydown']) addEventListener(type, () => { moved = true; }, { once: true, passive: true });
  const settle = () => { if (!moved) jump(first); };
  addEventListener('load', () => requestAnimationFrame(settle));
  const watch = new MutationObserver(() => {
    if (root.classList.contains('webgl')) requestAnimationFrame(settle);
    if (root.classList.contains('ready')) watch.disconnect();
  });
  watch.observe(root, { attributes: true, attributeFilter: ['class'] });
}

/* ---------- where we are: the ticks at the right edge ---------- */
function initChapterState() {
  const links = $$('.ticks a');
  const sections = SECTIONS.map((id) => document.getElementById(id));
  let current = '';

  const setCurrent = (id) => {
    if (id === current) return;
    current = id;
    for (const a of links) {
      if (a.hash === `#${id}`) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    }
  };
  const fromScroll = () => {
    const mid = innerHeight / 2;
    let id = SECTIONS[0];
    for (const s of sections) if (s.getBoundingClientRect().top <= mid) id = s.id;
    return id;
  };

  // One chapter of the walk can span several sections (the opening), so those are read from the scroll.
  window.addEventListener('plan:scene', (e) => setCurrent(KEY_SECTION[e.detail?.key] || fromScroll()));

  let queued = false;
  const update = () => { queued = false; setCurrent(fromScroll()); };
  const queue = () => {
    if (!queued) { queued = true; requestAnimationFrame(update); }
  };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  window.addEventListener('plan:layout', queue);
  update();
}

/* ---------- tell the engine when heights change ---------- */
function initLayoutSignal(root) {
  let queued = false;
  const signal = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; emit('plan:layout'); });
  };
  if ('ResizeObserver' in window) new ResizeObserver(signal).observe($('main'));
  // The webgl class changes spacing throughout.
  let had = root.classList.contains('webgl');
  new MutationObserver(() => {
    const has = root.classList.contains('webgl');
    if (has !== had) { had = has; signal(); }
  }).observe(root, { attributes: true, attributeFilter: ['class'] });
  document.fonts?.ready.then(signal);
}
