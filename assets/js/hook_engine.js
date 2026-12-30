/* HookEngine — Regras de gancho inicial (0,0s), micro-ganchos (3–5s) e auditoria de retenção.
 * Baseado nos tutoriais internos:
 *   - biblioteca/estilo-palito/referencias/estilo-palito.md (expo-out, câmera viva, início na 1ª frase)
 *   - biblioteca/estilo-palito/referencias/som.md (whoosh/pop/impacto nas entradas)
 *   - biblioteca/remotion-problem-resolve-video/SKILL.md (mudanças visuais a cada 3–8s)
 */
(function (root) {
  'use strict';

  const RULES = {
    maxInitialSilenceSec: 0.08, // Regra 0,0s: nunca começar com silêncio perceptível
    maxSceneDurationSec: 5.5,   // Ideal 3–5s (máximo 5,5s sem novo estímulo/corte)
    maxTurnGapSec: 0.65,        // Evita pausas mortas entre falas
    minHookZoomDurationSec: 0.28,
    minFlashDurationSec: 0.22
  };

  function expoOut(t, durationSec) {
    const d = Math.max(0.01, durationSec || RULES.minHookZoomDurationSec);
    if (t <= 0) return 1;
    if (t >= d) return 0;
    return Math.pow(1 - t / d, 3);
  }

  function microFlashAlpha(t, isOpening, durationSec) {
    const d = Math.max(0.01, durationSec || RULES.minFlashDurationSec);
    if (t < 0 || t >= d) return 0;
    return Math.pow(1 - t / d, 2) * (isOpening ? 0.36 : 0.22);
  }

  function getHookProfile(clip, idx, totalClips) {
    const isFirst = idx === 0;
    const isLast = idx === totalClips - 1 && totalClips > 1;
    const explicitType = clip && clip.hookType;
    const explicitBadge = clip && clip.hookBadge;
    const explicitSfx = clip && clip.sfx;

    if (isFirst) {
      return {
        type: explicitType || 'opening',
        badge: explicitBadge || '⚡ GANCHO • 0s',
        sfx: explicitSfx || 'hook_impact',
        color: '#ffdf00',
        textColor: '#0f172a'
      };
    }
    if (isLast) {
      return {
        type: explicitType || 'cta',
        badge: explicitBadge || '👇 SUA VEZ',
        sfx: explicitSfx || 'snap_chime',
        color: '#22c55e',
        textColor: '#052e16'
      };
    }
    const cycle = [
      { type: 'pattern_interrupt', badge: '🔥 OLHA ISSO', sfx: 'pop_warm', color: '#38bdf8', textColor: '#0f172a' },
      { type: 'escalation', badge: '🎯 REPARA NISSO', sfx: 'whoosh', color: '#f97316', textColor: '#0f172a' },
      { type: 'pivot', badge: '💡 O SEGREDO', sfx: 'pivot', color: '#a855f7', textColor: '#f8fafc' }
    ];
    const preset = cycle[(idx - 1) % cycle.length];
    return {
      type: explicitType || preset.type,
      badge: explicitBadge || preset.badge,
      sfx: explicitSfx || preset.sfx,
      color: preset.color,
      textColor: preset.textColor
    };
  }

  function triggerSceneSfx(sfxEngine, clip, idx, totalClips) {
    if (!sfxEngine || !sfxEngine.playByName) return null;
    const profile = getHookProfile(clip, idx, totalClips);
    try {
      sfxEngine.playByName(profile.sfx);
    } catch (e) {}
    return profile;
  }

  function auditTimeline(clips) {
    const list = Array.isArray(clips) ? clips : [];
    const issues = [];
    const hooks = [];
    let totalDuration = 0;

    if (list.length === 0) {
      return {
        ok: false,
        score: 0,
        totalDuration: 0,
        initialSilenceSec: 0,
        hookCount: 0,
        maxSceneSec: 0,
        avgSceneSec: 0,
        hooks: [],
        issues: [{ level: 'error', code: 'EMPTY', message: 'Nenhuma cena carregada.' }]
      };
    }

    let initialSilenceSec = 0;
    const first = list[0];
    if (first && Array.isArray(first.dialogue) && first.dialogue.length > 0) {
      initialSilenceSec = Math.max(0, Number(first.dialogue[0].start) || 0);
    } else if (first && typeof first.speechStart === 'number') {
      initialSilenceSec = Math.max(0, first.speechStart);
    }
    if (initialSilenceSec > RULES.maxInitialSilenceSec) {
      issues.push({
        level: 'error',
        code: 'INITIAL_SILENCE',
        message: `Cena 1 inicia com ${initialSilenceSec.toFixed(2)}s de silêncio (limite: ${RULES.maxInitialSilenceSec}s).`
      });
    }

    let maxSceneSec = 0;
    list.forEach((clip, idx) => {
      const dur = Math.max(0, Number(clip && clip.duration) || 0);
      const profile = getHookProfile(clip, idx, list.length);
      hooks.push({
        scene: idx + 1,
        atSec: Number(totalDuration.toFixed(2)),
        durationSec: Number(dur.toFixed(2)),
        type: profile.type,
        badge: profile.badge,
        sfx: profile.sfx
      });
      totalDuration += dur;
      if (dur > maxSceneSec) maxSceneSec = dur;

      if (dur > RULES.maxSceneDurationSec) {
        issues.push({
          level: 'warn',
          code: 'LONG_SCENE',
          message: `Cena ${idx + 1} dura ${dur.toFixed(1)}s (> ${RULES.maxSceneDurationSec}s sem corte/micro-gancho).`
        });
      }

      if (clip && Array.isArray(clip.dialogue) && clip.dialogue.length > 1) {
        for (let i = 1; i < clip.dialogue.length; i++) {
          const prevEnd = Number(clip.dialogue[i - 1].end) || 0;
          const nextStart = Number(clip.dialogue[i].start) || 0;
          const gap = nextStart - prevEnd;
          if (gap > RULES.maxTurnGapSec) {
            issues.push({
              level: 'warn',
              code: 'TURN_GAP',
              message: `Cena ${idx + 1}: pausa de ${gap.toFixed(2)}s entre falas ${i} e ${i + 1}.`
            });
          }
        }
      }

      if (!clip || (!clip.narration && !(Array.isArray(clip.dialogue) && clip.dialogue.length > 0))) {
        issues.push({
          level: 'warn',
          code: 'NO_AUDIO',
          message: `Cena ${idx + 1} sem narração/diálogo definido.`
        });
      }
    });

    const errorCount = issues.filter(i => i.level === 'error').length;
    const warnCount = issues.filter(i => i.level === 'warn').length;
    const score = Math.max(0, Math.min(100, 100 - errorCount * 35 - warnCount * 10));

    return {
      ok: errorCount === 0,
      score,
      totalDuration: Number(totalDuration.toFixed(2)),
      initialSilenceSec: Number(initialSilenceSec.toFixed(2)),
      hookCount: hooks.length,
      maxSceneSec: Number(maxSceneSec.toFixed(2)),
      avgSceneSec: Number((totalDuration / list.length).toFixed(2)),
      hooks,
      issues
    };
  }

  function drawHookBadge(ctx, w, h, t, badgeText, bgColor, textColor, clipIdx) {
    if (!badgeText || t < 0 || t > 1.75) return;
    // Entrada spring-like rápida nos primeiros 0.22s, saída suave nos últimos 0.3s
    let alpha = 1;
    let scale = 1;
    if (t < 0.22) {
      const p = t / 0.22;
      const overshoot = 1 + Math.sin(p * Math.PI) * 0.14;
      scale = (0.72 + 0.28 * p) * overshoot;
      alpha = Math.min(1, p * 1.6);
    } else if (t > 1.45) {
      const p = (t - 1.45) / 0.30;
      alpha = Math.max(0, 1 - p);
      scale = 1 - p * 0.08;
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '800 22px -apple-system, "Segoe UI", Roboto, sans-serif';
    const textW = ctx.measureText(badgeText).width;
    const bw = textW + 34;
    const bh = 42;
    // Posição segura abaixo do banner de título (~16% do topo)
    const cx = w / 2;
    const cy = Math.round(h * 0.175);
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-bw / 2 + 2, -bh / 2 + 4, bw, bh, 21);
    else ctx.rect(-bw / 2 + 2, -bh / 2 + 4, bw, bh);
    ctx.fill();

    ctx.fillStyle = bgColor || (clipIdx === 0 ? '#ffdf00' : '#38bdf8');
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 21);
    else ctx.rect(-bw / 2, -bh / 2, bw, bh);
    ctx.fill();

    ctx.fillStyle = textColor || '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, 0, 1);
    ctx.restore();
  }

  root.HookEngine = {
    RULES,
    expoOut,
    microFlashAlpha,
    getHookProfile,
    triggerSceneSfx,
    auditTimeline,
    drawHookBadge
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.HookEngine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
