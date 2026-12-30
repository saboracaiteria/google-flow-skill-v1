#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'outputs', 'narracoes');
const ROTEIRO_PATH = path.join(ROOT, 'examples', 'roteiro_criar_apps_celular.json');
const AUDIO_JS_PATH = path.join(ROOT, 'assets', 'js', 'criar_apps_celular_audio.js');
const AUDIO_GLOBAL = 'CRIAR_APPS_CELULAR_AUDIO';
const OVERLAY_TITLE = 'CRIAR APPS PELO CELULAR';

const TTS_URL = 'https://ottsy.weilbyte.dev/api/generation';
const VOICE_MAP = { narrador: 'br_001' };

const TURN_GAP_SEC = 0.16;
const SCENE_TAIL_SEC = 0.35;

function inspectMp3(buf) {
  let off = 0;
  if (buf.length >= 10 && buf.slice(0, 3).toString('ascii') === 'ID3') {
    const size = ((buf[6] & 0x7f) << 21) | ((buf[7] & 0x7f) << 14) | ((buf[8] & 0x7f) << 7) | (buf[9] & 0x7f);
    off = 10 + size;
  }
  const brV1L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
  const brV2L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
  const srMap = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
  let dur = 0;
  let frames = 0;
  let meta = '';
  while (off + 4 <= buf.length) {
    if (buf[off] === 0xff && (buf[off + 1] & 0xe0) === 0xe0) {
      const ver = (buf[off + 1] >> 3) & 3;
      const layer = (buf[off + 1] >> 1) & 3;
      const brIdx = (buf[off + 2] >> 4) & 15;
      const srIdx = (buf[off + 2] >> 2) & 3;
      const pad = (buf[off + 2] >> 1) & 1;
      if (ver !== 1 && layer === 1 && brIdx > 0 && brIdx < 15 && srIdx < 3) {
        const br = (ver === 3 ? brV1L3[brIdx] : brV2L3[brIdx]) * 1000;
        const sr = srMap[ver][srIdx];
        const samples = ver === 3 ? 1152 : 576;
        const frameLen = Math.floor((samples / 8) * br / sr) + pad;
        if (frameLen > 0) {
          if (!meta) meta = `${ver === 3 ? 'MPEG1' : 'MPEG2'} ${br / 1000}kbps ${sr}Hz`;
          dur += samples / sr;
          frames++;
          off += frameLen;
          continue;
        }
      }
    }
    off++;
  }
  return { frames, dur: Number(dur.toFixed(3)), meta };
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

async function synth(text, voice) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(TTS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, voice })
    });
    if (!res.ok) {
      if (attempt < 3) {
        await new Promise(r => setTimeout(r, 800 * attempt));
        continue;
      }
      throw new Error(`HTTP ${res.status} para voice=${voice}`);
    }
    const json = await res.json();
    if (!json || !json.success || !json.data) {
      if (attempt < 3) {
        await new Promise(r => setTimeout(r, 800 * attempt));
        continue;
      }
      throw new Error(`Resposta inválida para voice=${voice}`);
    }
    return Buffer.from(json.data, 'base64');
  }
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const roteiro = JSON.parse(fs.readFileSync(ROTEIRO_PATH, 'utf8'));
  const embedded = {};
  let totalDur = 0;

  roteiro.voice_provider = 'tiktok_tts';
  if (roteiro.characters) {
    Object.entries(VOICE_MAP).forEach(([charKey, voiceId]) => {
      if (roteiro.characters[charKey]) {
        roteiro.characters[charKey].tiktok_voice = voiceId;
      }
    });
  }

  for (const scene of roteiro.scenes) {
    let cursor = 0.0;
    const turns = scene.dialogue || [];
    for (let ti = 0; ti < turns.length; ti++) {
      const turn = turns[ti];
      const voice = VOICE_MAP[turn.speaker] || 'br_001';
      const buf = await synth(turn.text, voice);
      const info = inspectMp3(buf);
      if (info.frames === 0 || info.dur <= 0) {
        throw new Error(`MP3 inválido recebido para ${turn.audioKey}`);
      }
      const outFile = path.join(OUT_DIR, `${turn.audioKey}.mp3`);
      fs.writeFileSync(outFile, buf);
      embedded[turn.audioKey] = `data:audio/mpeg;base64,${buf.toString('base64')}`;

      turn.start = round2(cursor);
      turn.end = round2(cursor + info.dur);
      turn.rate = 1.0;
      turn.bassGain = 0;
      turn.midGain = 0;
      turn.trebleGain = 0;
      cursor = turn.end + (ti < turns.length - 1 ? TURN_GAP_SEC : 0);
      console.log(`  ✅ ${turn.audioKey}.mp3 (${voice}) | ${info.dur}s | ${buf.length} B | ${info.meta}`);
    }
    const lastEnd = turns.length ? turns[turns.length - 1].end : 3.0;
    scene.duration = round2(lastEnd + SCENE_TAIL_SEC);

    if (Array.isArray(scene.subtitleCues) && scene.subtitleCues.length === turns.length) {
      scene.subtitleCues = scene.subtitleCues.map((cue, idx) => {
        const tStart = idx === 0 ? 0.0 : round2((turns[idx - 1].end + turns[idx].start) / 2);
        const tEnd = idx === turns.length - 1 ? scene.duration : round2((turns[idx].end + turns[idx + 1].start) / 2);
        return { start: tStart, end: tEnd, text: cue.text };
      });
    }
    totalDur += scene.duration;
  }

  roteiro.target_duration = round2(totalDur);

  fs.writeFileSync(ROTEIRO_PATH, JSON.stringify(roteiro, null, 2) + '\n', 'utf8');

  const lines = [
    '/* Auto-gerado por scripts/gen_tiktok_criar_apps.js — TikTok TTS 128kbps/24kHz (base64 offline) */',
    `window.${AUDIO_GLOBAL} = {`
  ];
  const keys = Object.keys(embedded);
  keys.forEach((k, idx) => {
    const comma = idx < keys.length - 1 ? ',' : '';
    lines.push(`  "${k}": "${embedded[k]}"${comma}`);
  });
  lines.push('};');
  fs.writeFileSync(AUDIO_JS_PATH, lines.join('\n') + '\n', 'utf8');

  console.log(`\n🎉 Pronto! ${keys.length} áudios TikTok TTS gerados e embutidos.`);
  console.log(`   Duração total: ${roteiro.target_duration}s`);
  console.log(`   Cenas: ${roteiro.scenes.map(s => `C${s.id}=${s.duration}s`).join(' | ')}`);
}

main().catch(err => {
  console.error('❌ Erro:', err);
  process.exit(1);
});
