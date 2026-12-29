/**
 * Generates rich, photographic test scenes on an offscreen canvas so users
 * without a webcam (or testing on Windows before deploying to iPhone) can
 * immediately preview how Fuji & Kodak stocks affect skin tones, sky blues,
 * foliage greens, tungsten neon highlights (halation), and deep shadows.
 */
export function createDemoSceneCanvas(sceneType = 'golden-street', width = 960, height = 1280) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (sceneType === 'neon-night') {
    drawNeonNightScene(ctx, width, height);
  } else if (sceneType === 'portrait-studio') {
    drawPortraitPaletteScene(ctx, width, height);
  } else {
    drawGoldenStreetScene(ctx, width, height);
  }

  return canvas;
}

function drawGoldenStreetScene(ctx, w, h) {
  // Deep sky gradient (tests Classic Chrome teal vs Velvia blue vs Gold warmth)
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.58);
  sky.addColorStop(0, '#1e4e8c');
  sky.addColorStop(0.45, '#5992c7');
  sky.addColorStop(0.8, '#e8b684');
  sky.addColorStop(1, '#f7d6a6');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Bright sun disc (triggers Halation & Highlight Roll-off)
  const sunX = w * 0.72;
  const sunY = h * 0.28;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, w * 0.36);
  sunGlow.addColorStop(0, 'rgba(255, 253, 245, 1)');
  sunGlow.addColorStop(0.18, 'rgba(255, 236, 190, 0.92)');
  sunGlow.addColorStop(0.48, 'rgba(255, 185, 110, 0.35)');
  sunGlow.addColorStop(1, 'rgba(255, 170, 90, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, h);

  // Soft sunlit clouds
  ctx.fillStyle = 'rgba(255, 246, 234, 0.72)';
  for (const [cx, cy, rx, ry] of [
    [w * 0.24, h * 0.2, w * 0.22, h * 0.04],
    [w * 0.36, h * 0.22, w * 0.16, h * 0.032],
    [w * 0.78, h * 0.15, w * 0.18, h * 0.03]
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant coastal hills
  ctx.fillStyle = '#3b5668';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.54);
  ctx.quadraticCurveTo(w * 0.25, h * 0.42, w * 0.55, h * 0.5);
  ctx.quadraticCurveTo(w * 0.82, h * 0.45, w, h * 0.52);
  ctx.lineTo(w, h * 0.7);
  ctx.lineTo(0, h * 0.7);
  ctx.closePath();
  ctx.fill();

  // Warm terracotta Japanese/Mediterranean street buildings (left)
  ctx.fillStyle = '#b9583c';
  ctx.fillRect(0, h * 0.46, w * 0.34, h * 0.34);
  ctx.fillStyle = '#8b3a28';
  ctx.fillRect(w * 0.27, h * 0.46, w * 0.07, h * 0.34);

  // Cream facade (right)
  ctx.fillStyle = '#e7d7bf';
  ctx.fillRect(w * 0.68, h * 0.48, w * 0.32, h * 0.32);
  ctx.fillStyle = '#c5b092';
  ctx.fillRect(w * 0.68, h * 0.48, w * 0.05, h * 0.32);

  // Windows with bright reflections
  ctx.fillStyle = '#253240';
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      ctx.fillRect(w * 0.05 + col * w * 0.11, h * 0.52 + row * h * 0.1, w * 0.075, h * 0.065);
    }
  }
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(w * 0.76, h * 0.54, w * 0.09, h * 0.08);
  ctx.fillRect(w * 0.88, h * 0.54, w * 0.08, h * 0.08);

  // Lush foliage trees (tests Fuji Classic Neg deep greens vs Superia greens)
  const drawFoliage = (cx, cy, r, c1, c2) => {
    const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  };
  drawFoliage(w * 0.14, h * 0.72, w * 0.18, '#558b4e', '#1c3b22');
  drawFoliage(w * 0.28, h * 0.75, w * 0.13, '#6da353', '#234729');
  drawFoliage(w * 0.85, h * 0.74, w * 0.16, '#4d7f46', '#18331e');

  // Asphalt street with long golden shadows
  const road = ctx.createLinearGradient(0, h * 0.72, 0, h);
  road.addColorStop(0, '#3a3b42');
  road.addColorStop(0.5, '#27292e');
  road.addColorStop(1, '#16171a');
  ctx.fillStyle = road;
  ctx.fillRect(0, h * 0.74, w, h * 0.26);

  // Warm sunlit pavement patch
  ctx.fillStyle = 'rgba(244, 189, 122, 0.26)';
  ctx.beginPath();
  ctx.moveTo(w * 0.38, h * 0.74);
  ctx.lineTo(w * 0.68, h * 0.74);
  ctx.lineTo(w * 0.82, h);
  ctx.lineTo(w * 0.22, h);
  ctx.closePath();
  ctx.fill();

  // Vintage red scooter / car accent (tests Ektar & Classic Neg reds)
  ctx.fillStyle = '#c8332b';
  ctx.beginPath();
  ctx.roundRect(w * 0.42, h * 0.71, w * 0.18, h * 0.08, 16);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(w * 0.57, h * 0.745, w * 0.018, 0, Math.PI * 2);
  ctx.fill();
}

function drawNeonNightScene(ctx, w, h) {
  // Deep Tokyo night sky (ideal for Kodak Vision3 500T halation & shadow tones)
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#070b14');
  bg.addColorStop(0.55, '#101828');
  bg.addColorStop(1, '#090b10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // City silhouettes
  ctx.fillStyle = '#111622';
  ctx.fillRect(0, h * 0.22, w * 0.36, h * 0.56);
  ctx.fillRect(w * 0.64, h * 0.16, w * 0.36, h * 0.62);

  // Bright tungsten & neon signs (triggers strong red-orange halation!)
  const signs = [
    { x: w * 0.12, y: h * 0.3, bw: w * 0.16, bh: h * 0.2, color: '#ff3b30', glow: '#ff6b57' },
    { x: w * 0.7, y: h * 0.28, bw: w * 0.18, bh: h * 0.14, color: '#38bdf8', glow: '#7dd3fc' },
    { x: w * 0.72, y: h * 0.48, bw: w * 0.14, bh: h * 0.11, color: '#fbbf24', glow: '#fef08a' }
  ];

  for (const s of signs) {
    const g = ctx.createRadialGradient(
      s.x + s.bw / 2,
      s.y + s.bh / 2,
      10,
      s.x + s.bw / 2,
      s.y + s.bh / 2,
      w * 0.28
    );
    g.addColorStop(0, s.glow);
    g.addColorStop(0.4, s.color + '66');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(s.x - w * 0.2, s.y - w * 0.2, s.bw + w * 0.4, s.bh + w * 0.4);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(s.x, s.y, s.bw, s.bh, 12);
    ctx.fill();
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 8;
    ctx.stroke();
  }

  // Street lamps
  for (const lx of [w * 0.44, w * 0.56]) {
    const lamp = ctx.createRadialGradient(lx, h * 0.52, 4, lx, h * 0.52, w * 0.16);
    lamp.addColorStop(0, '#ffffff');
    lamp.addColorStop(0.2, '#ffedd5');
    lamp.addColorStop(0.55, 'rgba(255, 190, 120, 0.25)');
    lamp.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(lx - w * 0.2, h * 0.35, w * 0.4, w * 0.4);
  }

  // Wet street reflections
  ctx.fillStyle = '#0d111a';
  ctx.fillRect(0, h * 0.74, w, h * 0.26);
  const refl1 = ctx.createLinearGradient(0, h * 0.74, 0, h);
  refl1.addColorStop(0, 'rgba(255, 80, 60, 0.45)');
  refl1.addColorStop(1, 'rgba(255, 80, 60, 0)');
  ctx.fillStyle = refl1;
  ctx.fillRect(w * 0.1, h * 0.74, w * 0.22, h * 0.24);

  const refl2 = ctx.createLinearGradient(0, h * 0.74, 0, h);
  refl2.addColorStop(0, 'rgba(56, 189, 248, 0.4)');
  refl2.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = refl2;
  ctx.fillRect(w * 0.68, h * 0.74, w * 0.22, h * 0.24);
}

function drawPortraitPaletteScene(ctx, w, h) {
  // Soft daylight studio backdrop (tests Portra 400 & Astia skin tones)
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#d8d2c7');
  bg.addColorStop(0.5, '#c4bdb0');
  bg.addColorStop(1, '#9d9589');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft window light shaft
  const light = ctx.createRadialGradient(w * 0.22, h * 0.2, 20, w * 0.3, h * 0.3, w * 0.75);
  light.addColorStop(0, 'rgba(255, 252, 244, 0.92)');
  light.addColorStop(0.5, 'rgba(255, 245, 232, 0.35)');
  light.addColorStop(1, 'rgba(255, 245, 232, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, w, h);

  // Stylized warm skin-tone portrait bust + fabric tones
  ctx.fillStyle = '#364958'; // denim jacket
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.88, w * 0.34, h * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Skin tone sphere with smooth highlight-to-shadow gradient
  const skin = ctx.createRadialGradient(w * 0.42, h * 0.42, w * 0.04, w * 0.5, h * 0.48, w * 0.24);
  skin.addColorStop(0, '#f8dcc8');
  skin.addColorStop(0.45, '#e3b393');
  skin.addColorStop(0.82, '#b97e5d');
  skin.addColorStop(1, '#7c4c34');
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.48, w * 0.19, h * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Color checker swatches at bottom for accurate Fuji/Kodak comparison
  const swatches = ['#c84b31', '#e09f3e', '#588157', '#3a7ca5', '#9e2a2b', '#e5c1a1', '#222222', '#f4f4f4'];
  const swW = (w * 0.76) / swatches.length;
  const startX = w * 0.12;
  const startY = h * 0.86;
  swatches.forEach((hex, idx) => {
    ctx.fillStyle = hex;
    ctx.beginPath();
    ctx.roundRect(startX + idx * swW + 4, startY, swW - 8, h * 0.055, 8);
    ctx.fill();
  });
}
