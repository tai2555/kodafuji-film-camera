import { FILM_PROFILES, getFilmById } from './films.js';
import { LENS_PROFILES, getLensById } from './lenses.js';
import { FilmWebGLEngine, exportGradedPhoto, formatDateStamp } from './webglEngine.js';
import {
  loadRecipes,
  saveRecipe,
  deleteRecipe,
  loadSettings,
  saveSettings,
  savePhotoToRoll,
  loadRollPhotos,
  deletePhotoFromRoll
} from './storage.js';
import { createDemoSceneCanvas } from './demoScenes.js';

const ASPECT_LIST = ['3:4', '2:3', '4:5', '1:1', '16:9'];
const FRAME_LIST = [
  { id: 'none', label: 'FULL' },
  { id: 'white', label: 'WHITE' },
  { id: 'film35', label: '35MM' }
];
const DATE_LIST = [
  { id: 'now', label: "'26" },
  { id: '98', label: "'98" },
  { id: 'off', label: 'NO DATE' }
];
const DEMO_SCENES = [
  { id: 'golden-street', label: 'Phố nắng chiều' },
  { id: 'neon-night', label: 'Đêm Neon 500T' },
  { id: 'portrait-studio', label: 'Chân dung & Bảng màu' }
];

const DEFAULT_ADJ = {
  ev: 0,
  warmth: 0,
  tint: 0,
  contrast: 0,
  saturation: 0,
  grainScale: 1.0,
  halationOverride: null,
  halationRadius: 1.0,
  halationStyle: 'red',
  bloomOverride: null,
  lightLeak: 0,
  vignetteOverride: null,
  fade: 0
};

const saved = loadSettings();

const state = {
  filmId: saved.filmId || 'fuji-classic-chrome',
  lensId: saved.lensId || 'std-35',
  brandTab: 'all',
  aspectRatio: saved.aspectRatio || '3:4',
  frameStyle: saved.frameStyle || 'none',
  dateStamp: saved.dateStamp || 'now',
  gridOn: Boolean(saved.gridOn),
  zoom: 1.0,
  facingMode: 'environment',
  sourceMode: 'demo', // 'camera' | 'demo' | 'import'
  demoSceneIdx: 0,
  demoCanvas: null,
  importedImage: null,
  stream: null,
  bypassOriginal: false,
  adjustments: { ...DEFAULT_ADJ },
  recipes: loadRecipes(),
  rollPhotos: [],
  activeLightboxId: null
};

// DOM References
const $ = (id) => document.getElementById(id);
const videoEl = $('cameraVideo');
const glCanvas = $('glCanvas');
const viewfinderBox = $('viewfinderBox');
const gridOverlay = $('gridOverlay');
const dateStampPreview = $('dateStampPreview');
const hudFilmBadge = $('hudFilmBadge');
const hudModeBadge = $('hudModeBadge');
const originalBadge = $('originalBadge');
const focusReticle = $('focusReticle');
const shutterFlash = $('shutterFlash');
const filmStrip = $('filmStrip');
const filmDescHint = $('filmDescHint');
const btnAspect = $('btnAspect');
const btnFrame = $('btnFrame');
const btnDate = $('btnDate');
const btnGrid = $('btnGrid');
const btnToggleCamera = $('btnToggleCamera');
const lblCameraToggle = $('lblCameraToggle');
const btnDemoCycle = $('btnDemoCycle');
const btnExitImport = $('btnExitImport');
const fileImportInput = $('fileImportInput');
const btnShutter = $('btnShutter');
const btnFlipCamera = $('btnFlipCamera');
const btnGallery = $('btnGallery');
const lastThumbImg = $('lastThumbImg');
const rollCountBadge = $('rollCountBadge');
const toastEl = $('toast');

// WebGL Engine
let engine = null;
let rafId = null;
let frameCounter = 0;
let toastTimer = null;

// Mechanical Shutter Sound (synthesized via Web Audio API, zero external assets)
function playShutterSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const bufferSize = ctx.sampleRate * 0.045;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.exp(-i / (bufferSize * 0.22));
      data[i] = (Math.random() * 2 - 1) * env * 0.45;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;

    noise.connect(filter);
    filter.connect(ctx.destination);
    noise.start();
    setTimeout(() => ctx.close(), 120);
  } catch {
    // ignore audio block
  }
}

function showToast(msg, duration = 2200) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), duration);
}

// ==================== INITIALIZATION ====================
async function init() {
  try {
    engine = new FilmWebGLEngine(glCanvas);
  } catch (err) {
    showToast(err.message, 5000);
    return;
  }

  state.demoCanvas = createDemoSceneCanvas(DEMO_SCENES[state.demoSceneIdx].id);
  syncCanvasSize();
  updateTopBarUI();
  renderFilmStrip();
  renderLensGrid();
  updateLensUI();
  syncLabSlidersFromFilm();

  state.rollPhotos = await loadRollPhotos();
  updateGalleryThumb();

  bindEvents();
  registerServiceWorker();

  // Start render loop
  const loop = () => {
    renderFrame();
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);

  // Auto-request camera on iPhone / mobile devices (if in secure context)
  const isTouchMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  if (isTouchMobile && navigator.mediaDevices && window.isSecureContext) {
    startCamera();
  }
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

function syncCanvasSize() {
  const rect = viewfinderBox.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(300, Math.round(rect.width * dpr));
  const h = Math.max(300, Math.round(rect.height * dpr));
  if (glCanvas.width !== w || glCanvas.height !== h) {
    glCanvas.width = w;
    glCanvas.height = h;
  }
}

function getActiveSource() {
  if (state.sourceMode === 'import' && state.importedImage) {
    return {
      el: state.importedImage,
      w: state.importedImage.naturalWidth || state.importedImage.width,
      h: state.importedImage.naturalHeight || state.importedImage.height,
      mirror: false
    };
  }
  if (state.sourceMode === 'camera' && videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
    return {
      el: videoEl,
      w: videoEl.videoWidth,
      h: videoEl.videoHeight,
      mirror: state.facingMode === 'user'
    };
  }
  return {
    el: state.demoCanvas,
    w: state.demoCanvas.width,
    h: state.demoCanvas.height,
    mirror: false
  };
}

function renderFrame() {
  if (!engine) return;
  syncCanvasSize();
  const src = getActiveSource();
  const film = getFilmById(state.filmId);
  const lens = getLensById(state.lensId);
  frameCounter += 1;

  // Animate film grain gently on live camera, static subtle seed on imported photo
  const timeSeed = state.sourceMode === 'camera' ? (frameCounter % 240) * 0.13 : 4.2;

  engine.render(src.el, src.w, src.h, film.params, state.adjustments, {
    zoom: state.zoom,
    mirror: src.mirror,
    bypass: state.bypassOriginal,
    time: timeSeed,
    grainResolutionScale: 1.0,
    lensOptics: lens.optics
  });
}

// ==================== CAMERA CONTROL ====================
async function startCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast('Trình duyệt cần HTTPS để bật Camera. Đang dùng chế độ mẫu.', 3200);
    return;
  }

  stopCameraStream();

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: state.facingMode },
        width: { ideal: 1920 },
        height: { ideal: 1440 }
      }
    });
    state.stream = stream;
    videoEl.srcObject = stream;
    await videoEl.play();
    state.sourceMode = 'camera';
    updateSourceUI();
    showToast(state.facingMode === 'user' ? 'Đã bật Camera trước' : 'Đã bật Camera sau');
  } catch (err) {
    console.warn('Camera start failed:', err);
    state.sourceMode = 'demo';
    updateSourceUI();
    showToast('Không thể mở Camera (chưa cấp quyền hoặc không có webcam). Đang dùng cảnh mẫu.', 3200);
  }
}

function stopCameraStream() {
  if (state.stream) {
    state.stream.getTracks().forEach((t) => t.stop());
    state.stream = null;
  }
  videoEl.srcObject = null;
}

function updateSourceUI() {
  const isLive = state.sourceMode === 'camera';
  const isImport = state.sourceMode === 'import';

  btnToggleCamera.classList.toggle('live-on', isLive);
  lblCameraToggle.textContent = isLive ? 'Tắt Cam' : 'Bật Camera';
  btnDemoCycle.classList.toggle('hidden', isLive || isImport);
  btnExitImport.classList.toggle('hidden', !isImport);

  if (isLive) {
    hudModeBadge.textContent = state.facingMode === 'user' ? 'LIVE · FRONT' : 'LIVE · BACK';
  } else if (isImport) {
    hudModeBadge.textContent = 'PHOTO LAB';
  } else {
    hudModeBadge.textContent = 'DEMO';
  }
}

// ==================== FILM STRIP & RECIPES ====================
function renderFilmStrip() {
  filmStrip.innerHTML = '';

  if (state.brandTab === 'recipes') {
    if (!state.recipes.length) {
      const empty = document.createElement('div');
      empty.style.cssText = 'color:#71717a;font-size:12px;padding:16px 8px;';
      empty.textContent = 'Chưa có Recipe nào. Mở "Chỉnh Lab" → "Lưu Recipe" để tạo công thức riêng!';
      filmStrip.appendChild(empty);
      return;
    }

    state.recipes.forEach((rec) => {
      const baseFilm = getFilmById(rec.filmId);
      const card = document.createElement('button');
      card.className = 'film-card';
      card.style.setProperty('--card-accent', baseFilm.canisterAccent);
      card.innerHTML = `
        <div class="film-canister">
          <span class="film-code">${baseFilm.shortCode}</span>
          <span class="film-iso">REC</span>
        </div>
        <span class="film-name">${escapeHtml(rec.name)}</span>
        <span class="film-brand-tag">${baseFilm.name}</span>
      `;
      const delBtn = document.createElement('span');
      delBtn.className = 'recipe-del';
      delBtn.textContent = '✕';
      delBtn.title = 'Xóa recipe';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.recipes = deleteRecipe(rec.id);
        renderFilmStrip();
        showToast('Đã xóa Recipe');
      });
      card.appendChild(delBtn);

      card.addEventListener('click', () => {
        state.filmId = rec.filmId;
        if (rec.lensId) {
          state.lensId = rec.lensId;
          updateLensUI();
          renderLensGrid();
        }
        state.adjustments = { ...DEFAULT_ADJ, ...rec.adjustments };
        updateFilmHUD();
        syncLabSlidersFromState();
        showToast(`Đã áp dụng Recipe: ${rec.name}`);
      });
      filmStrip.appendChild(card);
    });
    return;
  }

  const list = FILM_PROFILES.filter(
    (f) => state.brandTab === 'all' || f.brand === state.brandTab
  );

  list.forEach((film) => {
    const card = document.createElement('button');
    card.className = 'film-card' + (film.id === state.filmId ? ' active' : '');
    card.style.setProperty('--card-accent', film.canisterAccent);
    card.setAttribute('role', 'option');
    card.setAttribute('aria-selected', String(film.id === state.filmId));
    const brandLabel = film.brand === 'fuji' ? 'FUJIFILM' : film.brand === 'kodak' ? 'KODAK' : 'HOLLYWOOD';
    card.innerHTML = `
      <div class="film-canister">
        <span class="film-code">${film.shortCode}</span>
        <span class="film-iso">${film.iso}</span>
      </div>
      <span class="film-name">${film.name}</span>
      <span class="film-brand-tag">${brandLabel}</span>
    `;

    card.addEventListener('click', () => {
      selectFilm(film.id);
    });

    filmStrip.appendChild(card);
  });

  updateFilmHUD();
}

function selectFilm(id) {
  state.filmId = id;
  // Reset per-film overrides when switching stock
  state.adjustments.halationOverride = null;
  state.adjustments.bloomOverride = null;
  state.adjustments.vignetteOverride = null;
  saveSettings({ filmId: id });

  renderFilmStrip();
  syncLabSlidersFromFilm();

  const film = getFilmById(id);
  filmDescHint.textContent = film.description;
  if (navigator.vibrate) navigator.vibrate(8);
}

function updateFilmHUD() {
  const film = getFilmById(state.filmId);
  const lens = getLensById(state.lensId);
  const prefix = film.brand === 'fuji' ? 'FUJI' : film.brand === 'kodak' ? 'KODAK' : 'CINE';
  const lensSuffix = lens.id !== 'std-35' ? ` · ${lens.shortName}` : '';
  hudFilmBadge.textContent = `${prefix} · ${film.name.toUpperCase()}${lensSuffix}`;
  $('labFilmSubtitle').textContent = `${film.name} · ${lens.name} (${film.category})`;
  filmDescHint.textContent = film.description;
}

function renderLensGrid() {
  const grid = $('lensGrid');
  if (!grid) return;
  grid.innerHTML = '';
  LENS_PROFILES.forEach((lens) => {
    const card = document.createElement('button');
    card.className = 'lens-card' + (lens.id === state.lensId ? ' active' : '');
    card.style.setProperty('--lens-accent', lens.accent);
    card.innerHTML = `
      <div class="lens-top">
        <span class="lens-brand">${lens.brand}</span>
        <span class="lens-focal">${lens.focal}</span>
      </div>
      <div class="lens-name">${lens.name}</div>
      <div class="lens-desc">${lens.description}</div>
    `;
    card.addEventListener('click', () => {
      state.lensId = lens.id;
      saveSettings({ lensId: lens.id });
      updateLensUI();
      renderLensGrid();
      updateFilmHUD();
      showToast(`Đã lắp ống kính: ${lens.name}`);
      if (navigator.vibrate) navigator.vibrate(8);
    });
    grid.appendChild(card);
  });
}

function updateLensUI() {
  const lens = getLensById(state.lensId);
  const lbl = $('lblActiveLens');
  if (lbl) lbl.textContent = lens.shortName;
  const sub = $('lensSubtitle');
  if (sub) sub.textContent = `Đang gắn: ${lens.name} (${lens.focal})`;
}

// ==================== TOP BAR & LAB SLIDERS ====================
function updateTopBarUI() {
  btnAspect.textContent = state.aspectRatio;
  viewfinderBox.className = 'viewfinder-box ratio-' + state.aspectRatio.replace(':', '-');

  const frameObj = FRAME_LIST.find((f) => f.id === state.frameStyle) || FRAME_LIST[0];
  btnFrame.textContent = frameObj.label;
  btnFrame.classList.toggle('active', state.frameStyle !== 'none');

  const dateObj = DATE_LIST.find((d) => d.id === state.dateStamp) || DATE_LIST[0];
  btnDate.textContent = dateObj.label;
  btnDate.classList.toggle('active', state.dateStamp !== 'off');

  const stampText = formatDateStamp(state.dateStamp);
  dateStampPreview.textContent = stampText;
  dateStampPreview.classList.toggle('hidden', !stampText);

  btnGrid.classList.toggle('active', state.gridOn);
  gridOverlay.classList.toggle('hidden', !state.gridOn);

  saveSettings({
    aspectRatio: state.aspectRatio,
    frameStyle: state.frameStyle,
    dateStamp: state.dateStamp,
    gridOn: state.gridOn
  });

  requestAnimationFrame(syncCanvasSize);
}

function syncLabSlidersFromFilm() {
  const film = getFilmById(state.filmId);
  $('slHalation').value = state.adjustments.halationOverride ?? film.params.halation;
  $('slBloom').value = state.adjustments.bloomOverride ?? (film.params.bloom || 0.08);
  $('slVignette').value = state.adjustments.vignetteOverride ?? film.params.vignette;
  syncLabSlidersFromState();
}

function syncLabSlidersFromState() {
  const film = getFilmById(state.filmId);
  const a = state.adjustments;
  $('slEv').value = a.ev;
  $('valEv').textContent = (a.ev >= 0 ? '+' : '') + a.ev.toFixed(2);

  $('slWarmth').value = a.warmth;
  $('valWarmth').textContent = Math.round(a.warmth * 100);

  $('slTint').value = a.tint;
  $('valTint').textContent = Math.round(a.tint * 100);

  $('slContrast').value = a.contrast;
  $('valContrast').textContent = Math.round(a.contrast * 100);

  $('slGrain').value = a.grainScale;
  $('valGrain').textContent = Math.round(a.grainScale * 100) + '%';

  const hal = a.halationOverride ?? film.params.halation;
  $('slHalation').value = hal;
  $('valHalation').textContent = Math.round(hal * 100) + '%';

  $('slHalRadius').value = a.halationRadius ?? 1.0;
  $('valHalRadius').textContent = (a.halationRadius ?? 1.0).toFixed(2) + '×';

  const bloom = a.bloomOverride ?? (film.params.bloom || 0.08);
  $('slBloom').value = bloom;
  $('valBloom').textContent = Math.round(bloom * 100) + '%';

  $('slLightLeak').value = a.lightLeak || 0;
  $('valLightLeak').textContent = Math.round((a.lightLeak || 0) * 100) + '%';

  $('slFade').value = a.fade;
  $('valFade').textContent = Math.round(a.fade * 1000);

  const vig = a.vignetteOverride ?? film.params.vignette;
  $('slVignette').value = vig;
  $('valVignette').textContent = Math.round(vig * 100) + '%';

  document.querySelectorAll('#halationStylePills .style-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.halstyle === (a.halationStyle || 'red'));
  });
}

// ==================== CAPTURE & EXPORT ====================
async function capturePhoto() {
  shutterFlash.classList.add('flash');
  playShutterSound();
  if (navigator.vibrate) navigator.vibrate(15);
  setTimeout(() => shutterFlash.classList.remove('flash'), 120);

  const src = getActiveSource();
  const film = getFilmById(state.filmId);
  const lens = getLensById(state.lensId);

  try {
    const outCanvas = exportGradedPhoto({
      source: src.el,
      sourceW: src.w,
      sourceH: src.h,
      film,
      lens,
      adjustments: state.adjustments,
      aspectRatio: state.aspectRatio,
      zoom: state.zoom,
      mirror: src.mirror,
      dateStamp: state.dateStamp,
      frameStyle: state.frameStyle,
      frameNumber: (state.rollPhotos.length % 36) + 1
    });

    const dataUrl = outCanvas.toDataURL('image/jpeg', 0.94);
    const record = {
      id: 'kf-' + Date.now(),
      createdAt: Date.now(),
      filmName: film.name,
      edgeCode: film.edgeCode,
      aspectRatio: state.aspectRatio,
      dataUrl
    };

    await savePhotoToRoll(record);
    state.rollPhotos.unshift(record);
    updateGalleryThumb();
    showToast(`Đã chụp · ${film.name}`);
  } catch (err) {
    console.error(err);
    showToast('Có lỗi khi xử lý ảnh chụp.');
  }
}

function updateGalleryThumb() {
  rollCountBadge.textContent = String(state.rollPhotos.length);
  if (state.rollPhotos.length > 0) {
    lastThumbImg.src = state.rollPhotos[0].dataUrl;
    lastThumbImg.classList.remove('hidden');
  } else {
    lastThumbImg.classList.add('hidden');
  }
}

function renderGalleryGrid() {
  const grid = $('galleryGrid');
  const empty = $('galleryEmpty');
  grid.innerHTML = '';

  if (!state.rollPhotos.length) {
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  state.rollPhotos.forEach((photo) => {
    const item = document.createElement('button');
    item.className = 'gallery-item';
    item.innerHTML = `
      <img src="${photo.dataUrl}" alt="${escapeHtml(photo.filmName)}" loading="lazy" />
      <span>${escapeHtml(photo.filmName)}</span>
    `;
    item.addEventListener('click', () => openLightbox(photo));
    grid.appendChild(item);
  });
}

function openLightbox(photo) {
  state.activeLightboxId = photo.id;
  $('lightboxImg').src = photo.dataUrl;
  $('lightboxMeta').textContent = `${photo.edgeCode} · ${photo.aspectRatio}`;
  $('photoLightbox').classList.remove('hidden');
}

async function shareOrDownloadPhoto(photo) {
  const filename = `KodaFuji_${photo.filmName.replace(/\s+/g, '_')}_${photo.id}.jpg`;

  // Prefer native iOS Share Sheet so users can tap "Save Image" straight into Apple Photos
  if (navigator.share && navigator.canShare) {
    try {
      const res = await fetch(photo.dataUrl);
      const blob = await res.blob();
      const file = new File([blob], filename, { type: 'image/jpeg' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `KodaFuji · ${photo.filmName}`
        });
        return;
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }

  // Fallback direct download (Desktop / browsers without file share)
  const link = document.createElement('a');
  link.href = photo.dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  showToast('Đã tải ảnh JPEG chất lượng cao!');
}

// ==================== EVENTS ====================
function bindEvents() {
  // Desktop iPhone Screen Sync Switcher
  document.querySelectorAll('.sim-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.sim-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const stage = $('phoneStage');
      stage.className = 'phone-stage device-' + btn.dataset.device;
      requestAnimationFrame(syncCanvasSize);
    });
  });

  // Top Bar Controls
  btnAspect.addEventListener('click', () => {
    const idx = (ASPECT_LIST.indexOf(state.aspectRatio) + 1) % ASPECT_LIST.length;
    state.aspectRatio = ASPECT_LIST[idx];
    updateTopBarUI();
  });

  btnFrame.addEventListener('click', () => {
    const idx = (FRAME_LIST.findIndex((f) => f.id === state.frameStyle) + 1) % FRAME_LIST.length;
    state.frameStyle = FRAME_LIST[idx].id;
    updateTopBarUI();
    showToast(`Khung viền: ${FRAME_LIST[idx].label}`);
  });

  btnDate.addEventListener('click', () => {
    const idx = (DATE_LIST.findIndex((d) => d.id === state.dateStamp) + 1) % DATE_LIST.length;
    state.dateStamp = DATE_LIST[idx].id;
    updateTopBarUI();
  });

  btnGrid.addEventListener('click', () => {
    state.gridOn = !state.gridOn;
    updateTopBarUI();
  });

  $('btnInstallGuide').addEventListener('click', () => {
    $('installModal').classList.remove('hidden');
  });

  // Viewfinder Tap-to-Focus & Press-and-Hold Before/After
  let holdTimer = null;
  const startHold = (e) => {
    if (e.target.closest('button')) return;
    const rect = viewfinderBox.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;

    // Show focus reticle
    focusReticle.style.left = `${clientX - rect.left}px`;
    focusReticle.style.top = `${clientY - rect.top}px`;
    focusReticle.classList.remove('hidden');
    clearTimeout(focusReticle._t);
    focusReticle._t = setTimeout(() => focusReticle.classList.add('hidden'), 900);

    holdTimer = setTimeout(() => {
      state.bypassOriginal = true;
      originalBadge.classList.remove('hidden');
    }, 220);
  };

  const endHold = () => {
    clearTimeout(holdTimer);
    if (state.bypassOriginal) {
      state.bypassOriginal = false;
      originalBadge.classList.add('hidden');
    }
  };

  viewfinderBox.addEventListener('mousedown', startHold);
  viewfinderBox.addEventListener('touchstart', startHold, { passive: true });
  window.addEventListener('mouseup', endHold);
  window.addEventListener('touchend', endHold);

  // Zoom Pills
  document.querySelectorAll('.zoom-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      document.querySelectorAll('.zoom-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.zoom = parseFloat(btn.dataset.zoom);
    });
  });

  // Camera Toggle & Demo Scene Cycle
  btnToggleCamera.addEventListener('click', (e) => {
    e.stopPropagation();
    if (state.sourceMode === 'camera') {
      stopCameraStream();
      state.sourceMode = 'demo';
      updateSourceUI();
      showToast('Đã chuyển sang cảnh mẫu');
    } else {
      startCamera();
    }
  });

  btnDemoCycle.addEventListener('click', (e) => {
    e.stopPropagation();
    state.demoSceneIdx = (state.demoSceneIdx + 1) % DEMO_SCENES.length;
    const scene = DEMO_SCENES[state.demoSceneIdx];
    state.demoCanvas = createDemoSceneCanvas(scene.id);
    showToast(`Cảnh mẫu: ${scene.label}`);
  });

  // Brand Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.brandTab = btn.dataset.brand;
      renderFilmStrip();
    });
  });

  // Photo Import (Photo Lab)
  fileImportInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      state.importedImage = img;
      state.sourceMode = 'import';
      updateSourceUI();
      showToast('Đã nhập ảnh vào Photo Lab. Chọn màu và bấm nút chụp để xuất!');
      URL.revokeObjectURL(url);
    };
    img.src = url;
    fileImportInput.value = '';
  });

  btnExitImport.addEventListener('click', () => {
    state.importedImage = null;
    state.sourceMode = state.stream ? 'camera' : 'demo';
    updateSourceUI();
  });

  // Shutter & Flip Camera
  btnShutter.addEventListener('click', capturePhoto);

  btnFlipCamera.addEventListener('click', () => {
    state.facingMode = state.facingMode === 'environment' ? 'user' : 'environment';
    if (state.sourceMode === 'camera') {
      startCamera();
    } else {
      showToast('Bật Camera để đổi ống kính trước/sau');
    }
  });

  // Lens Sheet & Lab Sheet Open & Sliders
  $('btnOpenLens').addEventListener('click', () => {
    renderLensGrid();
    $('lensSheet').classList.remove('hidden');
  });

  $('btnOpenLab').addEventListener('click', () => {
    syncLabSlidersFromState();
    $('labSheet').classList.remove('hidden');
  });

  document.querySelectorAll('#halationStylePills .style-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.adjustments.halationStyle = btn.dataset.halstyle;
      syncLabSlidersFromState();
    });
  });

  $('slEv').addEventListener('input', (e) => {
    state.adjustments.ev = parseFloat(e.target.value);
    syncLabSlidersFromState();
  });
  $('slWarmth').addEventListener('input', (e) => {
    state.adjustments.warmth = parseFloat(e.target.value);
    syncLabSlidersFromState();
  });
  $('slTint').addEventListener('input', (e) => {
    state.adjustments.tint = parseFloat(e.target.value);
    syncLabSlidersFromState();
  });
  $('slContrast').addEventListener('input', (e) => {
    state.adjustments.contrast = parseFloat(e.target.value);
    syncLabSlidersFromState();
  });
  $('slGrain').addEventListener('input', (e) => {
    state.adjustments.grainScale = parseFloat(e.target.value);
    syncLabSlidersFromState();
  });
  $('slHalation').addEventListener('input', (e) => {
    state.adjustments.halationOverride = parseFloat(e.target.value);
    syncLabSlidersFromState();
  });
  $('slHalRadius').addEventListener('input', (e) => {
    state.adjustments.halationRadius = parseFloat(e.target.value);
    syncLabSlidersFromState();
  });
  $('slBloom').addEventListener('input', (e) => {
    state.adjustments.bloomOverride = parseFloat(e.target.value);
    syncLabSlidersFromState();
  });
  $('slLightLeak').addEventListener('input', (e) => {
    state.adjustments.lightLeak = parseFloat(e.target.value);
    syncLabSlidersFromState();
  });
  $('slFade').addEventListener('input', (e) => {
    state.adjustments.fade = parseFloat(e.target.value);
    syncLabSlidersFromState();
  });
  $('slVignette').addEventListener('input', (e) => {
    state.adjustments.vignetteOverride = parseFloat(e.target.value);
    syncLabSlidersFromState();
  });

  $('btnResetLab').addEventListener('click', () => {
    state.adjustments = { ...DEFAULT_ADJ };
    syncLabSlidersFromFilm();
    showToast('Đã đặt lại thông số gốc của cuộn phim');
  });

  $('btnSaveRecipe').addEventListener('click', () => {
    const film = getFilmById(state.filmId);
    const defaultName = `${film.shortCode} Custom`;
    const name = prompt('Đặt tên cho Film Recipe của bạn:', defaultName);
    if (!name || !name.trim()) return;
    saveRecipe({
      name: name.trim(),
      filmId: state.filmId,
      lensId: state.lensId,
      adjustments: { ...state.adjustments }
    });
    state.recipes = loadRecipes();
    showToast(`Đã lưu Recipe "${name.trim()}"`);
    if (state.brandTab === 'recipes') renderFilmStrip();
  });

  // Gallery & Lightbox
  btnGallery.addEventListener('click', () => {
    renderGalleryGrid();
    $('galleryModal').classList.remove('hidden');
  });

  $('btnSharePhoto').addEventListener('click', () => {
    const photo = state.rollPhotos.find((p) => p.id === state.activeLightboxId);
    if (photo) shareOrDownloadPhoto(photo);
  });

  $('btnDeletePhoto').addEventListener('click', async () => {
    if (!state.activeLightboxId) return;
    await deletePhotoFromRoll(state.activeLightboxId);
    state.rollPhotos = state.rollPhotos.filter((p) => p.id !== state.activeLightboxId);
    $('photoLightbox').classList.add('hidden');
    updateGalleryThumb();
    renderGalleryGrid();
    showToast('Đã xóa ảnh khỏi cuộn phim');
  });

  // Close Sheets & Modals
  document.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', () => {
      $(el.dataset.close).classList.add('hidden');
    });
  });

  window.addEventListener('resize', () => requestAnimationFrame(syncCanvasSize));
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[m]));
}

init();
