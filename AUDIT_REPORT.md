# AUDIT_REPORT.md — Auditoria Completa do `A3STUDIO`

> Data: 30/12/2026 • Total inspecionado: **257 arquivos** (excluindo `.git/` e `__pycache__/`)
> Contagem: `15 JS/MJS` • `11 JSON` • `3 HTML` • `36 PY` • mídia, docs e templates

## 1. Pronto para uso no Android (Node + Chrome)

| Arquivo / Pasta | Status | Função |
|---|---|---|
| `video_editor.html` | ✅ OK | Editor 9:16 responsivo com painel de Hooks (`0–100`), barra de progresso com `ETA` + `Cancelar`, restauração pós-export e `POST /api/save-video` |
| `server.js` | ✅ OK | Servidor local `127.0.0.1:8787` + `GET /api/ping` + `POST /api/save-video` (testado E2E em porta `8799`) |
| `assets/three.min.js`, `assets/GLTFLoader.js` | ✅ OK | Motor Three.js local (sintaxe OK) |
| `assets/js/procedural_audio.js` | ✅ OK | Motor de SFX 100% offline (`whoosh`, `sub_drop`, `pop`, `riser`, `clash`, `energy_crack`, `hook_impact`) |
| `assets/js/hook_engine.js` | ✅ OK | Motor de Hooks & Retenção (`expoOut`, `microFlashAlpha`, `drawHookBadge`, `auditTimeline`) |
| `assets/js/brasil_30s_renderer.js` | ✅ OK | Renderizador 2D procedural (5 cenas, hook `expo-out`, flash de corte, badges animados, lip-sync, balões) |
| `assets/js/brasil_30s_audio.js` | ✅ OK | 9 MP3s Polly embutidos em base64 (100% sincronizado com `outputs/narracoes/`) |
| `outputs/narracoes/brasil_c*.mp3` | ✅ OK | 9 arquivos MP3 reais e únicos (`ID3`, frames MPEG verificados) |
| `scripts/audit.js` | ✅ OK | Auditoria automatizada (`OPENSSL_CONF=/dev/null node scripts/audit.js`) |
| `modules/voice-narrator.js`, `modules/exemplo_narrador.html` | ✅ OK | Módulo standalone de voz pt-BR (só preview no Chrome; `MediaRecorder` não captura `speechSynthesis`) |
| `examples/roteiro_brasil_30s.json` | ✅ OK | **100/100** no `HookEngine` (`0.0s` silêncio inicial • 5 ganchos • média `4.04s`/cena) |
| `examples/roteiro_xadrez_bolha.json` | ⚠️ Alerta | JSON válido, mas sem MP3/renderizador local e **40/100** em ritmo (cenas de `6–12s` sem micro-cortes) |
| `examples/*.json` (4 arquivos Flow) | ✅ OK | JSONs válidos para CLI Python (`flow.py` no PC) |
| `vendor/voices/ptbr/*.mp3` | ❌ Corrompido | `feminina_francisca.mp3` e `masculina_antonio.mp3` iniciam com `0xefbfbd`, têm `0 frames MPEG` e hash idêntico (`33368a1444fa30ba`) — **substituir antes de usar** |

## 2. Requer PC / Python / Dependências Externas (não roda neste Android)

| Arquivo / Pasta | Quantidade / Motivo |
|---|---|
| `flow.py`, `setup.py`, `flow_provider/*.py` | Requer Python 3.10+, Playwright, Google Chrome desktop e sessão gráfica |
| `biblioteca/estilo-palito/ferramentas/*.py` | Scripts Python (`opencv-python`, `numpy`, `whisper`, `ffmpeg`, `yt-dlp`) |
| `biblioteca/estilo-palito/modelo/` | Template HyperFrames (`index.template.html` contém placeholders `{{...}}`, por isso não é HTML executável direto) |
| `biblioteca/remotion-problem-resolve-video/` | Projeto Remotion + React Three Fiber + scripts Python (referência e guias) |
| `vendor/bin/` | Vazio (sem `ffmpeg` embutido) |

## 3. Referências Legadas Ausentes

- A pasta `assets/projetos/` **não existe** neste repositório. Os presets antigos citados no código de `video_editor.html` (`parauapebas`, `canaa_megatrem`, `canaa_paradoxo`, `disjuntor_paulista`, `moju_pernas_cinzentas`, `mamao_tres_sexos`, `xadrez_bolha`, `steve_minecraft`, `stickman_historia`) não têm seus MP3s ou renderizadores aqui.
- `INVENTARIO.md` e `fruitstudio3d/MEMORY.md` referem-se a estados anteriores (`floww` / `CODEX-IDE`); o estado atual consolidado está em `MEMORY.md` e neste relatório.

## 4. Aprendizados dos Tutoriais Aplicados

- De `biblioteca/estilo-palito/referencias/estilo-palito.md`: abertura sem enrolação na primeira frase (`0,0s`), câmera nunca parada, curva `expo-out` nos cortes.
- De `biblioteca/estilo-palito/referencias/som.md`: SFX curto (`whoosh`/`pop`/`impacto`) nas transições e entradas (`assets/js/procedural_audio.js`).
- De `biblioteca/remotion-problem-resolve-video/SKILL.md`: mudanças visuais a cada 3–8s, legendas legíveis dentro das margens seguras 9:16 e duração da cena derivada do áudio medido (`HookEngine.auditTimeline` + `scripts/audit.js`).
