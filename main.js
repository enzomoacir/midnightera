const $ = id => document.getElementById(id);
const track = $('track');
const slides = [...track.querySelectorAll('figure')];
const lights = document.querySelectorAll('.light i');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let now = -1, top_ = 0, typing;

function show(i) {
  if (i === now) return;
  now = i;
  const f = slides[i];

  document.body.style.setProperty('--c', f.dataset.color);
  document.querySelector('meta[name=theme-color]').content = f.dataset.color;

  const url = `light/${f.id}.jpg`;
  const img = new Image();
  img.onload = () => {
    if (i !== now) return;
    top_ ^= 1;
    lights[top_].style.backgroundImage = `url(${url})`;
    lights[top_].classList.add('on');
    lights[top_ ^ 1].classList.remove('on');
  };
  img.src = url;

  $('credit').textContent = `Concept for ${f.dataset.brand}`;

  const group = slides.filter(s => s.dataset.group === f.dataset.group);
  $('n').textContent = `${group.indexOf(f) + 1}/${group.length}`;
  for (const a of $('groups').children) a.classList.toggle('on', a.textContent === f.dataset.group);

  type(f.querySelector('figcaption').textContent);

  // have the neighbours ready before they are needed
  for (const s of [slides[i + 1], slides[i - 1]]) if (s) s.querySelector('img').loading = 'eager';
}

function type(text) {
  clearInterval(typing);
  const el = $('caption');
  if (calm.matches) { el.textContent = text; return; }
  let n = 0;
  el.textContent = '';
  typing = setInterval(() => {
    el.textContent = text.slice(0, ++n);
    if (n >= text.length) clearInterval(typing);
  }, 22);
}

function go(i, smooth = true) {
  i = (i + slides.length) % slides.length;
  const far = Math.abs(i - now) > 1;
  track.scrollTo({ left: i * track.clientWidth, behavior: smooth && !far && !calm.matches ? 'smooth' : 'instant' });
}

const current = () => Math.max(0, Math.min(slides.length - 1, Math.round(track.scrollLeft / track.clientWidth)));
track.addEventListener('scroll', () => show(current()), { passive: true });
addEventListener('resize', () => go(now, false));

$('prev').onclick = () => go(now - 1);
$('next').onclick = () => go(now + 1);
track.onclick = e => go(now + (e.clientX < innerWidth / 2 ? -1 : 1));
track.onmousemove = e => { track.style.cursor = e.clientX < innerWidth / 2 ? 'w-resize' : 'e-resize'; };

const toStage = () => scrollTo({ top: $('posters').offsetTop, behavior: 'instant' });

addEventListener('keydown', e => {
  if ($('index').open || e.metaKey || e.ctrlKey || e.altKey) return;
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (step && scrollY > innerHeight / 2) { e.preventDefault(); go(now + step); }
});

for (const a of document.querySelectorAll('a[href="#index"]')) {
  a.onclick = e => { e.preventDefault(); $('index').showModal(); };
}
$('index').onclick = $('groups').onclick = e => {
  const a = e.target.closest('a');
  if (!a) return;
  e.preventDefault();
  $('index').close();
  toStage();
  go(slides.findIndex(s => s.id === a.hash.slice(1)), false);
};

// opening screen: photos melt into each other, the drink in the middle changes,
// and every time round the colours come back different
const picture = (box, src) => {
  const img = box.appendChild(new Image());
  img.alt = '';
  img.src = src;
  return img;
};
const photos = ['sunset', 'court', 'paris', 'citrus', 'street', 'snow'].map(n => picture($('field'), `home/${n}.jpg`));
const drinks = [$('drinks').firstElementChild, ...['espresso', 'sour', 'rosemary'].map(n => picture($('drinks'), `home/${n}.webp`))];
const hues = [0, 75, 200, 300, 140];

function swap(set, from) {
  for (let k = 1; k < set.length; k++) {
    const to = (from + k) % set.length;
    if (!set[to].naturalWidth) continue;
    set[from].classList.remove('on');
    set[to].classList.add('on');
    return to;
  }
  return from;
}

let photo = 0, drink = 0, beat = 0, round = 0;
photos[0].classList.add('on');

function change() {
  if (!document.hidden && scrollY < innerHeight) {
    beat++;
    if (beat % 2 === 0) drink = swap(drinks, drink);
    else {
      const next = (photo + 1) % photos.length;
      if (next === 0) round++;
      photos[next].style.filter = hues[round % hues.length] ? `hue-rotate(${hues[round % hues.length]}deg)` : '';
      photo = swap(photos, photo);
    }
  }
  setTimeout(change, calm.matches ? 3500 : 1500);
}
setTimeout(change, 1500);

// time and weather in Ibiza
const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
const tick = () => document.querySelectorAll('.where time').forEach(t => { t.textContent = time.format(); });
tick();
setInterval(tick, 5000);

const line = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"';
const cloud = '<path d="M7 17a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1A3.5 3.5 0 0 1 17 17z" fill="currentColor"/>';
const icons = {
  sun: `<circle cx="12" cy="12" r="4.5" fill="currentColor"/><path ${line} d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.400M17.6 17.6 19 19M19 5l-1.4 1.400M6.4 17.6 5 19"/>`,
  moon: '<path d="M20 14.500A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.500z" fill="currentColor"/>',
  cloud,
  rain: `<g transform="translate(0 -3)">${cloud}</g><path ${line} d="M8 17l-1 3M12.5 17l-1 3M17 17l-1 3"/>`,
};
const icon = (code, day) => code <= 1 ? (day ? 'sun' : 'moon') : code <= 48 ? 'cloud' : 'rain';

async function weather() {
  try {
    const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=38.91&longitude=1.43&current=temperature_2m,weather_code,is_day');
    const { temperature_2m: t, weather_code: code, is_day: day } = (await r.json()).current;
    const html = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[icon(code, day)]}</svg>${Math.round(t)}°C`;
    document.querySelectorAll('.sky').forEach(el => { el.innerHTML = html; });
  } catch { /* no weather, the corner just shows the time */ }
}
weather();
setInterval(weather, 15 * 60 * 1000);

// a link straight to one poster still works
const wanted = slides.findIndex(s => s.id === location.hash.slice(1));
if (wanted >= 0) { toStage(); go(wanted, false); }
show(Math.max(0, wanted));
