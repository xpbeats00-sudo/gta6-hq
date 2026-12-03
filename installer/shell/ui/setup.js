// GTA 6 HQ Setup: the page side. The program around it (src/main.rs) does the installing;
// this page asks it to with short messages and is told how far along it is.
//
// The pictures behind the pages are the 1080p loading-screen set (images/loading/). Before
// installing they drift by one after another; when installing starts, letterbox bars close in and
// a short film plays: camera moves over the art, two live-wallpaper clips, a police chase with its
// lights flashing, and a few title cards. It loops until the installer is done.
'use strict';

const send = (message) => window.ipc && window.ipc.postMessage(message);
const $ = (id) => document.getElementById(id);
const info = window.SETUP || { version: '', walls: [], art: [], update: false };
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- window: drag by the bar, minimise, close
document.addEventListener('mousedown', (e) => {
  if (e.button === 0 && e.target.closest('[data-drag]') && !e.target.closest('button')) send('drag');
});
document.querySelectorAll('[data-send]').forEach((b) => b.addEventListener('click', () => send(b.dataset.send)));
document.addEventListener('contextmenu', (e) => e.preventDefault());

// ---- what there is to show
const ART = new Map(info.art.map((path) => [path.replace(/^art\/|\.jpg$/g, ''), path]));
const CLIPS = new Map(info.walls.map((path) => [path.replace(/^walls\//, ''), path]));
const has = (shot) => (shot.art ? ART.has(shot.art) : CLIPS.has(shot.clip));

/** Behind the first page: quiet pictures, one after another, the camera drifting. */
const BACKDROP = [
  { art: 'vice-city-sunset', move: 'push' }, { art: 'boat-day', move: 'right' }, { art: 'ocean-view', move: 'left' },
  { art: 'hilltop-sunset', move: 'rise' }, { art: 'muscle-car-couple', move: 'push' }, { art: 'skyline-at-night', move: 'pull' },
  { art: 'gas-station', move: 'right' }, { art: 'dawn-of-the-heist', move: 'left' },
].map((s) => ({ ...s, d: 7000 })).filter(has);

/** The film, shot by shot (d: how long each is on screen, in ms). Captions are our own words. */
const FILM = [
  { art: 'vice-city-sunset', move: 'push', d: 6000, kicker: 'The State of Leonida', title: 'Vice City' },
  { art: 'muscle-car-couple', move: 'right', d: 4600 },
  { art: 'night-drive', move: 'left', d: 5000, title: 'After dark' },
  { art: 'hot-pursuit', move: 'chase', d: 6200, chase: true, kicker: 'Wanted', title: 'Hot pursuit' },
  { clip: 'gta-vi-canal-police-raid.mp4', d: 6000 },
  { art: 'bank-job', move: 'push', d: 5000, title: 'One more job' },
  { art: 'biker-standoff', move: 'right', d: 4600 },
  { clip: 'gta-vi-pier-showdown-jason-lucia.mp4', d: 6000, title: 'No way back' },
  { art: 'boat-day', move: 'rise', d: 4800 },
  { art: 'skyline-at-night', move: 'pull', d: 6400, kicker: 'Welcome to', title: 'Leonida' },
].filter(has);

// ---- the stage: two layers take turns; the new shot dissolves in over the old one
const layers = [...document.querySelectorAll('.layer')];
const caption = document.querySelector('.caption');
const CUT = 900;
let front = 0, reel = 0, timers = [];
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
const stop = () => { timers.forEach(clearTimeout); timers = []; };

function shotElement(s) {
  const shot = document.createElement('div');
  shot.className = 'shot' + (calm ? '' : ` move-${s.move || 'push'}`);
  shot.style.setProperty('--d', `${s.d + CUT}ms`);
  const inner = document.createElement('div');
  inner.className = 'shot' + (s.chase && !calm ? ' shake' : '');
  if (s.art) {
    inner.appendChild(Object.assign(new Image(), { src: ART.get(s.art), alt: '', decoding: 'async' }));
    if (s.chase) inner.insertAdjacentHTML('beforeend', '<div class="lights"><i class="red"></i><i class="blue"></i></div>');
  } else {
    const v = Object.assign(document.createElement('video'), { src: CLIPS.get(s.clip), muted: true, playsInline: true, autoplay: true, loop: true });
    v.setAttribute('muted', '');
    inner.appendChild(v);
  }
  shot.appendChild(inner);
  return shot;
}

function show(s) {
  const old = layers[front];
  const next = layers[1 - front];
  next.replaceChildren(shotElement(s));
  next.querySelector('video')?.play().catch(() => {});
  next.style.zIndex = '2';
  next.classList.add('is-on');
  front = 1 - front;
  later(() => {
    old.classList.remove('is-on');
    old.querySelector('video')?.pause();
    next.style.zIndex = '';
  }, CUT);
  document.body.classList.toggle('is-siren', Boolean(s.chase) && !calm);
  // A title card comes in after the cut and leaves before the next one.
  caption.classList.remove('is-on');
  if (s.title || s.kicker) {
    later(() => {
      caption.querySelector('.caption-kicker').textContent = s.kicker || '';
      caption.querySelector('.caption-title').textContent = s.title || '';
      caption.classList.add('is-on');
    }, CUT + 400);
    later(() => caption.classList.remove('is-on'), s.d - 500);
  }
}

/** Plays a list of shots in a loop, each for its own length; the next picture is fetched ahead. */
function roll(list, start = 0) {
  stop();
  reel += 1;
  const mine = reel;
  if (!list.length) return;
  let i = start;
  const step = () => {
    if (mine !== reel) return;
    const s = list[i % list.length];
    show(s);
    const ahead = list[(i + 1) % list.length];
    if (ahead.art) new Image().src = ART.get(ahead.art);
    i += 1;
    later(step, s.d);
  };
  step();
}

roll(BACKDROP, Math.floor(Math.random() * BACKDROP.length));

// ---- steps
const show_ = (step) => document.querySelectorAll('.step').forEach((s) => s.classList.toggle('is-on', s.id === 'step-' + step));
const film = (on) => {
  document.body.classList.toggle('is-film', on);
  document.body.classList.toggle('is-start', !on);
  $('step-work').classList.toggle('is-on', on);
};
$('version').textContent = info.version ? 'Version ' + info.version : 'GTA 6 HQ';

const TIPS = ['Unpacking Leonida…', 'Laying out Vice City…', 'Filing the Field Manual…', 'Hanging the wallpapers…', 'Folding the map…', 'Nearly there…'];
const progress = (percent) => {
  $('percent').textContent = percent + '%';
  $('bar-fill').style.width = percent + '%';
  $('tip').textContent = TIPS[Math.min(TIPS.length - 1, Math.floor(percent / (100 / TIPS.length)))];
};

const install = () => {
  progress(0);
  show_('none');
  film(true);
  roll(FILM);
  $('close').disabled = true;
  // An update keeps the last install's choices; a first install uses the tick box.
  send('install:' + (info.update ? 'u' : $('desktop').checked ? '1' : '0'));
};
$('install').addEventListener('click', install);
$('retry').addEventListener('click', install);

// Called by the program.
window.setup = {
  progress,
  done() {
    progress(100);
    $('close').disabled = false;
    // After an update the app simply reopens; a first install shows the finished page.
    if (info.update) { $('work-title').textContent = 'Updated. Opening GTA 6 HQ'; setTimeout(() => send('finish:10'), 1100); return; }
    $('work-title').textContent = 'Installed';
    setTimeout(() => { film(false); roll(BACKDROP); show_('done'); }, 900);
  },
  failed(reason) {
    $('close').disabled = false;
    $('fail-text').textContent = reason;
    film(false);
    roll(BACKDROP);
    show_('fail');
  },
};

// ---- finished: open the app and, if ticked, the Discord invite
const promo = $('promo');
const togglePromo = (e) => { e.preventDefault(); promo.setAttribute('aria-checked', promo.getAttribute('aria-checked') === 'true' ? 'false' : 'true'); };
promo.addEventListener('click', togglePromo);
promo.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') togglePromo(e); });
const finish = (openApp) => send(`finish:${openApp ? 1 : 0}${promo.getAttribute('aria-checked') === 'true' ? 1 : 0}`);
$('open').addEventListener('click', () => finish(true));
$('finish').addEventListener('click', () => finish(false));

// ---- started by the app to update itself: go straight to the film
if (info.update) {
  $('work-title').textContent = 'Updating GTA 6 HQ' + (info.version ? ' to ' + info.version : '');
  install();
}

// ---- the notice
fetch('notice.txt').then((r) => r.text()).then((text) => { $('notice').textContent = text; });
$('about-open').addEventListener('click', () => { $('about').hidden = false; $('about-close').focus(); });
$('about-close').addEventListener('click', () => { $('about').hidden = true; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('about').hidden = true; });
