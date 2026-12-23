/* Theory Labs v3 */
const DARK_QUOTES = true; // the page fades to black while the client quotes are on screen

const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = matchMedia('(max-width: 700px)');
const E1 = 'cubic-bezier(.2,.8,.2,1)', E2 = 'cubic-bezier(.16,1,.3,1)';
const onFrame = fn => { let id = 0; return () => { id ||= requestAnimationFrame(() => { id = 0; fn(); }); }; };
const watch = fn => { const f = onFrame(fn); addEventListener('scroll', f, { passive: true }); addEventListener('resize', f); fn(); };
const split = (el, by, cls) => {
  const text = el.textContent;
  el.setAttribute('aria-label', text);
  el.innerHTML = '';
  return text.split(by).filter(Boolean).map(t => {
    const s = document.createElement('span');
    s.className = cls; s.textContent = t; s.setAttribute('aria-hidden', 'true');
    el.append(s);
    return s;
  });
};

/* ---------- Hero ---------- */
const names = $('.names');
if (names) {
  const items = $$('li:not(.br)', names), details = $$('.detail'), pvs = $$('.pv'), mpv = $$('.m-pv > a');
  let ready = still || root.classList.contains('vt'), waiting = null, active = -1, since = 0;
  const clips = pvs.map(p => $('video', p));

  const show = n => {
    if (phone.matches) return;
    if (!ready) { waiting = n; return; }
    if (n === active) return;
    active = n; since = performance.now();
    clips.forEach((v, i) => { if (!v || still) return; if (i === n) v.play().catch(() => {}); else if (!v.paused) v.pause(); });
    names.toggleAttribute('data-on', n >= 0);
    [items, details, pvs].forEach(set => set.forEach((el, i) => el.classList.toggle('on', i === n)));
  };
  items.forEach((li, i) => {
    const a = $('a', li);
    a.addEventListener('pointerenter', e => e.pointerType !== 'touch' && show(i));
    a.addEventListener('focus', () => a.matches(':focus-visible') && show(i));
    a.addEventListener('blur', () => show(-1));
    // A quick click still lets the logo land first, so it can travel to the next page with the name
    a.addEventListener('click', e => {
      const left = 380 - (performance.now() - since);
      if (still || phone.matches || active !== i || left <= 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      setTimeout(() => { location.href = a.href; }, left);
    });
  });
  names.addEventListener('pointerleave', () => show(-1));
  if (matchMedia('(hover: hover) and (min-width: 701px)').matches) addEventListener('load', () => setTimeout(() => clips.forEach(v => { if (v) v.preload = 'auto'; }), 1200)); // ready before you hover

  // Load: the line arrives word by word, the names sharpen out of a blur
  const land = () => { ready = true; if (waiting !== null) show(waiting); };
  const clear = () => $$('.pre').forEach(el => el.classList.remove('pre'));
  if (!ready) {
    const start = () => {
      clear();
      const line = $('.hero-line');
      $$('span, b', line).flatMap(el => [...el.childNodes].filter(n => n.nodeType === 3)).forEach(n =>
        n.replaceWith(...n.textContent.split(/(?<=\s)/).map(t => Object.assign(document.createElement('span'), { className: 'w', textContent: t }))));
      $$('.w', line).forEach((w, i) => w.animate(
        [{ opacity: 0, filter: 'blur(6px)', transform: 'translateY(6px)' }, { opacity: 1, filter: 'blur(0)', transform: 'none' }],
        { duration: 750, delay: i * 60, easing: E1, fill: 'backwards' }));
      let last = 0;
      $$('.name > span:not(.mark)', names).forEach((el, i) => {
        const end = el.classList.contains('comma') ? .15 : 1, delay = 120 + i * 40;
        last = delay + 520;
        el.animate([{ filter: `blur(${14 + Math.random() * 14}px)` }, { filter: 'blur(0)' }], { duration: 520, delay, easing: E1, fill: 'backwards' });
        el.animate([{ opacity: 0 }, { opacity: end }], { duration: 364, delay, easing: 'ease-out', fill: 'backwards' });
      });
      $$('.hero-of, .hero-cta, .m-pv, .lockup').forEach(el => el.animate([{ opacity: 0, filter: 'blur(14px)' }, { opacity: 1, filter: 'blur(0)' }],
        { duration: 600, delay: el.classList.contains('lockup') ? 0 : 450, easing: E1, fill: 'backwards' }));
      setTimeout(land, last - 250);
    };
    // Wait for the serif, but never for long
    Promise.race([document.fonts.load("400 64px 'TL Serif'"), new Promise(r => setTimeout(r, 900))]).then(start, start);
  } else clear();

  // Phones: the hero stays pinned while you scroll through the names
  let cur = -1;
  watch(() => {
    if (!phone.matches) {
      if (cur >= 0) { cur = -1; items.forEach(li => { li.classList.remove('on'); li.style.cssText = li.style.cssText.replace(/(transform|opacity|pointer-events)[^;]*;?/g, ''); $('.name', li).style.filter = ''; }); }
      return;
    }
    const last = items.length - 1, n = Math.max(0, Math.min(last, Math.floor(scrollY / 110)));
    if (n === cur) return;
    cur = n;
    names.removeAttribute('data-on');
    const shift = Math.min(n, last - 3); // four names show at once; the chosen one leads until the list runs out
    items.forEach((li, i) => {
      const d = Math.abs(i - n), off = i < shift || i > shift + 3;
      li.classList.toggle('on', !d);
      li.style.transform = `translateY(${(i - shift) * 50.8}px)`;
      li.style.opacity = off ? 0 : [1, .4, .3, .2][d];
      li.style.pointerEvents = off ? 'none' : '';
      $('.name', li).style.filter = d ? `blur(${.5 + d / 2}px)` : 'none';
    });
    mpv.forEach((a, i) => a.classList.toggle('on', i === n));
  });
}

/* ---------- Services: a little tree that opens, with a branch drawn to the one you're on ---------- */
$$('.tree').forEach(tree => {
  const links = $$('a', tree), lit = $('.lit', tree), row = +tree.dataset.row;
  let home = links.findIndex(a => a.hasAttribute('aria-current'));
  let y = 7, to = null, id = 0, last = 0;
  const draw = () => lit.setAttribute('d', `M6 0V${y - 7}Q6 ${y} 13 ${y}H20`);
  const step = now => {
    y += (to - y) * (1 - Math.exp(-Math.min(now - last, 40) / 65)); last = now;
    if (Math.abs(to - y) < .1) { y = to; id = 0; } else id = requestAnimationFrame(step);
    draw();
  };
  const aim = n => {
    lit.classList.toggle('on', n >= 0);
    if (n < 0) return to = null;
    if (to === null) y = 7; // nothing was lit, so it grows down from the top
    to = n * row + row / 2;
    if (still) { y = to; return draw(); }
    if (!id) { last = performance.now(); id = requestAnimationFrame(step); }
  };
  links.forEach((a, n) => ['pointerenter', 'focus'].forEach(e => a.addEventListener(e, () => aim(n))));
  tree.addEventListener('pointerleave', () => aim(home));
  tree.addEventListener('focusout', e => tree.contains(e.relatedTarget) || aim(home));
  tree.rest = () => { to = null; aim(home); };
  tree.mark = n => {
    home = n;
    links.forEach((a, i) => { if (i === n) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    if (!tree.matches(':hover')) aim(n);
  };
});
$$('[aria-controls^="sub-"]').forEach(btn => {
  const box = document.getElementById(btn.getAttribute('aria-controls'));
  const set = on => {
    if (on === box.hasAttribute('data-open')) return;
    btn.setAttribute('aria-expanded', on);
    box.toggleAttribute('data-open', on);
    box.inert = !on;
    if (on) $('.tree', box).rest();
  };
  box.set = set;
  btn.addEventListener('click', () => set(!box.hasAttribute('data-open')));
  addEventListener('keydown', e => { if (e.key === 'Escape' && box.hasAttribute('data-open')) { set(false); btn.focus(); } });
  if (box.id === 'sub-bar') addEventListener('pointerdown', e => box.contains(e.target) || btn.contains(e.target) || set(false));
});

/* ---------- Launch videos: a row of films. The page's scroll decides which one is in the middle, and dragging moves the scroll ---------- */
const strip = $('.filmrow');
let films = null; // { at(): the film in the middle, go(n): bring one there }
if (strip) {
  const story = $('.story'), all = $$('.shot', strip), beats = $$('.beat', story), thumbs = $$('.thumbs button'), n = all.length;
  const wrap = d => d - n * Math.round(d / n); // the row is a loop: each film sits on whichever side is nearer
  const raw = () => Math.min(n - 1, Math.max(0, -story.getBoundingClientRect().top / beats[0].offsetHeight));
  let pos = still ? raw() : raw() - .9, aim = Math.round(raw()), mid = -1, id = 0, last = 0, rest = 0, hold = null, inView = true;

  const play = i => all.forEach((el, k) => {
    const v = $('video', el);
    if (k === i && inView && !still) v.play().catch(() => {});
    else { v.pause(); v.classList.remove('playing'); }
  });
  const draw = () => {
    const w = strip.clientHeight / .5625, small = .84;
    all.forEach((el, i) => {
      const d = wrap(i - pos), a = Math.abs(d), near = Math.min(a, 1);
      const x = Math.sign(d) * (near * (w * (1 + small) / 2 + 14) + Math.max(a - 1, 0) * (w * small + 14));
      el.style.transform = `translateX(${x.toFixed(2)}px) scale(${(1 - near * (1 - small)).toFixed(4)})`;
      el.style.opacity = 1 - near * .4;
    });
    const now = ((Math.round(pos) % n) + n) % n;
    if (now === mid) return;
    mid = now;
    [all, thumbs].forEach(set => set.forEach((el, i) => el.classList.toggle('on', i === now)));
    play(now);
  };
  const tick = t => {
    const dt = Math.min(.05, (t - last) / 1000 || .016);
    last = t;
    if (!hold) pos += (aim - pos) * (still ? 1 : 1 - Math.exp(-dt * 8));
    if (!hold && Math.abs(aim - pos) < .0008) pos = aim;
    draw();
    id = hold || pos !== aim ? requestAnimationFrame(tick) : 0;
  };
  const run = () => { if (!id) { last = performance.now(); id = requestAnimationFrame(tick); } };
  // While you scroll the row follows, and when you stop it settles with a film in the middle
  const follow = () => {
    if (hold) return;
    aim = still ? Math.round(raw()) : raw();
    clearTimeout(rest);
    rest = setTimeout(() => { aim = Math.round(raw()); run(); }, 130);
    run();
  };
  const go = i => {
    const to = ((i % n) + n) % n;
    pos = to + wrap(pos - to); // the short way round
    scrollTo({ top: story.getBoundingClientRect().top + scrollY + to * beats[0].offsetHeight, behavior: 'instant' });
    clearTimeout(rest);
    aim = to; run();
  };
  films = { at: () => Math.min(n - 1, Math.round(raw())), go };
  addEventListener('scroll', follow, { passive: true });
  addEventListener('resize', draw);
  thumbs.forEach((b, i) => b.addEventListener('click', () => go(i)));
  all.forEach((el, i) => {
    const v = $('video', el), [from, to] = v.dataset.seg.split(',').map(Number);
    v.addEventListener('loadedmetadata', () => { v.currentTime = from; });
    v.addEventListener('timeupdate', () => { if (v.currentTime >= to) v.currentTime = from; });
    v.addEventListener('playing', () => { if (i === mid) v.classList.add('playing'); });
    el.addEventListener('focus', () => { if (el.matches(':focus-visible') && i !== mid) go(i); });
  });
  new IntersectionObserver(es => { inView = es.at(-1).isIntersecting; play(mid); }, { threshold: .3 }).observe(strip);

  // Drag: the row stays under the finger, and a flick carries on to the next film
  let moved = false;
  strip.addEventListener('pointerdown', e => {
    if (e.button) return;
    moved = false;
    const w = strip.clientHeight / .5625 * .92 + 14, x0 = e.clientX, p0 = pos;
    let track = [[e.timeStamp, x0]];
    const move = m => {
      if (m.pointerId !== e.pointerId) return;
      if (!hold && Math.abs(m.clientX - x0) < 6) return;
      if (!hold) { hold = moved = true; strip.classList.add('drag'); cue.classList.remove('on'); run(); }
      pos = p0 - (m.clientX - x0) / w;
      track = [...track.slice(-5), [m.timeStamp, m.clientX]];
    };
    const up = m => {
      if (m.pointerId !== e.pointerId) return;
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      if (!hold) return;
      hold = null; strip.classList.remove('drag');
      const [t, x] = track[0], v = m.timeStamp - track.at(-1)[0] > 80 ? 0 : (track.at(-1)[1] - x) / Math.max(1, track.at(-1)[0] - t);
      go(Math.max(Math.round(p0) - 2, Math.min(Math.round(p0) + 2, Math.round(pos - v * 160 / w))));
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  strip.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  addEventListener('keydown', e => {
    if (root.classList.contains('viewing') || !inView || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight') go(aim + 1);
    if (e.key === 'ArrowLeft') go(aim - 1);
  });

  const cue = Object.assign(document.createElement('div'), { className: 'cue', innerHTML: $('.play', strip).innerHTML.replace('Play', 'Watch') });
  cue.setAttribute('aria-hidden', 'true');
  document.body.append(cue);
  strip.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || hold) return;
    cue.style.translate = `${e.clientX + 14}px ${e.clientY + 14}px`;
    cue.classList.toggle('on', !!e.target.closest('.shot'));
  });
  strip.addEventListener('pointerleave', () => cue.classList.remove('on'));
  strip.addEventListener('click', () => cue.classList.remove('on'));
  draw(); run();
}

// The side menu makes way for the footer, which runs the full width
const aside = $('.rail:not([data-off], [data-guide])');
if (aside && $('.foot')) watch(() => aside.toggleAttribute('data-off', $('.foot').getBoundingClientRect().top < aside.getBoundingClientRect().bottom + 40));

/* ---------- Side rail on the homepage ---------- */
const rail = $('.rail[data-off]'), worked = $('.worked');
if (rail && worked) watch(() => {
  const r = rail.getBoundingClientRect(), foot = $('.foot').getBoundingClientRect().top;
  rail.toggleAttribute('data-off', !(worked.getBoundingClientRect().top <= r.top - 60 && foot > r.bottom + 40));
});

// It follows the scroll: Home, then Services opens and points at each service as you reach it, then Home again.
// Only crossing into a new part moves it, so a click on Services still holds
const looks = $$('[data-look]');
if (rail) {
  const list = $('.services ul'), fold = $('#sub-rail'), tree = $('.tree', fold);
  let part = -1; // -1 Home, 0 Our services, 1 to 3 the services themselves
  watch(() => {
    const over = looks.at(-1).getBoundingClientRect().bottom < innerHeight * .4, before = list.getBoundingClientRect().top > innerHeight * .6;
    const now = over || before ? -1 : looks.filter(s => s.getBoundingClientRect().top < innerHeight * .45).length;
    if (now === part) return;
    part = now;
    tree.mark(now - 1);
    if (now >= 0 || !$(':focus-visible', fold)) fold.set(now >= 0);
  });
}
// On a service page the menu walks through its steps, then closes
const guide = $('.rail[data-guide]');
if (guide) {
  const fold = $('#sub-rail'), tree = $('.tree', fold);
  const rows = $$('a', tree).map(a => looks.indexOf($(a.getAttribute('href'))));
  const story = $('.story'), says = $$('.says > div'), skins = $$('[data-k]', story).map(el => [el, el.dataset.k.split(' ').map(Number), $('video', el)]);
  // The stage: the opening is dark, the words swap, the cards move (in the CSS, off data-at), and only the videos on show play
  const act = n => {
    root.toggleAttribute('data-dark', !n && !films);
    story.dataset.at = n;
    says.forEach((d, i) => { d.classList.toggle('on', i === n); d.classList.toggle('past', i < n); });
    skins.forEach(([el, on, v]) => {
      const show = on.includes(n);
      el.classList.toggle('on', show);
      if (v && !still) { if (show) v.play().catch(() => {}); else if (!v.paused) v.pause(); }
    });
  };
  const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -80px 0px' });
  $$('.pod .info').forEach(el => seen.observe(el));
  let part = null; // 0 the opening, then the steps, then -1 once they are done
  watch(() => {
    const past = el => el.getBoundingClientRect().top < innerHeight * .45;
    const now = past($('#get')) ? -1 : films ? films.at() : Math.max(0, looks.filter(past).length - 1);
    guide.toggleAttribute('data-off', $('.foot').getBoundingClientRect().top < innerHeight / 2 + 300);
    if (now === part) return;
    part = now;
    tree.mark(rows.filter(i => i <= now).length - 1);
    act(now < 0 ? looks.length - 1 : now);
    const open = films ? now >= 0 : now > 0;
    if (open || !$(':focus-visible', fold)) fold.set(open);
  });
  $$('.rail a[href^="#"], .says a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    const to = $(a.getAttribute('href'));
    scrollTo({ top: to.getBoundingClientRect().top + scrollY, behavior: still ? 'auto' : 'smooth' });
    history.replaceState(null, '', a.getAttribute('href'));
  }));
}
if (looks.length) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -120px 0px' });
  looks.forEach((s, i) => still ? s.classList.add('in') : (i || guide) && io.observe(s));
  // One at a time: Our services fades out, then Podcasting comes in, and back again on the way up
  const first = looks[0], glance = $('.services');
  if (!still && glance) watch(() => {
    const on = first.getBoundingClientRect().top < innerHeight * .5;
    first.classList.toggle('in', on);
    glance.classList.toggle('gone', on);
  });
}

/* ---------- Service titles: each one plays its own little trick ---------- */
const rnd = (a, b) => a + Math.random() * (b - a);
const bit = (h, css, inner, frames, time) => {
  const s = Object.assign(document.createElement('span'), { className: 'bit', innerHTML: inner });
  s.style.cssText = css; s.setAttribute('aria-hidden', 'true');
  h.append(s);
  s.animate(frames, time).onfinish = () => s.remove();
};
const ink = (d, w, h, box, col = 'currentColor') => `<svg viewBox="${box}" width="${w}" height="${h}" fill="none" stroke="${col}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const tricks = [
  { // Podcasting: the letters move like a sound wave, and sound comes off the end
    once: cs => cs.forEach((c, i) => c.animate([0, -5, 4, -2, 0].map(y => ({ transform: `translateY(${y}px)` })), { duration: 620, delay: i * 28, easing: 'ease-in-out' })),
    every: 240,
    more: h => bit(h, `left:calc(100% + 3px);top:50%;translate:0 -50%`, ink('M1 1.500C4.300 5 4.300 13 1 16.500', 5, 18, '0 0 5 18'),
      [{ transform: 'translateX(0) scale(.35)', opacity: 0 }, { transform: 'translateX(7px) scale(.7)', opacity: 1, offset: .3 }, { transform: 'translateX(24px) scale(1.15)', opacity: 0 }], { duration: 1000, easing: 'cubic-bezier(.2,.6,.35,1)' }),
  },
  { // Short-form: a playhead runs through the word, and hearts float off it
    once: (cs, h) => {
      const w = h.offsetWidth;
      $('.playhead', h).animate([{ opacity: 1, transform: 'translateX(0)' }, { opacity: 1, transform: `translateX(${w}px)`, offset: .9 }, { opacity: 0, transform: `translateX(${w}px)` }], { duration: 700, easing: 'linear' });
      cs.forEach(c => c.animate([{ transform: 'none' }, { transform: 'translate(3px, 2px)', offset: .35 }, { transform: 'none' }], { duration: 260, delay: 630 * c.offsetLeft / w, easing: 'ease-out' }));
    },
    every: 170,
    more: h => {
      const size = rnd(8, 12), rise = rnd(18, 30), sway = rnd(2, 6) * (Math.random() < .5 ? -1 : 1), turn = rnd(-22, 22);
      bit(h, `left:calc(100% - ${rnd(2, 34)}px);bottom:calc(100% - 5px)`, ink('M6 10.200C2.400 7.600 1 5.600 1 3.800 1 2.200 2.200 1 3.600 1 4.700 1 5.600 1.700 6 2.700 6.400 1.700 7.300 1 8.400 1 9.800 1 11 2.200 11 3.800 11 5.600 9.600 7.600 6 10.200z', size, size, '0 0 12 11', Math.random() < .35 ? '#e5484d' : undefined),
        [{ transform: 'scale(.35)', opacity: 0 }, { transform: `translate(${sway}px, ${-rise * .25}px) rotate(${turn * .3}deg) scale(.9)`, opacity: 1, offset: .2 }, { transform: `translate(${-sway}px, ${-rise * .6}px) rotate(${turn * .7}deg) scale(1.1)`, opacity: .85, offset: .55 }, { transform: `translate(${sway * .5}px, ${-rise}px) rotate(${turn}deg) scale(1.25)`, opacity: 0 }],
        { duration: rnd(1100, 1600), easing: 'cubic-bezier(.2,.6,.35,1)' });
    },
  },
  { // Launch videos: it lifts off, with speed lines behind it
    once: cs => cs.forEach((c, i) => c.animate(
      [{ transform: 'none', textShadow: '0 0 transparent' }, { transform: 'translateY(-11px)', textShadow: '0 9px 3px rgb(24 24 27 / .3)', offset: .45 }, { transform: 'none', textShadow: '0 0 transparent' }],
      { duration: 460, delay: i * 22, easing: E1 })),
    every: 85,
    more: h => bit(h, `right:calc(100% + ${rnd(2, 8)}px);top:${rnd(4, 18)}px;width:${rnd(14, 34)}px;height:1px;border-radius:1px;background:currentColor;transform-origin:100% 50%`, '',
      [{ transform: 'translateX(12px) scaleX(.15)', opacity: 0 }, { opacity: 1, offset: .25 }, { transform: 'translateX(-30px) scaleX(1)', opacity: 0 }], { duration: rnd(520, 860), easing: 'cubic-bezier(.4,0,.2,1)' }),
  },
];
if (!still && $('[data-play]')) {
  const titles = $$('[data-play]').map(h => {
    const k = tricks[h.dataset.play], row = h.closest('a'), cs = split(h, '', 'ch');
    let t = 0;
    h.insertAdjacentHTML('beforeend', '<span class="playhead" aria-hidden="true"></span>');
    const set = on => {
      if (on === !!t) return;
      h.classList.toggle('live', on);
      clearInterval(t); t = 0;
      if (on) { k.once(cs, h); k.more(h); t = setInterval(() => k.more(h), k.every); }
    };
    row.addEventListener('pointerenter', e => e.pointerType !== 'touch' && set(true));
    row.addEventListener('pointerleave', () => set(false));
    return { set, row };
  });
  // They also play by themselves, one after the other, each time the section comes into view
  let busy = false;
  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting || busy) return;
    busy = true;
    titles.forEach(({ set, row }, i) => {
      setTimeout(() => set(true), 250 + i * 450);
      setTimeout(() => { if (!row.matches(':hover')) set(false); if (i === titles.length - 1) busy = false; }, 1650 + i * 450);
    });
  }, { threshold: .6 }).observe($('.services ul'));
}

/* ---------- Client quotes: lines rise from behind a mask, page fades to black ---------- */
const quotes = $('.quotes');
if (quotes) {
  const lines = q => { // wrap each line as it really breaks
    const text = q.dataset.text ||= q.textContent;
    q.innerHTML = '';
    const words = text.split(' ').map(w => { const s = document.createElement('span'); s.textContent = w; q.append(s, ' '); return s; });
    const out = [];
    let top = null;
    words.forEach(w => { if (w.offsetTop !== top) { top = w.offsetTop; out.push([]); } out.at(-1).push(w.textContent); });
    q.innerHTML = '';
    out.forEach(l => { const a = document.createElement('span'), b = document.createElement('span'); a.className = 'ln'; b.dataset.ln = ''; b.textContent = l.join(' ') + ' '; a.append(b); q.append(a); });
  };
  if (!still) document.fonts.ready.then(() => {
    const figs = $$('figure', quotes);
    figs.forEach(f => {
      lines($('blockquote', f));
      if (f.getBoundingClientRect().top > innerHeight * .8) $$('[data-ln]', f).forEach(l => { l.style.transform = 'translateY(101%)'; });
    });
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      $$('[data-ln]', e.target).forEach((l, i) => {
        if (!l.style.transform) return;
        l.style.transform = '';
        l.animate([{ transform: 'translateY(101%)' }, { transform: 'none' }], { duration: 1000, delay: i * 100, easing: E2, fill: 'backwards' });
      });
    }), { rootMargin: '0px 0px -20% 0px' });
    figs.forEach(f => io.observe(f));
    let w = innerWidth;
    addEventListener('resize', onFrame(() => { if (innerWidth !== w) { w = innerWidth; $$('blockquote', quotes).forEach(q => { const hid = $('[data-ln]', q)?.style.transform; lines(q); if (hid) $$('[data-ln]', q).forEach(l => { l.style.transform = hid; }); }); } }));
  });

  if (DARK_QUOTES) {
    let leaving = false;
    const tick = () => {
      if (leaving) return;
      const r = quotes.getBoundingClientRect(), y = innerHeight * .45;
      root.toggleAttribute('data-dark', r.top < y && r.bottom > y);
    };
    watch(tick);
    addEventListener('pageshow', e => { if (e.persisted) { leaving = false; root.removeAttribute('data-leaving'); tick(); } });
    // Fade back to white before going to a white page
    document.addEventListener('click', e => {
      const a = e.target.closest('a');
      if (!a || !root.hasAttribute('data-dark') || a.target || a.origin !== location.origin || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      leaving = true;
      root.setAttribute('data-leaving', ''); root.removeAttribute('data-dark');
      setTimeout(() => { location.href = a.href; }, 460);
    });
  }
}

/* ---------- Film viewer: the page blurs back and the picture grows out of its place ---------- */
const shots = $$('[data-src], [data-zoom]');
if (shots.length) {
  const d = document.createElement('dialog');
  d.className = 'view'; d.tabIndex = -1;
  d.setAttribute('aria-label', 'Viewer');
  d.innerHTML = '<div class="view-stage"></div><div class="view-bar"><p></p><div><button class="btn btn-line" type="button" data-go="-1">Previous</button><button class="btn btn-line" type="button" data-go="1">Next</button><button class="btn" type="button" data-close>Close</button></div></div>'
    + (shots.length > 1 ? `<div class="view-dots" aria-hidden="true">${'<i></i>'.repeat(shots.length)}</div>` : '');
  document.body.append(d);
  const stage = $('.view-stage', d), dots = $$('.view-dots i', d);
  let at = -1, lock = 0, turn = 0, raf = 0, closing = false;

  // The picture's own colours glow softly behind it
  const glow = (canvas, src) => {
    const ctx = canvas.getContext('2d');
    let n = 0;
    cancelAnimationFrame(raf);
    const paint = () => {
      if (n++ % 4 === 0) try { ctx.drawImage(src, 0, 0, 48, 27); } catch { /* not loaded yet */ }
      raf = src.tagName === 'IMG' && src.complete && n > 1 ? 0 : requestAnimationFrame(paint);
    };
    paint();
  };
  const build = n => {
    if (at >= 0) shots[at].style.visibility = '';
    at = (n + shots.length) % shots.length;
    const s = shots[at].dataset, pic = $('img', shots[at]), v0 = $('video', shots[at]);
    const box = document.createElement('div'), el = document.createElement(s.src ? 'video' : 'img');
    box.className = 'view-box';
    box.style.setProperty('--ar', 'tall' in s ? 9 / 16 : +s.ar || (pic ? pic.getAttribute('width') / pic.getAttribute('height') : 16 / 9));
    if (s.src) Object.assign(el, { src: s.src, poster: pic?.src || v0?.poster || '', controls: true, playsInline: true, autoplay: true });
    else { el.src = s.zoom; el.alt = s.title; }
    const c = Object.assign(document.createElement('canvas'), { width: 48, height: 27 });
    c.setAttribute('aria-hidden', 'true');
    box.append(c, el);
    stage.append(box);
    glow(c, el);
    const p = $('.view-bar p', d);
    p.textContent = s.src ? s.title : '';
    if (s.src && s.who) p.append(Object.assign(document.createElement('span'), { textContent: s.who }));
    dots.forEach((i, k) => i.classList.toggle('on', k === at));
    shots[at].style.visibility = 'hidden';
    if (s.src) el.play().catch(() => {});
    return box;
  };
  const open = n => {
    const from = shots[n].getBoundingClientRect();
    closing = false;
    d.showModal(); d.focus({ preventScroll: true });
    root.style.overflow = 'hidden';
    root.classList.add('viewing');
    films?.go(n);
    const box = build(n), to = box.getBoundingClientRect();
    if (!still) box.animate([
      { transform: `translate(${from.left + from.width / 2 - to.left - to.width / 2}px, ${from.top + from.height / 2 - to.top - to.height / 2}px) scale(${from.width / to.width})` },
      { transform: 'none' }], { duration: 650, easing: E1 });
  };
  const step = dir => {
    const now = performance.now();
    if (now < lock || closing || shots.length < 2) return;
    lock = now + 520;
    const old = stage.lastElementChild;
    $('video', old)?.pause();
    const box = build(at + dir);
    if (films) films.go(at); else shots[at].scrollIntoView({ block: 'center', behavior: 'instant' });
    if (still) return old.remove();
    old.animate([{ transform: 'none', opacity: 1 }, { opacity: 0, offset: .67 }, { transform: `translateY(${-dir * 60}px) scale(.96)`, opacity: 0 }], { duration: 450, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }).onfinish = () => old.remove();
    box.animate([{ transform: `translateY(${dir * 60}px) scale(.96)`, opacity: 0 }, { opacity: 1, offset: .73 }, { transform: 'none', opacity: 1 }], { duration: 550, easing: E1 });
  };
  const shut = () => {
    if (closing) return;
    closing = true;
    const box = stage.lastElementChild;
    root.classList.remove('viewing');
    $('video', box)?.pause();
    if (still) return d.close();
    d.classList.add('out');
    box.animate([{ opacity: 1, filter: 'blur(0)', transform: 'none' }, { opacity: 0, filter: 'blur(4px)', transform: 'scale(.97)' }], { duration: 240, easing: 'ease-out', fill: 'forwards' }).onfinish = () => d.close();
  };
  shots.forEach((el, i) => el.addEventListener('click', () => open(i)));
  d.addEventListener('cancel', e => { e.preventDefault(); shut(); });
  d.addEventListener('close', () => {
    cancelAnimationFrame(raf);
    stage.replaceChildren();
    d.classList.remove('out'); root.classList.remove('viewing');
    shots[at].style.visibility = ''; root.style.overflow = '';
    shots[at].focus({ preventScroll: true });
  });
  d.addEventListener('click', e => {
    const go = e.target.closest('[data-go]');
    if (go) step(+go.dataset.go);
    else if (e.target.closest('[data-close]') || !e.target.closest('.view-bar, video')) shut();
  });
  d.addEventListener('wheel', e => {
    e.preventDefault();
    if (performance.now() < lock + 200) { turn = 0; return; }
    turn += e.deltaY;
    if (Math.abs(turn) > 60) { step(Math.sign(turn)); turn = 0; }
  }, { passive: false });
  d.addEventListener('keydown', e => {
    if (e.target.matches('video')) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); step(1); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
  });
}

/* ---------- Project pages: the client's words come in one by one ---------- */
const said = $('.case-quote');
if (said && !still) {
  const io = new IntersectionObserver(es => {
    if (!es[0].isIntersecting) return;
    io.disconnect();
    const base = performance.now() < 1500 ? 700 : 0; // on load, the text above arrives first
    [[$('blockquote', said), 0, 22], ...$$('figcaption > span', said).map((s, i) => [s, 900 + i * 100, 40])].forEach(([el, from, gap]) => {
      [...el.childNodes].filter(n => n.nodeType === 3).forEach(n => n.replaceWith(...n.textContent.split(/(?<=\s)/).map(t => Object.assign(document.createElement('span'), { className: 'wd', textContent: t }))));
      $$('.wd, .tick', el).forEach((s, i) => s.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: base + from + i * gap, easing: 'ease-out', fill: 'backwards' }));
    });
  });
  io.observe(said);
}

/* ---------- Reels play only while you can see them ---------- */
const loops = $$('[data-loop]');
if (loops.length && !still) {
  const io = new IntersectionObserver(es => es.forEach(({ target: v, isIntersecting: on }) => { if (on) v.play().catch(() => {}); else v.pause(); }), { threshold: .3 });
  // Films preview one short stretch, given as data-seg="from,to" in seconds
  loops.filter(v => v.dataset.seg).forEach(v => {
    const [from, to] = v.dataset.seg.split(',').map(Number);
    v.addEventListener('loadedmetadata', () => { v.currentTime = from; });
    v.addEventListener('timeupdate', () => { if (v.currentTime >= to) v.currentTime = from; });
  });
  loops.forEach(v => { v.addEventListener('playing', () => v.classList.add('playing')); io.observe(v); });
}

/* ---------- How it works: the picture follows the step you are reading ---------- */
$$('.way').forEach(way => {
  const steps = $$('.steps > li', way), panels = $$('.stage .panel', way), marks = $$('.index button', way);
  let cur = 0;
  watch(() => {
    if (phone.matches || way.hidden) return;
    const mid = innerHeight / 2;
    let n = steps.findIndex(li => li.getBoundingClientRect().bottom > mid);
    if (n < 0) n = steps.length - 1;
    if (n === cur) return;
    cur = n;
    [steps, panels, marks].forEach(set => set.forEach((el, i) => el.classList.toggle('on', i === n)));
    marks.forEach((m, i) => { m.classList.toggle('done', i < n); m.setAttribute('aria-current', i === n ? 'step' : 'false'); });
  });
  marks.forEach((m, i) => m.addEventListener('click', () => steps[i].scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' })));
});
const tabs = $$('.tabs [role=tab]');
const pick = n => {
  tabs.forEach((t, i) => { t.setAttribute('aria-selected', i === n); t.tabIndex = i === n ? 0 : -1; $('#way-' + i).hidden = i !== n; });
  $$('.sum').forEach((p, i) => { p.hidden = i !== n; });
  $('.flow').scrollIntoView({ block: 'start' });
  dispatchEvent(new Event('scroll'));
};
tabs.forEach((t, i) => {
  t.addEventListener('click', () => pick(i));
  t.addEventListener('keydown', e => { if (/^Arrow(Left|Right)$/.test(e.key)) { const n = (i + 1) % tabs.length; pick(n); tabs[n].focus({ preventScroll: true }); } });
});
$('.jump')?.addEventListener('click', e => { e.preventDefault(); $('#how').scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); });

/* ---------- Timeline: the line catches up with the scroll on a soft spring ---------- */
const run = $('.tline-run');
if (run) {
  const bar = $('.tline-bar', run), rows = $$(':scope > ol > li', run);
  let at = 0, v = 0, goal = 0, last = 0, raf = 0;
  const draw = () => bar.style.setProperty('--p', at.toFixed(4));
  const tick = now => {
    let dt = Math.min(.05, (now - last) / 1000 || .016);
    last = now;
    for (; dt > 0; dt -= .008) { const h = Math.min(dt, .008); v += ((goal - at) * 100 - v * 20) * h; at += v * h; }
    if (Math.abs(goal - at) < .0004 && Math.abs(v) < .001) { at = goal; v = 0; raf = 0; } else raf = requestAnimationFrame(tick);
    draw();
  };
  watch(() => {
    const r = run.getBoundingClientRect();
    goal = Math.max(0, Math.min(1, (innerHeight / 2 - r.top) / r.height));
    if (still) { at = goal; draw(); } else if (!raf && goal !== at) { last = performance.now(); raf = requestAnimationFrame(tick); }
  });
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -100px 0px' });
  rows.forEach(li => still ? li.classList.add('in') : io.observe(li));
}

/* ---------- Work list: a still follows the pointer ---------- */
const pics = $$('[data-pic]');
if (pics.length && matchMedia('(hover: hover) and (min-width: 1180px)').matches) {
  const im = Object.assign(new Image(306, 183), { className: 'follow', alt: '' });
  document.body.append(im);
  let y = 0, to = 0, id = 0;
  const step = () => { y += (to - y) * (still ? 1 : .16); im.style.transform = `translate(${$('.rows').getBoundingClientRect().right + 48}px, ${y - 92}px)`; id = Math.abs(to - y) > .3 ? requestAnimationFrame(step) : 0; };
  pics.forEach(p => {
    new Image().src = p.dataset.pic;
    p.addEventListener('pointerenter', e => { im.src = p.dataset.pic; if (!im.classList.contains('on')) y = e.clientY; to = e.clientY; im.classList.add('on'); id ||= requestAnimationFrame(step); });
    p.addEventListener('pointermove', e => { to = e.clientY; id ||= requestAnimationFrame(step); });
  });
  $('.rows').addEventListener('pointerleave', () => im.classList.remove('on'));
}

/* ---------- Lights ---------- */
$('.lights')?.addEventListener('click', e => e.currentTarget.setAttribute('aria-pressed', root.toggleAttribute('data-lights-off')));

/* ---------- Cal.com ---------- */
const cal = $('[data-cal]');
if (cal) {
  (function (C, A, L) { const p = (a, ar) => a.q.push(ar); const doc = C.document; C.Cal = C.Cal || function () { const c = C.Cal, ar = arguments; if (!c.loaded) { c.ns = {}; c.q = c.q || []; doc.head.appendChild(doc.createElement('script')).src = A; c.loaded = true; } if (ar[0] === L) { const api = function () { p(api, arguments); }; const ns = ar[1]; api.q = api.q || []; if (typeof ns === 'string') { c.ns[ns] = c.ns[ns] || api; p(c.ns[ns], ar); p(c, ['initNamespace', ns]); } else p(c, ar); return; } p(c, ar); }; })(window, 'https://app.cal.com/embed/embed.js', 'init');
  const box = $('#cal'), link = box.innerHTML;
  box.innerHTML = '';
  let ok = false;
  Cal('init', 'intro', { origin: 'https://app.cal.com' });
  Cal.ns.intro('inline', { elementOrSelector: '#cal', calLink: cal.dataset.cal, config: { layout: 'month_view', theme: 'light' } });
  Cal.ns.intro('ui', { theme: 'light', layout: 'month_view', hideEventTypeDetails: false });
  Cal.ns.intro('on', { action: 'linkReady', callback: () => { ok = true; $('.cal-fallback', cal)?.remove(); } });
  // Cal.com adds a bar under the calendar for its signed-in owner, nobody else
  new ResizeObserver(() => { const extra = box.offsetHeight - 570; cal.toggleAttribute('data-owner', innerWidth > 1179 && extra > 30 && extra < 80); }).observe(box);
  setTimeout(() => { if (!ok && !$('.cal-fallback', cal)) cal.insertAdjacentHTML('afterbegin', link); }, 8000);
}
