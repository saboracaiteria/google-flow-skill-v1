#!/usr/bin/env node
'use strict';

/**
 * scripts/audit.js — Auditoria automatizada do A3STUDIO (100% Node.js, sem Python)
 * Uso: OPENSSL_CONF=/dev/null node scripts/audit.js
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const HookEngine = require(path.join(ROOT, 'assets/js/hook_engine.js'));

let errors = 0;
let warnings = 0;

function ok(msg) { console.log(`  ✅ ${msg}`); }
function warn(msg) { warnings++; console.log(`  ⚠️  ${msg}`); }
function fail(msg) { errors++; console.log(`  ❌ ${msg}`); }

function inspectMp3(filePath) {
  const buf = fs.readFileSync(filePath);
  const sha = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12);
  let off = 0;
  if (buf.length >= 10 && buf.slice(0, 3).toString('ascii') === 'ID3') {
    const size = ((buf[6] & 0x7f) << 21) | ((buf[7] & 0x7f) << 14) | ((buf[8] & 0x7f) << 7) | (buf[9] & 0x7f);
    off = 10 + size;
  }
  const brV1L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
  const brV2L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
  const srMap = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
  let frames = 0;
  let dur = 0;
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
          dur += samples / sr;
          frames++;
          off += frameLen;
          continue;
        }
      }
    }
    off++;
  }
  const head = buf.slice(0, 3).toString('hex');
  return { bytes: buf.length, frames, dur: Number(dur.toFixed(3)), sha, head };
}

console.log('=== A3STUDIO AUDIT ===');

console.log('\n[1] Scripts JS & HTML');
const jsFiles = [
  'server.js',
  'assets/three.min.js',
  'assets/GLTFLoader.js',
  'assets/js/procedural_audio.js',
  'assets/js/hook_engine.js',
  'assets/js/mp4_fixer.js',
  'assets/js/brasil_30s_audio.js',
  'assets/js/brasil_30s_renderer.js',
  'modules/voice-narrator.js'
];
for (const rel of jsFiles) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) {
    fail(`${rel} ausente`);
    continue;
  }
  try {
    const code = fs.readFileSync(full, 'utf8').replace(/^#!.*\n/, '');
    new vm.Script(code, { filename: rel });
    ok(rel);
  } catch (e) {
    fail(`${rel}: ${e.message.split('\n')[0]}`);
  }
}

for (const htmlRel of ['video_editor.html', 'modules/exemplo_narrador.html']) {
  const full = path.join(ROOT, htmlRel);
  const html = fs.readFileSync(full, 'utf8');
  const scripts = [...html.matchAll(/<script(?:\s+src="([^"]*)")?>([\s\S]*?)<\/script>/gi)];
  let allLocalOk = true;
  scripts.forEach((m, i) => {
    if (m[1]) {
      const target = path.resolve(path.dirname(full), m[1]);
      if (!fs.existsSync(target)) {
        fail(`${htmlRel} script[${i}] ausente: ${m[1]}`);
        allLocalOk = false;
      }
    } else {
      try {
        new vm.Script(m[2], { filename: `${htmlRel}#script${i}` });
      } catch (e) {
        fail(`${htmlRel} inline[${i}]: ${e.message.split('\n')[0]}`);
        allLocalOk = false;
      }
    }
  });
  if (allLocalOk) ok(`${htmlRel} (${scripts.length} scripts OK)`);
}

console.log('\n[2] Roteiros & Exemplos JSON');
const exDir = path.join(ROOT, 'examples');
for (const f of fs.readdirSync(exDir).filter(x => x.endsWith('.json')).sort()) {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(exDir, f), 'utf8'));
    if (f.startsWith('roteiro_') && Array.isArray(data.scenes)) {
      const audit = HookEngine.auditTimeline(data.scenes);
      const summary = `${audit.score}/100 | silêncio inicial=${audit.initialSilenceSec}s | ${audit.hookCount} ganchos | média=${audit.avgSceneSec}s/cena`;
      if (audit.ok && audit.score >= 85) {
        ok(`${f} — ${summary}`);
      } else {
        warn(`${f} — ${summary}`);
        audit.issues.forEach(i => console.log(`      • [${i.level}] ${i.message}`));
      }
    } else {
      ok(`${f} (JSON válido)`);
    }
  } catch (e) {
    fail(`${f}: ${e.message}`);
  }
}

console.log('\n[3] Integridade de Áudios MP3');
for (const dir of ['outputs/narracoes', 'vendor/voices/ptbr']) {
  const fullDir = path.join(ROOT, dir);
  if (!fs.existsSync(fullDir)) continue;
  const seen = new Map();
  for (const f of fs.readdirSync(fullDir).filter(x => x.endsWith('.mp3')).sort()) {
    const info = inspectMp3(path.join(fullDir, f));
    if (info.frames === 0 || info.dur <= 0) {
      fail(`${dir}/${f}: CORROMPIDO/INVÁLIDO (${info.bytes} B, head=0x${info.head}, 0 frames MPEG)`);
    } else if (seen.has(info.sha)) {
      warn(`${dir}/${f}: duplicado de ${seen.get(info.sha)} (${info.dur}s)`);
    } else {
      seen.set(info.sha, f);
      ok(`${dir}/${f}: ${info.dur}s (${info.frames} frames, ${info.bytes} B)`);
    }
  }
}

console.log('\n[4] Sincronismo brasil_30s_audio.js ↔ outputs/narracoes/');
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'assets/js/brasil_30s_audio.js'), 'utf8'), sandbox);
const embedded = Object.keys(sandbox.window.BRASIL_30S_AUDIO || {});
const disk = fs.readdirSync(path.join(ROOT, 'outputs/narracoes')).filter(x => x.endsWith('.mp3')).map(x => x.replace(/\.mp3$/, ''));
const missEmb = disk.filter(k => !embedded.includes(k));
const missDisk = embedded.filter(k => !disk.includes(k));
if (missEmb.length === 0 && missDisk.length === 0) {
  ok(`${embedded.length} chaves sincronizadas 100%`);
} else {
  if (missEmb.length) fail(`Faltando em brasil_30s_audio.js: ${missEmb.join(', ')}`);
  if (missDisk.length) fail(`Faltando em outputs/narracoes/: ${missDisk.join(', ')}`);
}

console.log(`\nResumo: ${errors} erro(s), ${warnings} aviso(s).`);
process.exit(errors > 0 ? 1 : 0);
