# AGENTS.md — Google Flow Skill v2

Este projeto é o **A3STUDIO**: estúdio de vídeo vertical 9:16 que roda no navegador (canvas 2D + `MediaRecorder`) com narração TTS embutida em base64. Leia `COMECE_AQUI.md` (como rodar) e `COMO_CRIAR_NOVO_VIDEO.md` (onde ficam roteiro, vozes, cenas, presets e renderer) antes de agir.

1. Rode tudo com Node.js 18+: `node server.js` e abra `http://127.0.0.1:8787/video_editor.html` no **Chrome**. A exportação do vídeo só funciona no Chrome (`MediaRecorder` + `canvas.captureStream`); WebView não exporta.
2. Nunca use `file://`: sem o servidor local o editor não salva nem apaga arquivos, e o `localStorage` é de outra origem (presets ocultos não valem lá).
3. `speechSynthesis` NÃO é gravado pelo `MediaRecorder`. A voz precisa ser MP3 real embutido em `assets/js/*_audio.js` (base64), resolvido pelo `audioKey` de cada clipe.
4. Vozes/narração: edite o roteiro em `examples/roteiro_*.json` e rode `OPENSSL_CONF="" node scripts/gen_tiktok_*.js` (Android/Termux) ou `node scripts/gen_tiktok_*.js` (PC). Precisa de internet (TikTok TTS). O script grava os MP3 em `outputs/narracoes/` e regrava o `assets/js/*_audio.js` correspondente.
5. Depois de regerar o áudio, copie as durações (`duration`/`start`/`end`) do JSON gerado para o bloco `clips` do preset em `video_editor.html` — as durações são fixas no editor e não se ajustam sozinhas.
6. Para criar um vídeo novo, siga o passo a passo numerado de `COMO_CRIAR_NOVO_VIDEO.md` (preset no `<select>`, bloco `if (preset === ...)`, `<script>` do áudio, `embeddedMaps`, banner de título, `PROJECT_NARRATION_PREFIXES`).
7. Não compartilhe `session/` (perfil/login do Google Flow). Não apague `outputs/` sem pedido explícito.

Importante: `python flow.py`, `setup.py`, `flow_provider/` e `vendor/bin/ffmpeg` NÃO existem mais neste repositório — a automação Python/Playwright do Google Flow foi removida. O `SKILL.md` é documentação legada daquela automação; o que funciona hoje é o estúdio local em Node descrito acima.
