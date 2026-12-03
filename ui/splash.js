// GTA 6 HQ: the start-up screens (Entry, Classic and Official) and the handover to the app.
// Part of the app's main script, split by subject. The parts share one global scope and load in this
// order (ui/index.html): core.js, splash.js, home.js, encyclopedia.js, media.js, map.js, search.js, app.js.

// ---------- splash ----------

// How long the intro runs before the app opens: the montage, the clips inside the logo, nine panels,
// then a short hold on the finished picture. Keep in step with the delays in styles.css.
// The Store edition's own intro is short; built with the GitHub edition's intro it runs the full length.
const SPLASH_MS = STORE && document.documentElement.dataset.intro !== 'game' ? 4200 : 10600;

/** The game's own start-up sequence, offered as the "Official" intro beside the classic one. */
const OFFICIAL_INTRO = '/wallpapers/gta6startup.mp4';
/** Its length if the file cannot say (16 seconds, plus a moment on the last frame). */
const OFFICIAL_MS = 16300;

/**
 * The Entry screen: Rockstar's loading screens (GTA V's above all) loop official artwork while the
 * game loads, each picture cut into slanted panels that drift apart, the logo in a corner and a
 * spinner with a line of text. Ours does the same with the 1080p loading-screen set in images/loading/
 * (the GTA VI artwork graded as one series, and the police chase with its lights on).
 */
const ENTRY_ART = ['hot-pursuit', 'boat-day', 'muscle-car-couple', 'vice-city-sunset', 'ocean-view',
  'the-duffel', 'night-drive', 'canal-police-raid', 'bank-job', 'skyline-at-night', 'pier-showdown', 'gas-station'];
/** Each picture's turn on screen; three pictures make one opening. Keep in step with styles in research.css (.entry). */
const ENTRY_SLIDE_MS = 3600;
const ENTRY_MS = ENTRY_SLIDE_MS * 3 + 400;
/** The longest the picture before can stay under a new one, should its panels never report as fully in. */
const ENTRY_HANDOVER_CAP_MS = 6000;

/** Which intro plays: the reader's choice. The Store edition and stream mode keep their own. The Entry
    screen is the default, and is shown once to readers who chose another intro before it existed. */
function introChoice() {
  if (STORE || document.documentElement.classList.contains('is-stream')) return 'classic';
  if (prefs.get('intro-entry-shown') !== '1') { prefs.set('intro-entry-shown', '1'); prefs.set('intro', 'entry'); return 'entry'; }
  const saved = prefs.get('intro');
  return saved === 'classic' || saved === 'official' || saved === 'entry' ? saved : 'entry';
}

/** Builds the Entry screen inside the splash: the artwork, cut into three drifting panels, one picture after another. */
function buildEntryScreen(splash) {
  const start = Math.floor(Math.random() * ENTRY_ART.length);
  const picks = [0, 1, 2].map((k) => ENTRY_ART[(start + k * 3) % ENTRY_ART.length]);
  const box = document.createElement('div');
  box.className = 'entry';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = `${picks.map((name, i) => `<div class="entry-slide${i % 2 ? ' is-flip' : ''}" style="--i:${i};--img:url('/images/loading/${name}.jpg')">
      <div class="entry-cut entry-cut-1"><i></i></div><div class="entry-cut entry-cut-2"><i></i></div><div class="entry-cut entry-cut-3"><i></i></div></div>`).join('')}
    <div class="entry-shade"></div>
    <img class="entry-logo" src="/images/splash/logo.webp" alt="">`;
  splash.prepend(box);
  // The first picture is on screen at once; the next two follow on the slide clock. A new picture's
  // panels arrive on top of the one before, which stays exactly as it was until they are fully in and
  // is only then taken away. Nothing here depends on a fade: on a computer that asks for less motion
  // fades are instant, and a handover built on one left the screen black between pictures.
  const slides = [...box.querySelectorAll('.entry-slide')];
  slides[0].classList.add('is-on');
  slides.slice(1).forEach((slide, k) => setTimeout(() => {
    slide.style.zIndex = String(k + 2);
    slide.classList.add('is-on');
    // The picture before goes only once every panel of this one is really opaque: checked, not timed,
    // so a slow or busy computer never shows a gap. (The cap is a safety net, not the normal path.)
    const cuts = [...slide.querySelectorAll('.entry-cut')];
    const since = performance.now();
    const check = setInterval(() => {
      const arrived = cuts.every((cut) => Number(getComputedStyle(cut).opacity) >= 0.99);
      if (!slide.isConnected || arrived || performance.now() - since > ENTRY_HANDOVER_CAP_MS) {
        clearInterval(check);
        slides[k].classList.add('is-off');
      }
    }, 80);
  }, ENTRY_SLIDE_MS * (k + 1)));
}

async function runSplash(ready, prefsReady) {
  const splash = document.getElementById('splash');
  // Already taken away (a test or an embedding page does that): there is nothing to play.
  if (!splash) { document.body.classList.remove('is-loading'); return; }
  const percent = document.getElementById('splash-percent');
  const ring = document.getElementById('splash-ring');
  const RING = 2 * Math.PI * 46; // the ring's circumference, in its own units
  const fill = (done) => { percent.textContent = `${Math.round(done * 100)}%`; ring.style.strokeDashoffset = String(RING * (1 - done)); };
  const tip = document.getElementById('splash-tip');
  const tips = ['Loading Leonida…', 'Warming up the engines…', 'Checking the Coast Guard radio…', 'Welcome to Vice City'];
  let finished = false;
  /** How long the splash takes to dissolve into the app. The stylesheet uses the same time. */
  const SPLASH_FADE_MS = 1200;
  let videos = [];
  let length = SPLASH_MS;

  // Nothing plays until the saved choice is read (a moment), so neither intro starts half way through.
  splash.classList.add('is-waiting');
  await prefsReady;
  // The web version opened at a page (a map link from the Discord assistant, say) goes straight to
  // that page: no start-up choice and no intro in front of what the link was for.
  const direct = window.GTA6HQ_WEB === true && location.hash.replace(/^#\/?/, '') !== '';
  const intro = direct ? 'none' : introChoice();

  const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter') finish(true); };
  const finish = async (skipped) => {
    if (finished) return;
    finished = true;
    window.removeEventListener('keydown', onKey);
    // Skipping shows the whole picture at once instead of leaving it half built while it fades.
    if (skipped === true) splash.classList.add('is-skipped');
    await ready;
    fill(1);
    // The splash dissolves while the app behind it eases in, instead of cutting from one to the other.
    splash.classList.add('is-done');
    document.body.classList.remove('is-loading');
    document.body.classList.add('is-arriving');
    document.dispatchEvent(new Event('app-arrived'));
    // The official intro's music fades out with the picture instead of stopping dead.
    const loud = videos.filter((video) => !video.muted);
    const fadeStart = performance.now();
    const quieten = (now) => {
      // Frame times can be a little earlier than the moment the fade began; keep within 0..1.
      const left = Math.min(1, Math.max(0, 1 - (now - fadeStart) / SPLASH_FADE_MS));
      loud.forEach((video) => { video.volume = left; });
      if (left > 0) requestAnimationFrame(quieten);
    };
    if (loud.length) requestAnimationFrame(quieten);
    setTimeout(() => { videos.forEach((video) => video.pause()); splash.remove(); document.body.classList.remove('is-arriving'); }, SPLASH_FADE_MS + 150);
  };
  if (direct) { finish(true); return; }

  if (intro === 'entry') {
    splash.classList.add('is-entry');
    buildEntryScreen(splash);
    length = ENTRY_MS;
  } else if (intro === 'official') {
    // The whole picture, never cropped: letterboxed on a window that is not 16:9.
    splash.classList.add('is-official');
    const box = document.createElement('div');
    box.className = 'splash-official';
    box.setAttribute('aria-hidden', 'true');
    const video = document.createElement('video');
    video.src = OFFICIAL_INTRO;
    video.playsInline = true;
    video.preload = 'auto';
    box.append(video);
    splash.prepend(box);
    videos = [video];
    length = OFFICIAL_MS;
    video.addEventListener('loadedmetadata', () => { if (video.duration > 1) length = video.duration * 1000 + 300; });
    video.addEventListener('ended', () => finish());
    // If the file is missing the classic intro plays instead, so the app still opens the same way.
    video.addEventListener('error', () => {
      box.remove();
      splash.classList.remove('is-official');
      videos = [...splash.querySelectorAll(':scope .splash-montage')];
      videos.forEach((v) => v.play().catch(() => {}));
      length = SPLASH_MS;
    });
    // With sound where the window allows it; muted where it does not, rather than not at all.
    video.play().catch(() => { video.muted = true; video.play().catch(() => {}); });
  } else {
    // The montage plays in two layers at once (see styles.css). Without it the logo still fades in on
    // time: the clips are an extra, not a requirement.
    videos = [...splash.querySelectorAll('.splash-montage')];
    videos.forEach((video) => {
      video.addEventListener('error', () => video.parentElement.remove());
      video.play().catch(() => {});
    });
  }
  splash.classList.remove('is-waiting');

  // The percentage follows the intro's own clock, counted every frame so it climbs smoothly.
  const started = performance.now();
  const everyFrame = (now) => {
    if (finished) return;
    const done = Math.min(1, (now - started) / length);
    fill(done);
    tip.textContent = tips[Math.min(tips.length - 1, Math.floor(done * tips.length))];
    if (done >= 1) finish(); else requestAnimationFrame(everyFrame);
  };
  requestAnimationFrame(everyFrame);
  // A window that is not being drawn gets no frames; the timer still ends the intro.
  const backstop = () => { if (finished) return; if (performance.now() - started >= length) finish(); else setTimeout(backstop, 500); };
  setTimeout(backstop, SPLASH_MS + 500);
  document.getElementById('splash-skip').addEventListener('click', () => finish(true));
  // Stays attached until the splash ends, so pressing some other key first
  // does not disable Enter and Esc.
  window.addEventListener('keydown', onKey);
}
