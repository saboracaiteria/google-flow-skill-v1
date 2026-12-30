/* Renderizador procedural VOXEL 3D (canvas 2D) — Projeto "Criar Apps pelo Celular" (30s) */
(function () {
  'use strict';

  const THEMES = [
    {
      skyTop: '#070b24', skyBot: '#1b2a6b', ground: '#141f52',
      accent: '#38bdf8', cubes: ['#38bdf8', '#8b5cf6', '#f472b6', '#fbbf24', '#34d399']
    },
    {
      skyTop: '#241046', skyBot: '#f97316', ground: '#1d1435',
      accent: '#fbbf24', cubes: ['#f472b6', '#38bdf8', '#fbbf24', '#a78bfa', '#22d3ee']
    },
    {
      skyTop: '#04241f', skyBot: '#0e7c66', ground: '#0a3129',
      accent: '#34d399', cubes: ['#22c55e', '#a3e635', '#34d399', '#0ea5e9', '#facc15']
    },
    {
      skyTop: '#120a2e', skyBot: '#2b1055', ground: '#180d33',
      accent: '#a78bfa', cubes: ['#a78bfa', '#22d3ee', '#f0abfc', '#38bdf8', '#f472b6']
    },
    {
      skyTop: '#080d26', skyBot: '#3b1d6e', ground: '#150d31',
      accent: '#fbbf24', cubes: ['#fbbf24', '#f472b6', '#38bdf8', '#a3e635', '#a78bfa']
    }
  ];

  function shade(hex, amt) {
    let h = String(hex || '#38bdf8').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const num = parseInt(h, 16) || 0;
    let r = (num >> 16) & 255;
    let g = (num >> 8) & 255;
    let b = num & 255;
    if (amt >= 0) {
      r = Math.round(r + (255 - r) * amt);
      g = Math.round(g + (255 - g) * amt);
      b = Math.round(b + (255 - b) * amt);
    } else {
      const k = 1 + amt;
      r = Math.round(r * k);
      g = Math.round(g * k);
      b = Math.round(b * k);
    }
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function rnd(seed) {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  // Cubo isométrico: (cx, cy) = centro da face superior
  function drawVoxel(ctx, cx, cy, size, color, alpha, glow) {
    const hw = size;
    const hh = size * 0.5;
    const bh = size * 1.15;
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    if (glow) {
      ctx.shadowColor = color;
      ctx.shadowBlur = glow;
    }
    // face superior
    ctx.fillStyle = shade(color, 0.36);
    ctx.beginPath();
    ctx.moveTo(cx, cy - hh);
    ctx.lineTo(cx + hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx - hw, cy);
    ctx.closePath();
    ctx.fill();
    // face esquerda
    ctx.fillStyle = shade(color, -0.36);
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx, cy + hh + bh);
    ctx.lineTo(cx - hw, cy + bh);
    ctx.closePath();
    ctx.fill();
    // face direita
    ctx.fillStyle = shade(color, -0.12);
    ctx.beginPath();
    ctx.moveTo(cx + hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx, cy + hh + bh);
    ctx.lineTo(cx + hw, cy + bh);
    ctx.closePath();
    ctx.fill();
    if (glow) ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  function iso(originX, originY, unit, gx, gy, gz) {
    return {
      x: originX + (gx - gy) * unit,
      y: originY + (gx + gy) * unit * 0.5 - gz * unit * 1.15
    };
  }

  function drawSky(ctx, w, h, theme, t) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, theme.skyTop);
    g.addColorStop(0.62, theme.skyBot);
    g.addColorStop(1, theme.skyTop);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    const rg = ctx.createRadialGradient(w * 0.5, h * 0.36, 0, w * 0.5, h * 0.36, w * 1.0);
    rg.addColorStop(0, 'rgba(255,255,255,' + (0.16 + 0.05 * Math.sin(t * 1.4)) + ')');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);

    // estrelas / pixels de fundo
    ctx.save();
    for (let i = 0; i < 46; i++) {
      const x = rnd(i * 3.1) * w;
      const y = rnd(i * 7.7) * h * 0.7;
      const s = 2 + rnd(i * 11.3) * 3.5;
      ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(t * 1.8 + i));
      ctx.fillStyle = i % 3 === 0 ? theme.accent : '#ffffff';
      ctx.fillRect(x, y, s, s);
    }
    ctx.restore();
  }

  function drawGround(ctx, w, h, theme, t) {
    const y0 = h * 0.58;
    const g = ctx.createLinearGradient(0, y0, 0, h);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.35, theme.ground);
    g.addColorStop(1, '#05070f');
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, w, h - y0);

    // grade isométrica sutil
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = Math.max(1, w * 0.0016);
    const step = w * 0.11;
    const drift = (t * 14) % step;
    for (let i = -12; i <= 12; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + i * step, y0);
      ctx.lineTo(w / 2 + i * step * 3.2, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, y0 + i * step * 0.55 + drift);
      ctx.lineTo(w, y0 + i * step * 0.55 + drift);
      ctx.stroke();
    }
    ctx.restore();
  }

  function pushCube(list, gx, gy, gz, color, size, glow, alpha) {
    list.push({ gx: gx, gy: gy, gz: gz, color: color, size: size, glow: glow || 0, alpha: alpha === undefined ? 1 : alpha });
  }

  // Cena 1 — smartphone voxel com apps orbitando
  function buildPhone(t, theme) {
    const cubes = [];
    const cols = 3;
    const rows = 6;
    for (let gz = 0; gz < rows; gz++) {
      for (let gx = 0; gx < cols; gx++) {
        const edge = gx === 0 || gx === cols - 1 || gz === 0 || gz === rows - 1;
        if (edge) {
          pushCube(cubes, gx, 0, gz, '#cbd5e1', 0.95, 0, 1);
        } else {
          const pulse = (Math.floor(t * 2.2) + gx + gz) % 2 === 0;
          pushCube(cubes, gx, 0, gz, pulse ? theme.cubes[0] : theme.cubes[1], 0.95, 16, 1);
        }
      }
    }
    const orbit = 11;
    for (let i = 0; i < orbit; i++) {
      const a = (i / orbit) * Math.PI * 2 + t * 1.05;
      const r = 3.0 + Math.sin(t * 1.7 + i) * 0.55;
      pushCube(
        cubes,
        1 + Math.cos(a) * r,
        Math.sin(a) * r * 0.85,
        2.6 + Math.sin(t * 1.35 + i * 1.7) * 1.5,
        theme.cubes[i % theme.cubes.length],
        0.5,
        14,
        0.95
      );
    }
    return cubes;
  }

  // Cena 2 — cidade voxel
  function buildCity(t, theme, tall) {
    const cubes = [];
    const N = 5;
    for (let gx = 0; gx < N; gx++) {
      for (let gy = 0; gy < N; gy++) {
        const hgt = 1 + Math.floor(rnd(gx * 3.7 + gy * 9.1) * (tall ? 6 : 4));
        for (let gz = 0; gz < hgt; gz++) {
          const lit = rnd(gx * 13.7 + gy * 5.3 + gz * 2.9) > 0.45;
          const blink = Math.abs(Math.sin(t * 2.4 + gx + gy + gz)) > 0.25;
          const color = lit && blink ? theme.cubes[(gx + gy + gz) % theme.cubes.length] : '#312e81';
          pushCube(cubes, gx, gy, gz, color, 0.95, lit && blink ? 12 : 0, 1);
        }
      }
    }
    return cubes;
  }

  // Cena 3 — floresta voxel com cristais
  function buildForest(t, theme) {
    const cubes = [];
    const spots = [
      [0, 1], [2, 0], [4, 2], [1, 3], [3, 4], [0, 4]
    ];
    spots.forEach(function (sp, idx) {
      const gx = sp[0];
      const gy = sp[1];
      const trunk = 2 + (idx % 2);
      for (let gz = 0; gz < trunk; gz++) {
        pushCube(cubes, gx, gy, gz, '#7c4a21', 0.9, 0, 1);
      }
      const leafColors = [theme.cubes[0], theme.cubes[1], theme.cubes[2]];
      pushCube(cubes, gx, gy, trunk, leafColors[0], 1.0, 8, 1);
      pushCube(cubes, gx + 0.6, gy, trunk + 0.7, leafColors[1], 0.8, 8, 1);
      pushCube(cubes, gx, gy + 0.6, trunk + 0.7, leafColors[2], 0.8, 8, 1);
      pushCube(cubes, gx, gy, trunk + 1.4, leafColors[1], 0.7, 10, 1);
    });
    for (let i = 0; i < 7; i++) {
      const a = t * 0.9 + i * 1.3;
      pushCube(
        cubes,
        2 + Math.cos(a) * (2.2 + i * 0.15),
        2 + Math.sin(a) * 2.0,
        3.0 + Math.sin(t * 1.6 + i) * 1.2,
        theme.cubes[i % theme.cubes.length],
        0.42,
        16,
        0.95
      );
    }
    return cubes;
  }

  // Cena 4 — núcleo de IA com conexões neurais
  function buildAI(t, theme) {
    const cubes = [];
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
    const core = [
      [0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, 0, 1], [0, 1, 1], [1, 1, 1]
    ];
    core.forEach(function (c, idx) {
      pushCube(cubes, c[0] + 0.5, c[1] + 0.5, c[2] + 0.5, idx % 2 === 0 ? theme.cubes[0] : theme.cubes[1], 0.72 + pulse * 0.08, 20 + pulse * 18, 1);
    });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + t * 0.75;
      const r = 3.1;
      pushCube(
        cubes,
        1 + Math.cos(a) * r,
        1 + Math.sin(a) * r,
        1.2 + Math.sin(t * 1.8 + i) * 1.4,
        theme.cubes[i % theme.cubes.length],
        0.5,
        16,
        0.95
      );
    }
    return cubes;
  }

  // Cena 5 — cidade + fogos de artifício voxel
  function buildFinale(t, theme) {
    const cubes = buildCity(t, theme, true);
    const bursts = [
      { x: 1.5, y: 1.5, z: 7.5, phase: 0.0 },
      { x: 4.0, y: 0.5, z: 6.4, phase: 1.1 },
      { x: 0.5, y: 4.0, z: 6.9, phase: 2.2 }
    ];
    bursts.forEach(function (b, bi) {
      const cycle = (t * 0.85 + b.phase) % 1;
      const radius = cycle * 2.6;
      const fade = 1 - cycle;
      const count = 10;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        pushCube(
          cubes,
          b.x + Math.cos(a) * radius,
          b.y + Math.sin(a) * radius * 0.8,
          b.z + Math.sin(a * 2 + bi) * radius * 0.35,
          theme.cubes[(i + bi) % theme.cubes.length],
          0.34,
          18,
          Math.max(0, fade)
        );
      }
    });
    return cubes;
  }

  function drawCubes(ctx, cubes, originX, originY, unit) {
    cubes.sort(function (a, b) {
      const da = (a.gx + a.gy) * 100 + a.gz;
      const db = (b.gx + b.gy) * 100 + b.gz;
      return da - db;
    });
    for (let i = 0; i < cubes.length; i++) {
      const c = cubes[i];
      const p = iso(originX, originY, unit, c.gx, c.gy, c.gz);
      drawVoxel(ctx, p.x, p.y, unit * c.size, c.color, c.alpha, c.glow);
    }
  }

  function drawFloatingParticles(ctx, w, h, t, theme) {
    ctx.save();
    for (let i = 0; i < 26; i++) {
      const x = ((rnd(i * 5.3) * w) + Math.sin(t * 0.6 + i) * w * 0.04);
      const y = ((rnd(i * 9.1) * h - t * (26 + (i % 5) * 16)) % h + h) % h;
      const s = w * (0.006 + rnd(i * 2.7) * 0.01);
      ctx.globalAlpha = 0.25 + 0.3 * Math.abs(Math.sin(t * 2 + i));
      ctx.fillStyle = theme.cubes[i % theme.cubes.length];
      ctx.fillRect(x, y, s, s);
    }
    ctx.restore();
  }

  function drawSceneOverlay(ctx, w, h, text, theme, t, clipIndex, total) {
    if (!text) return;
    ctx.save();
    const label = String(text).toUpperCase();
    const maxW = w * 0.84;
    let size = Math.round(w * 0.072);
    const font = '900 ' + size + 'px -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.font = font;
    while (ctx.measureText(label).width > maxW && size > 14) {
      size -= 1;
      ctx.font = '900 ' + size + 'px -apple-system, "Segoe UI", Roboto, sans-serif';
    }
    const y = Math.round(h * 0.30 + Math.sin(t * 2.2) * 4);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, w / 2, y);
    ctx.shadowColor = theme.accent;
    ctx.shadowBlur = 22;
    ctx.fillStyle = theme.accent;
    ctx.globalAlpha = 0.55;
    ctx.fillText(label, w / 2, y);
    ctx.restore();

    // indicador de cena
    ctx.save();
    const dotR = Math.max(3, w * 0.008);
    const gap = dotR * 3.2;
    const startX = w / 2 - ((total - 1) * gap) / 2;
    const baseY = h * 0.955;
    for (let i = 0; i < total; i++) {
      ctx.beginPath();
      ctx.arc(startX + i * gap, baseY, dotR, 0, Math.PI * 2);
      ctx.fillStyle = i === clipIndex ? theme.accent : 'rgba(255,255,255,0.28)';
      ctx.fill();
    }
    ctx.restore();
  }

  function render(ctx, w, h, clipIndex, elapsed, duration, clip) {
    const t = Number(elapsed) || 0;
    const idx = Math.max(0, Math.min(THEMES.length - 1, Number(clipIndex) || 0));
    const theme = THEMES[idx];

    drawSky(ctx, w, h, theme, t);
    drawGround(ctx, w, h, theme, t);

    const unit = w * 0.052;
    const originX = w * 0.5;
    const originY = h * 0.50;

    let cubes;
    if (idx === 0) cubes = buildPhone(t, theme);
    else if (idx === 1) cubes = buildCity(t, theme, false);
    else if (idx === 2) cubes = buildForest(t, theme);
    else if (idx === 3) cubes = buildAI(t, theme);
    else cubes = buildFinale(t, theme);

    // "câmera" suave: respiração vertical + parallax
    const camY = Math.sin(t * 0.8) * h * 0.012;
    const camX = Math.sin(t * 0.55) * w * 0.012;
    drawCubes(ctx, cubes, originX + camX, originY + camY, unit);

    drawFloatingParticles(ctx, w, h, t, theme);
    drawSceneOverlay(ctx, w, h, clip && clip.text ? clip.text : '', theme, t, idx, THEMES.length);
  }

  window.CriarAppsRenderer = {
    render: render,
    themes: THEMES
  };
})();
