// copy + scroll choreography variants, keyed by <html data-copy>; sky and work layouts untouched
// runs before shell's reveals (import order), so it can take [data-rv] off what it animates itself
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { $, $$, root, reduce, isPhone } from '../b6/shell';

gsap.registerPlugin(ScrollTrigger, SplitText, ScrambleTextPlugin);
const mode = root.dataset.copy;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ez = (t: number) => t * t * (3 - 2 * t);
const refresh = () => ScrollTrigger.refresh();
if (mode && !reduce) { document.fonts.ready.then(() => setTimeout(refresh, 300)); addEventListener('load', () => setTimeout(refresh, 600)); }

// dock: the hero name shrinks and flies into the nav slot; the real nav name takes over at the end
if (mode === 'dock' && !reduce) {
  root.classList.add('dock-on');
  const name = $('.hero .name'), tgt = $('.f-name b');
  const ghost = document.createElement('div');
  ghost.className = 'ndock'; ghost.setAttribute('aria-hidden', 'true');
  ghost.innerHTML = `<div class="ndock-in">${$$('.ln', name).map((l) => `<span>${l.textContent}</span>`).join(' ')}</div>`;
  document.body.append(ghost);
  let sx = 0, sy = 0, ex = 0, ey = 0, es = 1;
  const measure = () => {
    const cs = getComputedStyle(name), r = name.getBoundingClientRect(), t = tgt.getBoundingClientRect();
    Object.assign(ghost.style, { fontSize: cs.fontSize, letterSpacing: cs.letterSpacing, lineHeight: cs.lineHeight, width: `${r.width + 4}px` });
    sx = r.left; sy = r.top + scrollY; ex = t.left; ey = t.top + 2; es = parseFloat(getComputedStyle(tgt).fontSize) / parseFloat(cs.fontSize);
  };
  const set = (p: number) => {
    const e = ez(p);
    ghost.style.transform = `translate(${mix(sx, ex, e).toFixed(1)}px, ${mix(sy, ey, e).toFixed(1)}px) scale(${mix(1, es, e).toFixed(4)})`;
    const hand = isPhone() ? 0.7 : 0.94; // phone: two-line name, hand over earlier
    const k = Math.min(1, Math.max(0, (p - hand) / (1 - hand)));
    ghost.style.opacity = String(1 - k); tgt.style.opacity = String(k);
  };
  document.fonts.ready.then(() => {
    measure(); set(0);
    gsap.from($('.ndock-in', ghost), { opacity: 0, yPercent: 18, duration: 1.2, ease: 'expo.out', delay: 0.15 });
    ScrollTrigger.create({ start: 0, end: () => innerHeight * 0.62, onRefreshInit: measure, onUpdate: (s) => set(s.progress) });
  });
}

// scrub: headings rise letter by letter and copy lights up word by word, tied to scroll
if (mode === 'scrub' && !reduce) {
  for (const h of $$('.s-head h2:not(.sr), .cw-head h2')) {
    h.removeAttribute('data-rv');
    const s = SplitText.create(h, { type: 'lines,chars', mask: 'lines' });
    gsap.fromTo(s.chars, { yPercent: 105 }, { yPercent: 0, stagger: 0.04, ease: 'none', scrollTrigger: { trigger: h, start: 'top 92%', end: 'top 62%', scrub: 0.6 } });
  }
  for (const el of $$('.lead, .c-h')) {
    el.removeAttribute('data-rv');
    const s = SplitText.create(el, { type: 'words' });
    gsap.fromTo(s.words, { opacity: 0.13 }, { opacity: 1, stagger: 0.12, ease: 'none', scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 48%', scrub: 0.4 } });
  }
  for (const r of $$('.row, .kit > div')) gsap.fromTo(r, { opacity: 0, y: 36 }, { opacity: 1, y: 0, ease: 'none', scrollTrigger: { trigger: r, start: 'top 98%', end: 'top 74%', scrub: 0.4 } });
  // hero copy dims word by word on the way out
  const hook = $('.hero .hook'); hook.removeAttribute('data-rv');
  const hs = SplitText.create(hook, { type: 'words' });
  gsap.fromTo(hs.words, { opacity: 1 }, { opacity: 0.08, stagger: 0.1, ease: 'none', scrollTrigger: { start: 0, end: () => innerHeight * 0.4, scrub: 0.3 } });
}

// chapters: a fixed index of the four chapters, each with its own progress line; sticky section titles (css)
if (mode === 'chapters') {
  const secs = ['work', 'experience', 'about', 'contact'].map((id) => document.getElementById(id)!).filter(Boolean);
  const rail = document.createElement('div');
  rail.className = 'rail'; rail.setAttribute('aria-hidden', 'true');
  rail.innerHTML = secs.map((s, i) => `<p><b>${String(i + 1).padStart(2, '0')}</b><span>${s.id}</span><i></i></p>`).join('');
  document.body.append(rail);
  const items = $$('p', rail);
  if (!reduce) secs.forEach((s, i) => ScrollTrigger.create({
    trigger: s, start: 'top 55%', end: 'bottom 55%',
    onToggle: (t) => items[i].classList.toggle('on', t.isActive),
    onUpdate: (t) => items[i].style.setProperty('--p', t.progress.toFixed(3)),
  }));
}

// marquee: each section title becomes an oversized strip that slides sideways with scroll
if (mode === 'marquee') {
  const strips: [Element, string][] = [[$('#work .cw-head'), 'Selected work'], [$('#experience .s-head'), 'Experience'], [$('#about .s-head'), 'About'], [$('#contact'), 'Contact']];
  strips.forEach(([at, word], i) => {
    const m = document.createElement('div');
    m.className = 'mq'; m.setAttribute('aria-hidden', 'true');
    m.innerHTML = `<div class="mq-t">${Array.from({ length: 4 }, (_, k) => (k % 2 ? `<em>${word}</em>` : `<span>${word}</span>`)).join('<i>·</i>')}</div>`;
    at.prepend(m);
    $$('h2', at.closest('section')!).forEach((h) => { if (h.closest('.s-head, .cw-head')) h.classList.add('sr'); });
    if (reduce) return;
    const d = i % 2 ? 1 : -1;
    gsap.fromTo($('.mq-t', m), { xPercent: d < 0 ? 0 : -30 }, { xPercent: d < 0 ? -30 : 0, ease: 'none', scrollTrigger: { trigger: m, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
  // contact headline stays: only its meta row gets the strip above it
}

// ruled: hairlines draw left to right with scroll; labels scramble in once
if (mode === 'ruled' && !reduce) {
  root.classList.add('ruled-on');
  for (const el of $$('.row, .kit > div, .ix-it, .s-head, .cw-head, .foot')) {
    el.classList.add('rl');
    ScrollTrigger.create({ trigger: el, start: 'top 96%', end: 'top 60%', onUpdate: (t) => (el as HTMLElement).style.setProperty('--rl', t.progress.toFixed(3)) });
  }
  for (const el of $$('.meta > span, .r-date, .meta.r-date')) {
    const txt = el.textContent ?? ''; if (!txt.trim()) continue;
    ScrollTrigger.create({ trigger: el, start: 'top 92%', once: true, onEnter: () => gsap.to(el, { duration: 0.9, scrambleText: { text: txt, chars: '0123456789—/·', speed: 0.5 } }) });
  }
}
