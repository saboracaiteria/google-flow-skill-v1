#!/usr/bin/env node
'use strict';

/**
 * scripts/fix_mp4.js — Corrige MP4 fragmentado (fMP4) do Chrome Android
 * que aparece com "1 segundo" ao compartilhar no WhatsApp/Instagram/Galeria.
 *
 * Uso:
 *   OPENSSL_CONF=/dev/null node scripts/fix_mp4.js entrada.mp4 [saida.mp4]
 */

const fs = require('fs');
const path = require('path');
const { fixFragmentedMp4 } = require(path.join(__dirname, '../assets/js/mp4_fixer.js'));

const inPath = process.argv[2];
if (!inPath) {
  console.error('Uso: node scripts/fix_mp4.js <entrada.mp4> [saida.mp4]');
  process.exit(1);
}

const outPath = process.argv[3] || inPath.replace(/\.mp4$/i, '_FIXED.mp4');
const raw = fs.readFileSync(inPath);
const res = fixFragmentedMp4(raw);

if (!res.fixed) {
  console.log(`Nenhuma conversão necessária (${res.reason}).`);
  process.exit(0);
}

fs.writeFileSync(outPath, res.buffer);
console.log(`✅ MP4 corrigido: ${outPath}`);
console.log(`   Tamanho: ${raw.length} B -> ${res.buffer.length} B`);
console.log(`   Duração total: ${res.durationSec}s (${res.fragmentsRemoved} fragmentos convertidos em MP4 plano)`);
res.tracks.forEach(t => {
  console.log(`   Track ${t.id} (${t.type}): ${t.samples} samples | ${t.durationSec}s`);
});
