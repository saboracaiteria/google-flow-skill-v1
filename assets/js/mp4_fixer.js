/* Mp4Fixer — Converte MP4 fragmentado (fMP4) do MediaRecorder do Chrome Android
 * em MP4 padrão não-fragmentado (fast-start: ftyp -> moov -> mdat) com durações
 * exatas em mvhd/tkhd/mdhd e tabelas stts/stsc/stsz/stco/stss completas.
 *
 * Resolve o bug clássico do Chrome Android onde mdhd.duration recebe milissegundos
 * em vez de ticks (ex.: 21515 / 30000 = 0.717s -> WhatsApp/Galeria mostram "0:01"!).
 * Funciona 100% offline no navegador e em Node.js (zero dependências).
 */
(function (root) {
  'use strict';

  function u32(v, o) {
    return ((v[o] << 24) >>> 0) + (v[o + 1] << 16) + (v[o + 2] << 8) + v[o + 3];
  }
  function i32(v, o) {
    return (v[o] << 24) | (v[o + 1] << 16) | (v[o + 2] << 8) | v[o + 3];
  }
  function u64(v, o) {
    return u32(v, o) * 4294967296 + u32(v, o + 4);
  }
  function w32(out, o, val) {
    const n = val >>> 0;
    out[o] = (n >>> 24) & 0xff;
    out[o + 1] = (n >>> 16) & 0xff;
    out[o + 2] = (n >>> 8) & 0xff;
    out[o + 3] = n & 0xff;
  }
  function w64(out, o, val) {
    const hi = Math.floor(val / 4294967296);
    const lo = val >>> 0;
    w32(out, o, hi);
    w32(out, o + 4, lo);
  }
  function ascii(v, o, len) {
    let s = '';
    for (let i = 0; i < len; i++) s += String.fromCharCode(v[o + i]);
    return s;
  }
  function wAscii(out, o, str) {
    for (let i = 0; i < str.length; i++) out[o + i] = str.charCodeAt(i) & 0xff;
  }

  function makeBox(type, payloadParts) {
    let payloadLen = 0;
    for (let i = 0; i < payloadParts.length; i++) payloadLen += payloadParts[i].length;
    const out = new Uint8Array(8 + payloadLen);
    w32(out, 0, out.length);
    wAscii(out, 4, type);
    let p = 8;
    for (let i = 0; i < payloadParts.length; i++) {
      out.set(payloadParts[i], p);
      p += payloadParts[i].length;
    }
    return out;
  }

  function makeFullBox(type, version, flags, body) {
    const hdr = new Uint8Array(4);
    hdr[0] = version & 0xff;
    hdr[1] = (flags >>> 16) & 0xff;
    hdr[2] = (flags >>> 8) & 0xff;
    hdr[3] = flags & 0xff;
    return makeBox(type, [hdr, body]);
  }

  function walkBoxes(buf, start, end, cb) {
    let off = start;
    while (off + 8 <= end) {
      let size = u32(buf, off);
      const type = ascii(buf, off + 4, 4);
      let hdr = 8;
      if (size === 1) {
        if (off + 16 > end) break;
        size = u64(buf, off + 8);
        hdr = 16;
      } else if (size === 0) {
        size = end - off;
      }
      if (size < hdr || off + size > end) break;
      cb(type, off, hdr, size);
      off += size;
    }
  }

  function findChild(buf, start, end, targetType) {
    let found = null;
    walkBoxes(buf, start, end, (type, off, hdr, size) => {
      if (!found && type === targetType) found = { type, off, hdr, size };
    });
    return found;
  }

  function patchMvhd(raw, timescale, duration) {
    const out = new Uint8Array(raw);
    const ver = out[8];
    if (ver === 1) {
      w32(out, 28, timescale);
      w64(out, 32, duration);
    } else {
      w32(out, 20, timescale);
      w32(out, 24, duration);
    }
    return out;
  }

  function patchTkhd(raw, duration) {
    const out = new Uint8Array(raw);
    const ver = out[8];
    if (ver === 1) {
      w64(out, 36, duration);
    } else {
      w32(out, 28, duration);
    }
    return out;
  }

  function patchMdhd(raw, timescale, duration) {
    const out = new Uint8Array(raw);
    const ver = out[8];
    if (ver === 1) {
      w32(out, 28, timescale);
      w64(out, 32, duration);
    } else {
      w32(out, 20, timescale);
      w32(out, 24, duration);
    }
    return out;
  }

  function buildStts(samples) {
    const entries = [];
    for (let i = 0; i < samples.length; i++) {
      const d = Math.max(0, samples[i].duration >>> 0);
      if (entries.length > 0 && entries[entries.length - 1][1] === d) {
        entries[entries.length - 1][0]++;
      } else {
        entries.push([1, d]);
      }
    }
    const body = new Uint8Array(4 + entries.length * 8);
    w32(body, 0, entries.length);
    for (let i = 0; i < entries.length; i++) {
      w32(body, 4 + i * 8, entries[i][0]);
      w32(body, 8 + i * 8, entries[i][1]);
    }
    return makeFullBox('stts', 0, 0, body);
  }

  function buildStsc(chunks) {
    const entries = [];
    for (let i = 0; i < chunks.length; i++) {
      const count = chunks[i].sampleCount;
      if (entries.length === 0 || entries[entries.length - 1].count !== count) {
        entries.push({ firstChunk: i + 1, count });
      }
    }
    const body = new Uint8Array(4 + entries.length * 12);
    w32(body, 0, entries.length);
    for (let i = 0; i < entries.length; i++) {
      w32(body, 4 + i * 12, entries[i].firstChunk);
      w32(body, 8 + i * 12, entries[i].count);
      w32(body, 12 + i * 12, 1); // sample_description_index = 1
    }
    return makeFullBox('stsc', 0, 0, body);
  }

  function buildStsz(samples) {
    const body = new Uint8Array(8 + samples.length * 4);
    w32(body, 0, 0); // variable sample sizes
    w32(body, 4, samples.length);
    for (let i = 0; i < samples.length; i++) {
      w32(body, 8 + i * 4, samples[i].size >>> 0);
    }
    return makeFullBox('stsz', 0, 0, body);
  }

  function buildStco(chunkOffsets) {
    const body = new Uint8Array(4 + chunkOffsets.length * 4);
    w32(body, 0, chunkOffsets.length);
    for (let i = 0; i < chunkOffsets.length; i++) {
      w32(body, 4 + i * 4, chunkOffsets[i] >>> 0);
    }
    return makeFullBox('stco', 0, 0, body);
  }

  function buildStss(samples) {
    const syncs = [];
    for (let i = 0; i < samples.length; i++) {
      if (samples[i].isSync) syncs.push(i + 1);
    }
    if (syncs.length === 0 || syncs.length === samples.length) return null;
    const body = new Uint8Array(4 + syncs.length * 4);
    w32(body, 0, syncs.length);
    for (let i = 0; i < syncs.length; i++) {
      w32(body, 4 + i * 4, syncs[i]);
    }
    return makeFullBox('stss', 0, 0, body);
  }

  function buildCtts(samples) {
    const hasNonZero = samples.some(s => s.cto !== 0);
    if (!hasNonZero) return null;
    const entries = [];
    for (let i = 0; i < samples.length; i++) {
      const c = samples[i].cto | 0;
      if (entries.length > 0 && entries[entries.length - 1][1] === c) {
        entries[entries.length - 1][0]++;
      } else {
        entries.push([1, c]);
      }
    }
    const body = new Uint8Array(4 + entries.length * 8);
    w32(body, 0, entries.length);
    for (let i = 0; i < entries.length; i++) {
      w32(body, 4 + i * 8, entries[i][0]);
      w32(body, 8 + i * 8, entries[i][1] >>> 0);
    }
    return makeFullBox('ctts', 1, 0, body);
  }

  function parseMoovTracks(buf, moov) {
    const mvhd = findChild(buf, moov.off + moov.hdr, moov.off + moov.size, 'mvhd');
    if (!mvhd) return null;
    const mvhdVer = buf[mvhd.off + 8];
    const mvhdTimescale = mvhdVer === 1 ? u32(buf, mvhd.off + 28) : u32(buf, mvhd.off + 20);
    const mvhdRaw = buf.subarray(mvhd.off, mvhd.off + mvhd.size);

    const tracks = [];
    const trexDefaults = {};
    const mvex = findChild(buf, moov.off + moov.hdr, moov.off + moov.size, 'mvex');
    if (mvex) {
      walkBoxes(buf, mvex.off + mvex.hdr, mvex.off + mvex.size, (t, o) => {
        if (t === 'trex') {
          const tid = u32(buf, o + 12);
          trexDefaults[tid] = {
            duration: u32(buf, o + 20),
            size: u32(buf, o + 24),
            flags: u32(buf, o + 28)
          };
        }
      });
    }

    walkBoxes(buf, moov.off + moov.hdr, moov.off + moov.size, (type, off, hdr, size) => {
      if (type !== 'trak') return;
      const tkhd = findChild(buf, off + hdr, off + size, 'tkhd');
      const mdia = findChild(buf, off + hdr, off + size, 'mdia');
      if (!tkhd || !mdia) return;
      const mdhd = findChild(buf, mdia.off + mdia.hdr, mdia.off + mdia.size, 'mdhd');
      const hdlr = findChild(buf, mdia.off + mdia.hdr, mdia.off + mdia.size, 'hdlr');
      const minf = findChild(buf, mdia.off + mdia.hdr, mdia.off + mdia.size, 'minf');
      if (!mdhd || !hdlr || !minf) return;
      const stbl = findChild(buf, minf.off + minf.hdr, minf.off + minf.size, 'stbl');
      if (!stbl) return;
      const stsd = findChild(buf, stbl.off + stbl.hdr, stbl.off + stbl.size, 'stsd');
      if (!stsd) return;

      const tkhdVer = buf[tkhd.off + 8];
      const trackId = tkhdVer === 1 ? u32(buf, tkhd.off + 28) : u32(buf, tkhd.off + 20);
      const mdhdVer = buf[mdhd.off + 8];
      const mdhdTimescale = mdhdVer === 1 ? u32(buf, mdhd.off + 28) : u32(buf, mdhd.off + 20);
      const handlerType = ascii(buf, hdlr.off + 16, 4);

      const minfOtherBoxes = [];
      walkBoxes(buf, minf.off + minf.hdr, minf.off + minf.size, (t, o, h, s) => {
        if (t !== 'stbl') minfOtherBoxes.push(buf.subarray(o, o + s));
      });
      const trakOtherBoxes = [];
      walkBoxes(buf, off + hdr, off + size, (t, o, h, s) => {
        if (t !== 'tkhd' && t !== 'mdia' && t !== 'edts') trakOtherBoxes.push(buf.subarray(o, o + s));
      });
      const mdiaOtherBoxes = [];
      walkBoxes(buf, mdia.off + mdia.hdr, mdia.off + mdia.size, (t, o, h, s) => {
        if (t !== 'mdhd' && t !== 'minf') mdiaOtherBoxes.push(buf.subarray(o, o + s));
      });

      tracks.push({
        trackId,
        handlerType,
        tkhdRaw: buf.subarray(tkhd.off, tkhd.off + tkhd.size),
        mdhdRaw: buf.subarray(mdhd.off, mdhd.off + mdhd.size),
        mdhdTimescale,
        stsdRaw: buf.subarray(stsd.off, stsd.off + stsd.size),
        minfOtherBoxes,
        mdiaOtherBoxes,
        trakOtherBoxes,
        defaults: trexDefaults[trackId] || { duration: 0, size: 0, flags: 0 },
        samples: [],
        chunks: []
      });
    });

    return { mvhdRaw, mvhdTimescale, tracks, hasMvex: !!mvex };
  }

  function buildFtyp() {
    const body = new Uint8Array(24);
    wAscii(body, 0, 'isom');
    w32(body, 4, 512);
    wAscii(body, 8, 'isom');
    wAscii(body, 12, 'iso2');
    wAscii(body, 16, 'avc1');
    wAscii(body, 20, 'mp41');
    return makeBox('ftyp', [body]);
  }

  function fixFragmentedMp4(input) {
    const buf = input instanceof Uint8Array ? input : new Uint8Array(input);
    const moov = findChild(buf, 0, buf.length, 'moov');
    if (!moov) return { buffer: buf, fixed: false, reason: 'no_moov' };

    const moofCount = [];
    walkBoxes(buf, 0, buf.length, (type, off, hdr, size) => {
      if (type === 'moof') moofCount.push({ off, hdr, size });
    });
    if (moofCount.length === 0) return { buffer: buf, fixed: false, reason: 'not_fragmented' };

    const parsed = parseMoovTracks(buf, moov);
    if (!parsed || parsed.tracks.length === 0) {
      return { buffer: buf, fixed: false, reason: 'no_tracks' };
    }

    const trackById = {};
    parsed.tracks.forEach(tr => { trackById[tr.trackId] = tr; });

    // Coleta samples e chunks em ordem física (interleaved) para fast-start e seek suave
    const chunkList = [];
    let mdatPayloadBytes = 0;

    for (let mi = 0; mi < moofCount.length; mi++) {
      const moof = moofCount[mi];
      walkBoxes(buf, moof.off + moof.hdr, moof.off + moof.size, (t2, o2, h2, s2) => {
        if (t2 !== 'traf') return;
        const tfhd = findChild(buf, o2 + h2, o2 + s2, 'tfhd');
        if (!tfhd) return;
        const tfhdFlags = (buf[tfhd.off + 9] << 16) | (buf[tfhd.off + 10] << 8) | buf[tfhd.off + 11];
        const tid = u32(buf, tfhd.off + 12);
        const tr = trackById[tid];
        if (!tr) return;

        let p = tfhd.off + 16;
        let baseDataOffset = (tfhdFlags & 0x020000) ? moof.off : moof.off;
        if (tfhdFlags & 0x000001) { baseDataOffset = u64(buf, p); p += 8; }
        if (tfhdFlags & 0x000002) { p += 4; }
        const defDur = (tfhdFlags & 0x000008) ? u32(buf, (p += 4) - 4) : tr.defaults.duration;
        const defSz = (tfhdFlags & 0x000010) ? u32(buf, (p += 4) - 4) : tr.defaults.size;
        const defFlags = (tfhdFlags & 0x000020) ? u32(buf, (p += 4) - 4) : tr.defaults.flags;

        walkBoxes(buf, o2 + h2, o2 + s2, (t3, o3, h3, s3) => {
          if (t3 !== 'trun') return;
          const trunFlags = (buf[o3 + 9] << 16) | (buf[o3 + 10] << 8) | buf[o3 + 11];
          const count = u32(buf, o3 + 12);
          if (count === 0) return;

          let q = o3 + 16;
          const dataOff = (trunFlags & 0x000001) ? i32(buf, (q += 4) - 4) : 0;
          const firstFlags = (trunFlags & 0x000004) ? u32(buf, (q += 4) - 4) : null;
          const hasDur = !!(trunFlags & 0x000100);
          const hasSz = !!(trunFlags & 0x000200);
          const hasFlags = !!(trunFlags & 0x000400);
          const hasCto = !!(trunFlags & 0x000800);

          let samplePos = baseDataOffset + dataOff;
          if (samplePos < 0 || samplePos > buf.length) {
            throw new Error(`Offset inválido em trun (track ${tid}, pos ${samplePos})`);
          }

          const chunkStart = samplePos;
          let chunkBytes = 0;

          for (let i = 0; i < count; i++) {
            const dur = hasDur ? u32(buf, (q += 4) - 4) : defDur;
            const sz = hasSz ? u32(buf, (q += 4) - 4) : defSz;
            let fl = hasFlags ? u32(buf, (q += 4) - 4) : ((i === 0 && firstFlags !== null) ? firstFlags : defFlags);
            const cto = hasCto ? i32(buf, (q += 4) - 4) : 0;
            if (samplePos + sz > buf.length) {
              throw new Error(`Sample truncado (track ${tid}, pos ${samplePos}, size ${sz})`);
            }
            // No Chrome fMP4: bit 16 (0x10000 = sample_is_non_sync_sample) indica P-frame;
            // se bit 25 (0x02000000 = depends_on=2) ou !nonSync -> sync/keyframe.
            const isSync = tr.handlerType === 'vide'
              ? (((fl & 0x00010000) === 0) && (((fl & 0x02000000) !== 0) || (fl & 0x00010000) === 0))
              : true;

            tr.samples.push({
              duration: dur,
              size: sz,
              cto,
              isSync: tr.handlerType === 'vide' ? (i === 0 && firstFlags !== null ? ((firstFlags & 0x00010000) === 0) : ((fl & 0x00010000) === 0 && fl !== 0)) : true
            });
            samplePos += sz;
            chunkBytes += sz;
          }

          const chunkRef = {
            track: tr,
            srcStart: chunkStart,
            byteLength: chunkBytes,
            sampleCount: count,
            relOffset: mdatPayloadBytes
          };
          tr.chunks.push(chunkRef);
          chunkList.push(chunkRef);
          mdatPayloadBytes += chunkBytes;
        });
      });
    }

    const activeTracks = parsed.tracks.filter(tr => tr.samples.length > 0 && tr.chunks.length > 0);
    if (activeTracks.length === 0) {
      return { buffer: buf, fixed: false, reason: 'no_samples' };
    }

    const ftypBox = buildFtyp();
    const mvhdTs = parsed.mvhdTimescale || 1000;
    let maxMvhdDur = 0;

    function buildMoovWithOffsets(mdatDataStartOffset) {
      const trakBoxes = activeTracks.map(tr => {
        let mdhdDur = 0;
        for (let i = 0; i < tr.samples.length; i++) mdhdDur += tr.samples[i].duration;
        const tkhdDur = Math.round((mdhdDur / (tr.mdhdTimescale || 1)) * mvhdTs);
        if (tkhdDur > maxMvhdDur) maxMvhdDur = tkhdDur;

        const chunkOffsets = tr.chunks.map(ch => mdatDataStartOffset + ch.relOffset);
        const stblChildren = [tr.stsdRaw, buildStts(tr.samples)];
        const ctts = buildCtts(tr.samples);
        if (ctts) stblChildren.push(ctts);
        if (tr.handlerType === 'vide') {
          const stss = buildStss(tr.samples);
          if (stss) stblChildren.push(stss);
        }
        stblChildren.push(buildStsc(tr.chunks), buildStsz(tr.samples), buildStco(chunkOffsets));

        const stblBox = makeBox('stbl', stblChildren);
        const minfBox = makeBox('minf', [...tr.minfOtherBoxes, stblBox]);
        const mdhdBox = patchMdhd(tr.mdhdRaw, tr.mdhdTimescale, mdhdDur);
        const mdiaBox = makeBox('mdia', [mdhdBox, ...tr.mdiaOtherBoxes, minfBox]);
        const tkhdBox = patchTkhd(tr.tkhdRaw, tkhdDur);
        return makeBox('trak', [tkhdBox, ...tr.trakOtherBoxes, mdiaBox]);
      });

      const mvhdBox = patchMvhd(parsed.mvhdRaw, mvhdTs, maxMvhdDur);
      return makeBox('moov', [mvhdBox, ...trakBoxes]);
    }

    // 1ª passada para calcular o tamanho exato do moov (stco aponta após ftyp + moov + mdatHdr)
    maxMvhdDur = 0;
    const moovProbe = buildMoovWithOffsets(0);
    const mdatHeaderSize = 8;
    const mdatDataStart = ftypBox.length + moovProbe.length + mdatHeaderSize;

    // 2ª passada com os offsets absolutos finais
    maxMvhdDur = 0;
    const moovFinal = buildMoovWithOffsets(mdatDataStart);
    if (moovFinal.length !== moovProbe.length) {
      throw new Error('Tamanho do moov variou inesperadamente.');
    }

    const totalSize = ftypBox.length + moovFinal.length + mdatHeaderSize + mdatPayloadBytes;
    const out = new Uint8Array(totalSize);
    let pos = 0;
    out.set(ftypBox, pos); pos += ftypBox.length;
    out.set(moovFinal, pos); pos += moovFinal.length;
    w32(out, pos, mdatHeaderSize + mdatPayloadBytes);
    wAscii(out, pos + 4, 'mdat');
    pos += mdatHeaderSize;

    for (let i = 0; i < chunkList.length; i++) {
      const ch = chunkList[i];
      out.set(buf.subarray(ch.srcStart, ch.srcStart + ch.byteLength), pos);
      pos += ch.byteLength;
    }

    return {
      buffer: out,
      fixed: true,
      durationSec: Number((maxMvhdDur / mvhdTs).toFixed(3)),
      fragmentsRemoved: moofCount.length,
      tracks: activeTracks.map(tr => {
        const mdhdDur = tr.samples.reduce((a, s) => a + s.duration, 0);
        return {
          id: tr.trackId,
          type: tr.handlerType,
          samples: tr.samples.length,
          durationSec: Number((mdhdDur / (tr.mdhdTimescale || 1)).toFixed(3))
        };
      })
    };
  }

  root.Mp4Fixer = { fixFragmentedMp4 };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.Mp4Fixer;
  }
})(typeof window !== 'undefined' ? window : globalThis);
