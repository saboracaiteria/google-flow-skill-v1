/* Brasil em 30 Segundos — Renderizador 2D Canvas procedural (9:16, sem dependências) */
(function () {
  'use strict';

  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function getActiveTurn(clip, t) {
    if (!clip || !Array.isArray(clip.dialogue)) return null;
    for (let i = 0; i < clip.dialogue.length; i++) {
      const d = clip.dialogue[i];
      if (t >= d.start && t <= d.end) return d;
    }
    return null;
  }

  function drawSunRays(ctx, cx, cy, t, color, count, radius) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.12);
    ctx.fillStyle = color;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, a, a + (Math.PI / count) * 0.85);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawParticles(ctx, w, h, t, count, colors) {
    for (let i = 0; i < count; i++) {
      const seed = i * 97.31;
      const x = ((Math.sin(seed * 1.13 + t * 0.45) * 0.5 + 0.5) * w);
      const y = ((seed * 17.7 - t * (38 + (i % 5) * 14)) % h + h) % h;
      const size = 3 + (i % 4) * 2.2;
      ctx.fillStyle = colors[i % colors.length];
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 3 + i);
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawBrazilFlag(ctx, cx, cy, w, h, t) {
    ctx.save();
    ctx.translate(cx - w / 2, cy - h / 2);

    // Sombra
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    roundRectPath(ctx, 10, 14, w, h, 18);
    ctx.fill();

    // Base verde com leve balanço
    const skew = Math.sin(t * 2.4) * 0.025;
    ctx.transform(1, skew, 0, 1, 0, Math.sin(t * 2.4) * 4);

    ctx.fillStyle = '#009c3b';
    roundRectPath(ctx, 0, 0, w, h, 18);
    ctx.fill();

    // Losango amarelo
    ctx.fillStyle = '#ffdf00';
    ctx.beginPath();
    ctx.moveTo(w / 2, h * 0.12);
    ctx.lineTo(w * 0.88, h / 2);
    ctx.lineTo(w / 2, h * 0.88);
    ctx.lineTo(w * 0.12, h / 2);
    ctx.closePath();
    ctx.fill();

    // Círculo azul
    const r = Math.min(w, h) * 0.23;
    ctx.fillStyle = '#002776';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
    ctx.fill();

    // Faixa branca
    ctx.save();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = r * 0.24;
    ctx.beginPath();
    ctx.arc(w / 2 - r * 0.25, h / 2 + r * 0.88, r * 1.15, Math.PI * 1.18, Math.PI * 1.88);
    ctx.stroke();

    // Estrelas estilizadas
    ctx.fillStyle = '#ffffff';
    const stars = [[-0.4, -0.35], [0.25, 0.25], [0.45, 0.05], [-0.1, 0.4], [0.08, 0.55], [-0.3, 0.25]];
    stars.forEach(([sx, sy]) => {
      ctx.beginPath();
      ctx.arc(w / 2 + sx * r, h / 2 + sy * r, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    // Brilho diagonal sutil
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, 'rgba(255,255,255,0.22)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = grad;
    roundRectPath(ctx, 0, 0, w, h, 18);
    ctx.fill();

    ctx.restore();
  }

  function drawCharacter(ctx, opts) {
    const { x, y, scale, shirtColor, accentColor, hairColor, skinColor, name, isSpeaking, t, flip, wave } = opts;
    ctx.save();
    ctx.translate(x, y + (isSpeaking ? Math.sin(t * 14) * 5 : Math.sin(t * 2.5) * 3));
    ctx.scale(flip ? -scale : scale, scale);

    // Sombra no chão
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 128, 56, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Corpo / camiseta
    ctx.fillStyle = shirtColor;
    roundRectPath(ctx, -46, 18, 92, 108, 30);
    ctx.fill();

    // Detalhe gola / listra
    ctx.fillStyle = accentColor;
    roundRectPath(ctx, -18, 18, 36, 16, 8);
    ctx.fill();

    // Braço acenando opcional
    ctx.save();
    ctx.translate(44, 42);
    ctx.rotate(wave ? -0.9 + Math.sin(t * 9) * 0.35 : (isSpeaking ? -0.45 + Math.sin(t * 10) * 0.18 : 0.25));
    ctx.fillStyle = shirtColor;
    roundRectPath(ctx, -12, -10, 26, 62, 12);
    ctx.fill();
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(1, 56, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Pescoço
    ctx.fillStyle = skinColor;
    roundRectPath(ctx, -14, 0, 28, 28, 8);
    ctx.fill();

    // Cabeça
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(0, -34, 46, 0, Math.PI * 2);
    ctx.fill();

    // Cabelo
    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.arc(0, -44, 47, Math.PI * 0.92, Math.PI * 2.08);
    ctx.lineTo(44, -28);
    ctx.quadraticCurveTo(0, -56, -44, -28);
    ctx.closePath();
    ctx.fill();

    // Olhos
    const blink = Math.sin(t * 1.9 + (flip ? 2 : 0)) > 0.96;
    ctx.fillStyle = '#0f172a';
    if (blink) {
      ctx.fillRect(-20, -38, 12, 3);
      ctx.fillRect(8, -38, 12, 3);
    } else {
      ctx.beginPath();
      ctx.arc(-14, -36, 5.5, 0, Math.PI * 2);
      ctx.arc(14, -36, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-12, -38, 2, 0, Math.PI * 2);
      ctx.arc(16, -38, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Boca (lip-sync animado quando falando)
    ctx.fillStyle = isSpeaking ? '#7f1d1d' : '#991b1b';
    if (isSpeaking) {
      const openH = 7 + Math.abs(Math.sin(t * 18)) * 12;
      ctx.beginPath();
      ctx.ellipse(0, -14, 13, openH, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fca5a5';
      ctx.beginPath();
      ctx.ellipse(0, -14 + openH * 0.35, 7, openH * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 3.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, -20, 11, 0.25, Math.PI - 0.25);
      ctx.stroke();
    }

    // Anel de destaque se estiver falando
    if (isSpeaking) {
      ctx.strokeStyle = '#ffdf00';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -34, 54 + Math.sin(t * 12) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // Nome abaixo do personagem
    if (name) {
      ctx.save();
      ctx.font = 'bold 20px sans-serif';
      const tw = ctx.measureText(name).width + 26;
      ctx.fillStyle = isSpeaking ? '#ffdf00' : 'rgba(15,23,42,0.78)';
      roundRectPath(ctx, x - tw / 2, y + 132 * scale, tw, 34, 17);
      ctx.fill();
      ctx.fillStyle = isSpeaking ? '#0f172a' : '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name, x, y + 132 * scale + 17);
      ctx.restore();
    }
  }

  function drawSpeechBubble(ctx, x, y, text, alignTail, t) {
    if (!text) return;
    ctx.save();
    ctx.translate(0, Math.sin(t * 5) * 3);
    ctx.font = 'bold 22px sans-serif';
    const maxW = 290;
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        lines.push(line);
        line = words[i];
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);

    const bw = Math.max(180, Math.min(340, Math.max(...lines.map(l => ctx.measureText(l).width)) + 40));
    const bh = lines.length * 30 + 28;
    const bx = x - bw / 2;
    const by = y - bh;

    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    roundRectPath(ctx, bx + 5, by + 7, bw, bh, 22);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#009c3b';
    ctx.lineWidth = 4;
    roundRectPath(ctx, bx, by, bw, bh, 22);
    ctx.fill();
    ctx.stroke();

    // Rabinho do balão
    const tailX = alignTail === 'left' ? x - 34 : (alignTail === 'right' ? x + 34 : x);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(tailX - 14, by + bh - 2);
    ctx.lineTo(tailX + 14, by + bh - 2);
    ctx.lineTo(tailX + (alignTail === 'left' ? -10 : 10), by + bh + 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    lines.forEach((l, idx) => {
      ctx.fillText(l, x, by + 16 + idx * 30);
    });
    ctx.restore();
  }

  function drawCoffeeAndBread(ctx, cx, cy, t) {
    ctx.save();
    ctx.translate(cx, cy);

    // Prato / mesa
    ctx.fillStyle = '#92400e';
    roundRectPath(ctx, -170, 56, 340, 26, 13);
    ctx.fill();

    // Xícara de café
    ctx.fillStyle = '#f8fafc';
    roundRectPath(ctx, -108, -10, 86, 68, 16);
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(-22, 22, 18, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.ellipse(-65, -8, 38, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Vapor animado
    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const sx = -82 + i * 18;
      const sy = -22 - ((t * 36 + i * 18) % 48);
      ctx.globalAlpha = 1 - ((t * 36 + i * 18) % 48) / 48;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + Math.sin(t * 4 + i) * 12, sy - 14, sx, sy - 26);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Pães de queijo dourados
    const buns = [[42, 34, 34], [96, 38, 32], [68, 6, 30]];
    buns.forEach(([bx, by, br]) => {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(bx - br * 0.25, by - br * 0.25, br * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(bx + br * 0.22, by + br * 0.15, br * 0.12, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }

  function render(ctx, w, h, clipIdx, clipElapsed, clipDuration, clip) {
    const t = Math.max(0, clipElapsed || 0);
    const dur = Math.max(1, clipDuration || 6);
    const progress = Math.min(1, t / dur);
    const turn = getActiveTurn(clip, t);
    const speaker = turn ? turn.speaker : null;

    ctx.save();
    // Hook cinemático: saída rápida + acomodação suave (estilo-palito expo-out), nunca câmera parada
    const hookCut = (window.HookEngine ? window.HookEngine.expoOut(t, 0.28) : (t < 0.28 ? Math.pow(1 - t / 0.28, 3) : 0));
    const zoom = 1.0 + progress * 0.045 + hookCut * 0.075;
    const driftX = Math.sin(t * 0.9 + clipIdx) * 8;
    const driftY = Math.cos(t * 0.7 + clipIdx) * 5;
    ctx.translate(w / 2 + driftX, h / 2 + driftY);
    ctx.scale(zoom, zoom);
    ctx.translate(-w / 2, -h / 2);

    if (clipIdx === 0) {
      // Cena 1: Abertura • Bandeira do Brasil
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#002776');
      bg.addColorStop(0.55, '#006b3c');
      bg.addColorStop(1, '#022c22');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      drawSunRays(ctx, w / 2, h * 0.45, t, 'rgba(255,223,0,0.08)', 14, h * 0.9);
      drawParticles(ctx, w, h, t, 28, ['#ffdf00', '#34d399', '#60a5fa', '#ffffff']);
      drawBrazilFlag(ctx, w / 2, h * 0.44, 480, 310, t);

      ctx.fillStyle = '#ffdf00';
      ctx.font = '900 42px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BRASIL EM 30s', w / 2, h * 0.67);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 22px sans-serif';
      ctx.fillText('Diálogo • Narração • Teste Rápido', w / 2, h * 0.715);

    } else if (clipIdx === 1) {
      // Cena 2: Café & Pão de Queijo (Diálogo Lucas & Ana)
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#f59e0b');
      bg.addColorStop(0.45, '#fef3c7');
      bg.addColorStop(1, '#78350f');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      drawSunRays(ctx, w * 0.5, h * 0.25, t, 'rgba(255,255,255,0.16)', 12, h * 0.8);
      drawCoffeeAndBread(ctx, w / 2, h * 0.46, t);

      drawCharacter(ctx, {
        x: w * 0.27, y: h * 0.64, scale: 1.0,
        shirtColor: '#009c3b', accentColor: '#ffdf00',
        hairColor: '#1f2937', skinColor: '#d99b66',
        name: 'Lucas', isSpeaking: speaker === 'lucas', t, flip: false
      });
      drawCharacter(ctx, {
        x: w * 0.73, y: h * 0.64, scale: 1.0,
        shirtColor: '#ffdf00', accentColor: '#002776',
        hairColor: '#451a03', skinColor: '#c68642',
        name: 'Ana', isSpeaking: speaker === 'ana', t, flip: true
      });

      if (speaker === 'lucas') drawSpeechBubble(ctx, w * 0.34, h * 0.35, turn.text, 'left', t);
      if (speaker === 'ana') drawSpeechBubble(ctx, w * 0.66, h * 0.35, turn.text, 'right', t);

    } else if (clipIdx === 2) {
      // Cena 3: Amazônia, Mar & Futebol
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#0284c7');
      bg.addColorStop(0.45, '#38bdf8');
      bg.addColorStop(0.55, '#0369a1');
      bg.addColorStop(0.70, '#fde68a');
      bg.addColorStop(1, '#d97706');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Sol
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(w * 0.78, h * 0.26, 56, 0, Math.PI * 2);
      ctx.fill();

      // Copa verde Amazônia (lado esquerdo)
      ctx.fillStyle = '#15803d';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(70 + i * 72, h * 0.45 - (i % 2) * 28, 76, 0, Math.PI * 2);
        ctx.fill();
      }

      // Ondas do mar
      for (let row = 0; row < 3; row++) {
        ctx.fillStyle = row === 0 ? '#0284c7' : (row === 1 ? '#0ea5e9' : '#7dd3fc');
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 24) {
          const y = h * (0.48 + row * 0.055) + Math.sin(x * 0.02 + t * (2.5 + row) + row) * 12;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      }

      // Areia da praia
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, h * 0.65, w, h * 0.4);

      // Bola de futebol quicando
      const bx = w * 0.5 + Math.sin(t * 2.2) * 110;
      const by = h * 0.58 - Math.abs(Math.sin(t * 4.2)) * 90;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(t * 3.5);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawCharacter(ctx, {
        x: w * 0.27, y: h * 0.66, scale: 0.94,
        shirtColor: '#ffdf00', accentColor: '#002776',
        hairColor: '#451a03', skinColor: '#c68642',
        name: 'Ana', isSpeaking: speaker === 'ana', t, flip: false
      });
      drawCharacter(ctx, {
        x: w * 0.73, y: h * 0.66, scale: 0.94,
        shirtColor: '#009c3b', accentColor: '#ffdf00',
        hairColor: '#1f2937', skinColor: '#d99b66',
        name: 'Lucas', isSpeaking: speaker === 'lucas', t, flip: true
      });

      if (speaker === 'ana') drawSpeechBubble(ctx, w * 0.34, h * 0.38, turn.text, 'left', t);
      if (speaker === 'lucas') drawSpeechBubble(ctx, w * 0.66, h * 0.38, turn.text, 'right', t);

    } else if (clipIdx === 3) {
      // Cena 4: Cor, Música & Povo
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#002776');
      bg.addColorStop(0.5, '#047857');
      bg.addColorStop(1, '#ca8a04');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      drawParticles(ctx, w, h, t, 46, ['#ffdf00', '#009c3b', '#38bdf8', '#f472b6', '#ffffff']);

      // Notas musicais subindo
      ctx.font = 'bold 46px sans-serif';
      const notes = ['♪', '♫', '♪', '♬'];
      for (let i = 0; i < 6; i++) {
        const nx = w * (0.14 + i * 0.14) + Math.sin(t * 2 + i) * 18;
        const ny = ((h * 0.72 - t * 65 - i * 110) % (h * 0.62) + h * 0.62) % (h * 0.62) + h * 0.14;
        ctx.fillStyle = i % 2 === 0 ? '#ffdf00' : '#ffffff';
        ctx.fillText(notes[i % notes.length], nx, ny);
      }

      drawCharacter(ctx, {
        x: w * 0.28, y: h * 0.62, scale: 1.0,
        shirtColor: '#009c3b', accentColor: '#ffdf00',
        hairColor: '#1f2937', skinColor: '#d99b66',
        name: 'Lucas', isSpeaking: false, t, flip: false, wave: true
      });
      drawCharacter(ctx, {
        x: w * 0.72, y: h * 0.62, scale: 1.0,
        shirtColor: '#ffdf00', accentColor: '#002776',
        hairColor: '#451a03', skinColor: '#c68642',
        name: 'Ana', isSpeaking: speaker === 'ana', t, flip: true, wave: true
      });

      if (speaker === 'ana') drawSpeechBubble(ctx, w * 0.64, h * 0.36, turn.text, 'right', t);

    } else {
      // Cena 5: Fechamento & CTA
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#002776');
      bg.addColorStop(0.5, '#004d2b');
      bg.addColorStop(1, '#090d16');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      drawSunRays(ctx, w / 2, h * 0.44, t, 'rgba(255,223,0,0.10)', 12, h * 0.85);
      drawParticles(ctx, w, h, t, 32, ['#ffdf00', '#22c55e', '#38bdf8']);
      drawBrazilFlag(ctx, w / 2, h * 0.36, 360, 232, t);

      const pulse = 1 + Math.sin(t * 6) * 0.04;
      ctx.save();
      ctx.translate(w / 2, h * 0.59);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#ffdf00';
      roundRectPath(ctx, -230, -44, 460, 88, 44);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 32px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TESTE 30S APROVADO ✓', 0, 0);
      ctx.restore();

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('COMENTA • CURTE • SEGUE', w / 2, h * 0.695);

      if (speaker === 'lucas') drawSpeechBubble(ctx, w * 0.5, h * 0.50, turn.text, 'center', t);
    }

    // Flash sutil de corte/hook no início de cada cena (0,0s–0,22s)
    const flashAlpha = window.HookEngine
      ? window.HookEngine.microFlashAlpha(t, clipIdx === 0, 0.22)
      : (t < 0.22 ? Math.pow(1 - t / 0.22, 2) * (clipIdx === 0 ? 0.38 : 0.24) : 0);
    if (flashAlpha > 0) {
      ctx.fillStyle = clipIdx === 0 ? `rgba(255,223,0,${flashAlpha.toFixed(3)})` : `rgba(255,255,255,${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // Micro-gancho visual (pattern interrupt) animado a cada cena
    if (window.HookEngine) {
      const hookProfile = window.HookEngine.getHookProfile(clip, clipIdx, 5);
      window.HookEngine.drawHookBadge(ctx, w, h, t, hookProfile.badge, hookProfile.color, hookProfile.textColor, clipIdx);
    }

    // Barra de progresso discreta da cena/vídeo no topo
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, 0, w, 8);
    ctx.fillStyle = '#ffdf00';
    ctx.fillRect(0, 0, w * progress, 8);

    ctx.restore();
  }

  window.Brasil30sRenderer = { render };
})();
