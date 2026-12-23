/* Launch videos: the headline splits, the stills fan out and scatter, and one grows into the player.
   Ported from the earlier Theory Labs build, modelled on identitylabs.com */
(() => {
  const scene = document.getElementById('films');
  const stage = scene.querySelector('.launch-stage');
  const heading = document.getElementById('launch-h');
  const halves = [...heading.children];
  const films = [...scene.querySelectorAll('.launch-grid .shot')].map(shot => ({
    id: shot.dataset.key,
    name: shot.dataset.who,
    type: shot.dataset.title,
    poster: shot.querySelector('img'),
    video: shot.dataset.src,
    start: Number(shot.dataset.start || 0),
    open: from => shot.dispatchEvent(new CustomEvent('view', { detail: from })), // the viewer in site.js
  }));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(width < 810px)');
  const clamp = t => Math.max(0, Math.min(1, t));
  const between = (x, start, end) => clamp((x - start) / (end - start));
  const cosine = t => (1 - Math.cos(Math.PI * t)) / 2;
  const cubic = t => t < .5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3;
  const mix = (a, b, t) => a + (b - a) * t;
  const translate = (x, y) => 'translate3d(' + x + 'px,' + y + 'px,0)';
  const playerStart = 4.6;
  const step = .75;
  const last = films.length;

  function element(parent, tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    parent.append(node);
    return node;
  }

  function makePlayer() {
    const player = element(stage, 'div', 'launch-player');
    player.inert = true;
    const strip = element(player, 'div', 'launch-strip');
    const status = element(stage, 'span', 'launch-status');
    status.setAttribute('aria-live', 'polite');
    const slides = films.map(film => {
      const slide = element(strip, 'div', 'launch-slide');
      const image = film.poster.cloneNode();
      image.loading = 'eager';
      slide.append(image);
      const video = element(slide, 'video', '');
      video.muted = video.playsInline = true;
      // The preview opens on, and loops back to, a strong shot.
      video.onloadedmetadata = () => { video.currentTime = film.start; };
      video.onended = () => {
        video.currentTime = film.start;
        play(video);
      };
      video.preload = 'none';
      video.setAttribute('aria-hidden', 'true');
      video.onplaying = () => {
        const reveal = () => video.classList.add('ready');
        if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(reveal);
        else reveal();
      };
      const shade = element(slide, 'div', 'launch-shade');
      const caption = element(slide, 'div', 'launch-caption');
      element(caption, 'p', 'launch-type', film.type);
      const logo = element(caption, 'div', 'launch-logo');
      logo.setAttribute('role', 'img');
      logo.setAttribute('aria-label', film.name);
      film.name.toLowerCase().split(' × ').forEach((name, index) => {
        if (index) logo.append('×');
        element(logo, 'i', name);
      });
      const link = element(caption, 'button', 'launch-watch', 'Watch full film');
      link.type = 'button';
      link.onclick = () => film.open(slide);
      return { slide, video, shade, caption, link };
    });
    const end = element(strip, 'div', 'launch-slide');
    const link = element(end, 'a', 'launch-all', 'See all our work');
    link.href = '/work/';
    slides.push({ slide: end, link });
    const ui = element(player, 'div', 'launch-ui');
    const controls = element(ui, 'div', 'launch-controls');
    function button(parent, name, label, path) {
      const button = element(parent, 'button', name);
      button.setAttribute('aria-label', label);
      button.innerHTML = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3"><path d="' + path + '"/></svg>';
      return button;
    }
    const pause = button(controls, 'launch-pause', 'Pause', 'M9 6v12M15 6v12');
    const sound = button(controls, 'launch-sound', 'Unmute', '');
    const prev = button(ui, 'launch-arrow', 'Previous film', 'M16 2 6 12l10 10');
    const next = button(ui, 'launch-arrow next', 'Next film', 'M16 2 6 12l10 10');
    let active = -1, muted = true, paused = false, playing = null;
    let position = 0, velocity = 0, stride;

    function syncButtons() {
      pause.setAttribute('aria-label', paused ? 'Play' : 'Pause');
      pause.firstChild.firstChild.setAttribute('d', paused ? 'M8 5v14l11-7z' : 'M9 6v12M15 6v12');
      sound.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
      sound.firstChild.firstChild.setAttribute('d', 'M3 9h4l5-4v14l-5-4H3z ' +
        (muted ? 'M16 9l6 6m0-6-6 6' : 'M16 8q4 4 0 8M19 5q7 7 0 14'));
    }

    function play(video) {
      video.muted = muted;
      video.play().catch(error => {
        if (playing !== video || error.name === 'AbortError') return;
        paused = true;
        syncButtons();
      });
    }
    function stop() {
      playing?.pause();
      playing = null;
    }
    pause.onclick = () => {
      if (!playing) return;
      paused = !paused;
      if (paused) playing.pause();
      else play(playing);
      syncButtons();
    };
    sound.onclick = () => {
      muted = !muted;
      if (playing) playing.muted = muted;
      syncButtons();
    };

    function select(index, visible) {
      if (active !== index) {
        active = index;
        slides.forEach(({ slide, link }, i) => {
          slide.classList.toggle('is-active', i === active);
          slide.setAttribute('aria-hidden', i !== active);
          link.inert = i !== active;
        });
        controls.hidden = index === last;
        prev.disabled = index === 0;
        next.disabled = index === last;
        const film = films[index];
        status.textContent = film ? film.name + ', ' + film.type : '';
        paused = false;
        syncButtons();
      }
      const video = visible ? slides[index].video : null;
      if (playing === video) return;
      stop();
      if (!video) return;
      playing = video;
      if (!video.hasAttribute('src')) video.src = films[index].video;
      if (!paused) play(video);
    }

    function measure() {
      const { width, height } = player.getBoundingClientRect();
      stride = width + 1;
      for (const { slide } of slides) slide.style.width = width + 'px';
      return { width, height };
    }

    function draw(x, dt, visible, snap) {
      const show = between(x, 4.2, playerStart);
      const ready = show >= .9;
      if (player.inert !== !ready) player.inert = !ready;
      player.classList.toggle('is-ready', ready);
      player.style.opacity = show > 0 ? 1 : 0;
      player.classList.toggle('has-poster', x >= 4.3);
      if (x < 4.2) {
        stop();
        velocity = position = 0;
        active = -1;
        return;
      }
      const travel = Math.min(last, Math.max(0, (x - playerStart) / step));
      const base = Math.floor(travel);
      const goal = base + cosine(between(travel - base, .2, 1));
      // Exact critical damping for a fixed target over this frame.
      const omega = Math.sqrt(70);
      const delta = position - goal;
      const c = velocity + omega * delta;
      const decay = Math.exp(-omega * dt);
      position = goal + (delta + c * dt) * decay;
      velocity = (velocity - omega * c * dt) * decay;
      if (snap || x < 4.56 || (Math.abs(position - goal) < .00005 && Math.abs(velocity) < .001)) {
        position = goal;
        velocity = 0;
      }
      strip.style.transform = translate(-position * stride, 0);
      ui.style.opacity = slides[0].shade.style.opacity = slides[0].caption.style.opacity = show;
      slides[1].slide.style.opacity = show;
      select(Math.round(position), ready && visible);
    }
    return { player, prev, next, slides, draw, measure, stop, status };
  }

  // Skip the two middle cells. Iterating across rows also cycles the five films.
  function makeCards(field) {
    const mobile = phone.matches;
    const columns = mobile ? 4 : 7;
    const rows = mobile ? 5 : 6;
    const cards = [];
    // Independent layouts keep the central vault clear during the pan.
    let seed = mobile ? 1947 : 2121;
    const heroIndex = mobile ? 13 : 22;
    const count = mobile ? 20 : 40;
    function random() {
      seed = seed * 16807 % 2147483647;
      return seed / 2147483647;
    }
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        if (!mobile && col === 3 && (row === 1 || row === 2)) continue;
        const i = cards.length;
        const film = films[(i + count - heroIndex) % films.length];
        const hero = i === heroIndex;
        const frame = [3, 1, 4, 7, 6, 2, 8, 5][Math.floor(i / 5)];
        const still = hero ? 6 : frame;
        const right = col >= columns / 2;
        const card = element(field, 'button', 'launch-card' + (right ? ' right' : ''));
        card.type = 'button';
        card.onclick = () => film.open(card);
        const keyboard = i >= heroIndex - 2 && i <= heroIndex + 2;
        if (keyboard) card.setAttribute('aria-label', 'Play ' + film.name + ', ' + film.type);
        else {
          card.tabIndex = -1;
          card.setAttribute('aria-hidden', 'true');
        }
        const crop = hero ? element(card, 'div', 'vault-crop') : card;
        const image = element(crop, 'img', '');
        image.alt = '';
        image.decoding = 'async';
        image.draggable = false;
        image.src = '/assets/launch/' + film.id + '-' + still + '.webp';
        const caption = element(card, 'span', '', film.name + ' · ' + film.type);
        const depth = hero ? 1 : .62 + random() * .7;
        card.style.zIndex = Math.round(depth * 100);
        const u = (col + .5 + (random() - .5) * .62) / columns;
        const v = (row + .38 + (random() - .5) * .5) / rows;
        cards.push({
          card, image, hero, depth, caption, keyboard, right,
          u: hero ? .505 : u, v: hero ? 1.12 / 1.75 : v,
          size: (.085 + .05 * random()) * depth,
          phase: random() * Math.PI * 2,
          a: ((i * 17) % count) / (count - 1),
        });
      }
    }
    return cards;
  }

  function enhance() {
    const events = new AbortController();
    const on = (target, type, fn) => target.addEventListener(type, fn, {signal: events.signal});
    scene.classList.add('is-moving');
    const words = halves.flatMap(half => {
      const text = half.textContent.split(' ');
      half.replaceChildren();
      return text.map((word, i) => {
        if (i) half.append(' ');
        return element(half, 'span', '', word);
      });
    });
    const field = element(stage, 'div', 'launch-field');
    field.inert = true;
    const reel = makePlayer();
    let cards, size, start, w, h, wave, small, split, scale, offset;
    let x, near = false, raf, previousTime, opened;
    let mouseX = 0, mouseY = 0, dx = 0, dy = 0;
    const target = () => (scrollY - start) / h;

    function measure() {
      const header = parseFloat(getComputedStyle(stage).top);
      start = scrollY + scene.getBoundingClientRect().top - header;
      w = stage.clientWidth;
      h = stage.getBoundingClientRect().height;
      size = reel.measure();
      small = Math.min(58, Math.max(34, w * .042));
      wave = Math.min(w * .34, size.width * .38);
      const gap = wave / 2 + Math.min(w * .018, 26);
      offset = (halves[0].offsetWidth - halves[1].offsetWidth) / 2;
      const maxHalf = Math.max(...halves.map(half => half.offsetWidth));
      scale = Math.min(1, (size.width / 2 - gap - 14) / maxHalf);
      split = halves.map((half, i) => {
        const center = half.offsetLeft + half.offsetWidth / 2 - heading.offsetWidth / 2;
        const sign = i ? 1 : -1;
        if (phone.matches) {
          return sign * (Math.min(h * .1, 72) + small / 2 + 18);
        }
        return sign * (gap + scale * half.offsetWidth / 2) - center;
      });
      for (const item of cards || []) {
        item.width = Math.max(phone.matches ? 84 : 56, item.size * w);
        if (item.hero) {
          // The link scales from player size. Its hover label stays at 12px.
          item.caption.style.transform = 'scale(' + size.width / item.width + ',' +
            size.height / (item.width * 9 / 16) + ')';
        }
        item.card.style.width = (item.hero ? size.width : item.width) + 'px';
        item.card.style.height = (item.hero ? size.height : item.width * 9 / 16) + 'px';
      }
    }

    function drawScene(time, dt) {
      const p = clamp(x / 3.2);
      const fan = cosine(between(p, 0, .28));
      // The headline opens the page, so its words fill in on load, not on scroll.
      opened ??= time;
      const fill = clamp((time - opened) / 1100);
      const fade = between(p, .33, .48);
      heading.style.opacity = 1 - fade;
      if (fade < 1) {
        words.forEach((word, i) => {
          const t = clamp((fill * (words.length + .5) - i) / 1.5);
          word.style.opacity = t;
          word.style.filter = t < 1 ? `blur(${8 * (1 - t)}px)` : ''; // the same soft arrival as the homepage words
        });
        halves.forEach((half, i) => {
          const distance = split[i] * fan;
          half.style.transform = phone.matches ? translate(0, distance)
            : translate(distance, 0) + ' scale(' + mix(1, scale, fan) + ')';
        });
      }
      const scatter = x >= 2.45 && x < 3.2;
      field.classList.toggle('is-scattered', scatter);
      if (field.inert !== (x >= 3.2)) field.inert = x >= 3.2;
      field.style.opacity = x > 0 && x < 4.3 ? 1 : 0;
      if (x <= 0 || x >= 4.3) return;

      const grow = cosine(between(x, 3.2, 4.3));
      const drift = .62 * between(x, 2.24, 3.2);
      const amplitude = Math.min(.1 * h, 72);
      dx = mix(dx, mouseX, 1 - Math.exp(-5 * dt));
      dy = mix(dy, mouseY, 1 - Math.exp(-5 * dt));
      for (const item of cards) {
        const { a, hero, card, image, depth, phase, width } = item;
        const edge = Math.abs(a * 2 - 1);
        const appear = cosine(between(p, .045 + edge * .09, .2 + edge * .08));
        const burst = cubic(between(p, .33 + .13 * (1 - edge), .68 + .12 * (1 - edge)));
        const angle = 2 * Math.PI * a;
        const waveX = (a - .5) * (phone.matches ? wave : wave - small * 16 / 9) * fan;
        const waveY = -Math.sin(angle) * amplitude * fan;
        const inset = (width + 20 - w) / 2;
        const desiredX = (item.u - .5) * w + dx * depth;
        const endX = item.keyboard ? Math.min(-inset, Math.max(inset, desiredX)) : desiredX;
        const endY = (item.v * 1.75 - .5 - drift * depth) * h + dy * depth
          + 6 * Math.sin(time * .00072 + phase);
        const curve = Math.sin(burst * Math.PI) * Math.cos(phase);
        let left = mix(waveX, endX, burst) + curve * w * .035;
        let top = mix(waveY, endY, burst) + curve * h * .055;
        let widthNow = mix(small * 16 / 9 * appear, width, burst);
        // Keep a clear channel for the typography until the last word has faded.
        if (p < .58) {
          const release = cosine(between(p, .48, .58));
          const limit = (value, max) => Math.sign(value) * Math.min(Math.abs(value), Math.max(0, max));
          if (phone.matches) {
            top = mix(limit(top, (amplitude + small / 2 + 14) * fan - widthNow * 9 / 32), top, release);
          } else {
            const space = (wave / 2 + Math.min(w * .018, 26) - 5) * fan;
            widthNow = Math.min(widthNow, space * 2);
            left = mix(limit(left, space - widthNow / 2) + offset * (1 - fan), left, release);
          }
        }
        if (scatter && (item.u < .15 || item.u > .85)) {
          const overhang = Math.max(0, Math.abs(left) + width / 2 + 8 - w / 2);
          item.caption.style.transform = translate(item.right ? -overhang : overhang, 0);
        }
        let sx = widthNow / width, sy = sx;
        if (hero) {
          if (x >= 2.45 && image.src !== films[0].poster.src) image.src = films[0].poster.src;
          left *= 1 - grow;
          top *= 1 - grow;
          sx = mix(widthNow / size.width, 1, grow);
          sy = mix(widthNow * 9 / 16 / size.height, 1, grow);
          // Counter the changing crop so the vault stays circular, even on short screens.
          image.style.transform = 'scaleY(' + (sy ? sx / sy : 1) + ')';
          card.style.zIndex = grow ? 145 : 100;
        }
        card.style.opacity = appear * (hero ? 1 : 1 - grow);
        card.style.transform = translate(left, top) + ' translate(-50%,-50%) scale(' + sx + ',' + sy + ')';
      }
    }

    function render(time, snap = false) {
      const dt = previousTime ? Math.max(0, (time - previousTime) / 1000) : 0;
      previousTime = time;
      const goal = target();
      x = snap ? goal : mix(x, goal, 1 - Math.exp(-4 * dt));
      if (Math.abs(x - goal) < .0001) x = goal;
      drawScene(time, dt);
      const visible = !document.documentElement.classList.contains('viewing') && goal >= 4.2 && goal < playerStart + last * step + .5 + size.height / (2 * h);
      reel.draw(x, dt, visible, snap);
    }

    function loop(time) {
      render(time);
      raf = requestAnimationFrame(loop);
    }
    function observe() {
      cancelAnimationFrame(raf);
      previousTime = 0;
      if (!near || document.hidden) {
        reel.stop();
        return;
      }
      if (!cards) {
        cards = makeCards(field);
        measure();
      }
      render(performance.now(), true);
      raf = requestAnimationFrame(loop);
    }
    const observer = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting;
      observe();
    }, { rootMargin: '150% 0px' });
    observer.observe(scene);
    const resize = new ResizeObserver(() => {
      measure();
      if (near && !document.hidden) render(performance.now(), true);
    });
    resize.observe(stage);
    resize.observe(heading);
    on(document, 'visibilitychange', observe);
    on(window, 'pageshow', observe);
    on(window, 'pagehide', reel.stop);
    // Tabbing from the header must bring all five representative links into view.
    on(field, 'focusin', event => {
      if (event.target.matches(':focus-visible') && (x < 2.86 || x > 3.1)) {
        scrollTo({ top: start + 2.95 * h, behavior: 'instant' });
        render(performance.now(), true);
      }
    });
    on(stage, 'pointermove', event => {
      if (event.pointerType !== 'mouse') return;
      mouseX = 16 * (event.clientX * 2 / w - 1);
      mouseY = 16 * (event.clientY * 2 / innerHeight - 1);
    });
    on(stage, 'pointerleave', () => { mouseX = mouseY = 0; });

    function jump(index) {
      x = playerStart + step * Math.max(0, Math.min(last, index));
      scrollTo({ top: start + x * h, behavior: 'instant' });
    }
    function move(direction) {
      const progress = Math.max(0, (target() - playerStart) / step);
      const index = Math.floor(progress) + (progress % 1 >= .6 ? 1 : 0);
      jump(index + direction);
    }
    reel.prev.onclick = () => move(-1);
    reel.next.onclick = () => move(1);
    on(document, 'keydown', event => {
      if (event.altKey || event.metaKey || event.ctrlKey || reel.player.inert || document.querySelector('dialog[open]') ||
          target() < playerStart - .05 || target() > playerStart + step * last + .1) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        move(event.key === 'ArrowLeft' ? -1 : 1);
      }
    });
    let drag;
    on(reel.player, 'pointerdown', event => {
      if (!event.isPrimary || event.button !== 0 || event.target.closest('button, a')) return;
      drag = event;
      reel.player.setPointerCapture(event.pointerId);
    });
    on(reel.player, 'pointercancel', () => { drag = null; });
    on(reel.player, 'pointerup', event => {
      if (!drag || drag.pointerId !== event.pointerId) return;
      const distance = drag.clientX - event.clientX;
      const swiped = Math.abs(distance) > Math.max(32, Math.abs(drag.clientY - event.clientY));
      if (swiped) move(Math.sign(distance));
      else {
        const peek = reel.slides.findIndex(({slide}) => slide.contains(drag.target));
        if (peek >= 0 && !reel.slides[peek].slide.classList.contains('is-active')) jump(peek);
      }
      drag = null;
    });
    measure();
    return () => {
      events.abort();
      observer.disconnect();
      resize.disconnect();
      cancelAnimationFrame(raf);
      reel.stop();
      reel.player.remove();
      reel.status.remove();
      field.remove();
      scene.classList.remove('is-moving');
      heading.style.opacity = '';
      halves.forEach(half => {
        half.style.transform = '';
        half.textContent = half.textContent;
      });
    };
  }

  let cleanup;
  function setup() {
    cleanup?.();
    cleanup = reduced.matches ? null : enhance();
  }
  reduced.addEventListener('change', setup);
  phone.addEventListener('change', setup);
  setup();
})();
