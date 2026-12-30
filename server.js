#!/usr/bin/env node
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const OUTPUTS_DIR = path.join(ROOT, 'outputs');
const HOST = '127.0.0.1';
const PORT = parseInt(process.env.PORT || '8787', 10);
const MAX_UPLOAD_BYTES = 250 * 1024 * 1024; // 250 MB

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.glb': 'model/gltf-binary',
  '.srt': 'text/plain; charset=utf-8'
};

function sanitizeSegment(raw, fallback) {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_');
  return cleaned && cleaned !== '.' && cleaned !== '..' ? cleaned : fallback;
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

const server = http.createServer((req, res) => {
  const parsed = new URL(req.url || '/', `http://${HOST}:${PORT}`);
  const pathname = decodeURIComponent(parsed.pathname);

  if (req.method === 'GET' && pathname === '/api/ping') {
    return sendJson(res, 200, { ok: true, outputsDir: OUTPUTS_DIR });
  }

  if (req.method === 'GET' && pathname === '/api/outputs') {
    const videos = [];
    const scanDir = (dir) => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          scanDir(full);
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase();
          if (ext === '.mp4' || ext === '.webm') {
            const st = fs.statSync(full);
            const rel = path.relative(ROOT, full).split(path.sep).join('/');
            videos.push({
              name: entry.name,
              project: path.basename(path.dirname(full)),
              relativePath: rel,
              bytes: st.size,
              mtime: st.mtimeMs
            });
          }
        }
      }
    };
    scanDir(OUTPUTS_DIR);
    videos.sort((a, b) => b.mtime - a.mtime);
    return sendJson(res, 200, { ok: true, videos });
  }

  if (req.method === 'DELETE' && pathname === '/api/delete-video') {
    const relParam = String(parsed.searchParams.get('path') || '').trim();
    if (!relParam) {
      return sendJson(res, 400, { ok: false, error: 'Parâmetro path obrigatório.' });
    }
    const resolvedTarget = path.resolve(ROOT, relParam);
    const ext = path.extname(resolvedTarget).toLowerCase();
    if (!resolvedTarget.startsWith(OUTPUTS_DIR + path.sep) || (ext !== '.mp4' && ext !== '.webm')) {
      return sendJson(res, 403, { ok: false, error: 'Só é permitido excluir arquivos .mp4/.webm dentro de outputs/.' });
    }
    if (!fs.existsSync(resolvedTarget)) {
      return sendJson(res, 404, { ok: false, error: 'Arquivo não encontrado.' });
    }
    try {
      fs.unlinkSync(resolvedTarget);
      console.log(`[delete-video] ${relParam}`);
      return sendJson(res, 200, { ok: true, deleted: relParam });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  // Exclui o projeto COMPLETO: pasta outputs/<projeto>/ (vídeos, imagens, assets),
  // arquivos avulsos informados em ?files=[...] e narrações com prefixo do projeto.
  if (req.method === 'DELETE' && pathname === '/api/delete-project') {
    const project = sanitizeSegment(parsed.searchParams.get('name'), '');
    const prefix = sanitizeSegment(parsed.searchParams.get('prefix'), '') || project;

    let extraFiles = [];
    const rawFiles = parsed.searchParams.get('files');
    if (rawFiles) {
      try {
        const arr = JSON.parse(rawFiles);
        if (Array.isArray(arr)) {
          extraFiles = arr.map((f) => String(f || '').trim()).filter(Boolean);
        }
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: 'Parâmetro files inválido (esperado JSON array).' });
      }
    }

    if (!project && extraFiles.length === 0 && !prefix) {
      return sendJson(res, 400, { ok: false, error: 'Informe name (projeto), prefix ou files.' });
    }

    const removedDirs = [];
    const removedFiles = [];
    const failed = [];

    const deleteInsideOutputs = (relPath) => {
      const normalized = String(relPath).replace(/\\/g, '/').replace(/^\.?\//, '');
      if (!normalized.startsWith('outputs/')) throw new Error('fora de outputs/');
      const target = path.resolve(ROOT, normalized);
      if (!target.startsWith(OUTPUTS_DIR + path.sep)) throw new Error('fora de outputs/');
      if (!fs.existsSync(target) || !fs.statSync(target).isFile()) return;
      fs.unlinkSync(target);
      removedFiles.push(path.relative(ROOT, target).split(path.sep).join('/'));
    };

    try {
      if (project) {
        const projectDir = path.join(OUTPUTS_DIR, project);
        if (projectDir === OUTPUTS_DIR) {
          return sendJson(res, 403, { ok: false, error: 'Nome de projeto inválido.' });
        }
        if (fs.existsSync(projectDir)) {
          if (typeof fs.rmSync === 'function') fs.rmSync(projectDir, { recursive: true, force: true });
          else fs.rmdirSync(projectDir, { recursive: true });
          removedDirs.push(`outputs/${project}/`);
        }
      }

      const prefixList = String(parsed.searchParams.get('prefix') || prefix || '')
        .split(',')
        .map((p) => sanitizeSegment(p, ''))
        .filter(Boolean);

      if (prefixList.length) {
        const narrDir = path.join(OUTPUTS_DIR, 'narracoes');
        if (fs.existsSync(narrDir)) {
          for (const entry of fs.readdirSync(narrDir, { withFileTypes: true })) {
            if (!entry.isFile()) continue;
            if (!prefixList.some((pfx) => entry.name.startsWith(pfx))) continue;
            const full = path.join(narrDir, entry.name);
            try {
              fs.unlinkSync(full);
              removedFiles.push(path.relative(ROOT, full).split(path.sep).join('/'));
            } catch (err) {
              failed.push({ path: full, error: err.message });
            }
          }
        }
      }

      for (const rel of extraFiles) {
        try {
          deleteInsideOutputs(rel);
        } catch (err) {
          failed.push({ path: rel, error: err.message });
        }
      }

      console.log(`[delete-project] ${project || '-'} | pastas: ${removedDirs.length} | arquivos: ${removedFiles.length}`);
      return sendJson(res, 200, { ok: true, project: project || null, removedDirs, removedFiles, failed });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  if (req.method === 'POST' && pathname === '/api/save-video') {
    const project = sanitizeSegment(parsed.searchParams.get('project'), 'projeto');
    const rawName = sanitizeSegment(path.basename(parsed.searchParams.get('name') || ''), 'video.webm');
    const ext = path.extname(rawName).toLowerCase();
    if (ext !== '.mp4' && ext !== '.webm') {
      return sendJson(res, 400, { ok: false, error: 'Formato inválido (use .mp4 ou .webm).' });
    }

    const targetDir = path.join(OUTPUTS_DIR, project);
    fs.mkdirSync(targetDir, { recursive: true });
    const targetPath = path.join(targetDir, rawName);

    let received = 0;
    let aborted = false;
    const out = fs.createWriteStream(targetPath);

    req.on('data', (chunk) => {
      received += chunk.length;
      if (received > MAX_UPLOAD_BYTES && !aborted) {
        aborted = true;
        out.destroy();
        fs.unlink(targetPath, () => {});
        sendJson(res, 413, { ok: false, error: 'Arquivo excede o limite de 250 MB.' });
        req.destroy();
      }
    });

    req.on('error', (err) => {
      if (aborted) return;
      aborted = true;
      out.destroy();
      fs.unlink(targetPath, () => {});
      sendJson(res, 500, { ok: false, error: err.message });
    });

    out.on('error', (err) => {
      if (aborted) return;
      aborted = true;
      sendJson(res, 500, { ok: false, error: err.message });
    });

    out.on('finish', () => {
      if (aborted) return;
      const relativePath = path.posix.join('outputs', project, rawName);
      console.log(`[save-video] ${relativePath} (${received} bytes)`);
      sendJson(res, 200, {
        ok: true,
        savedPath: targetPath,
        relativePath,
        bytes: received
      });
    });

    req.pipe(out);
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendJson(res, 405, { ok: false, error: 'Método não permitido.' });
  }

  const reqPath = pathname === '/' ? '/video_editor.html' : pathname;
  const resolved = path.resolve(ROOT, '.' + reqPath);
  if (!resolved.startsWith(ROOT + path.sep) && resolved !== ROOT) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Acesso negado');
  }

  fs.stat(resolved, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Arquivo não encontrado');
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': 'no-cache'
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(resolved).pipe(res);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`A3STUDIO Server ativo: http://${HOST}:${PORT}/video_editor.html`);
  console.log(`Vídeos exportados serão salvos em: ${OUTPUTS_DIR}`);
});
