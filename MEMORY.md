# MEMORY.md — Contexto Consolidado do Projeto (CODEX-IDE)

> Última consolidação de contexto: 30/12/2026 19:31

## 📌 Diretrizes e Decisões Arquiteturais
# MEMORY.md — Consolidado

## 1. Decisões arquiteturais e regras
- Exportação de vídeo deve funcionar em ambiente local/WebView sem exigir Chrome, via `MediaRecorder` + `canvas.captureStream`, com download automático ou salvamento em `outputs/`.
- No Android, abertura do Chrome exige `intent://`; confirmação “Abrir aplicativo externo?” é nativa do Android e não pode ser estilizada.
- Card/modal de abertura do Chrome deve ter visual limpo, sem aparência de alerta/vírus.
- Regra final: fora do Chrome, bloquear “⚡ Exportar” e “⚡ Gravar & Exportar Vídeo” e ativar “Exportar no Chrome”; dentro do Chrome, liberar exportação e ocultar/desabilitar “Exportar no Chrome”.
- Reconhecimento de ambiente deve evitar loop de popup após abrir no Chrome.
- Exclusão de projeto deve apagar assets e arquivos de vídeo/MP3 relacionados (não apenas ocultar o preset), usando correspondência por prefixo do nome do projeto.
- **Separação de responsabilidades**: scripts Node (ex.: `scripts/gen_tiktok_criar_apps.js`) geram apenas narração TTS (MP3 + JS embutido); a renderização/exportação do vídeo ocorre no navegador (`video_editor.html`, canvas + MediaRecorder). Nenhum script Node exporta vídeo.

## 2. Arquivos e módulos
- `/storage/emulated/0/IDE-ANDROID/A3STUDIO/video_editor.html`: modificado/inspecionado; contém `btnExportVideo`, exportação rápida, `isEmbeddedWebView()`, `isChromeMobile()`/`isInChrome`, `getChromeIntentUrl`, `chromeGateModal`, `showChromeGateModal`, `openInChromeMobile`, `btnOpenInChrome`, `btnCopyChromeUrl`, `checkLocalServerStatus`, `initStudioTabs`, `autoLoadPreset`, handlers de exportação e lógica de exclusão de preset (11 ocorrências de `purgeProjectFiles|collectProjectAssetPaths|delete-project|btnDeletePreset`).
- `server.js`: endpoint `delete-project` (2 ocorrências); limpeza em `outputs/narracoes` por `entry.name.startsWith(prefix)`.
- `examples/roteiro_criar_apps_celular.json`: criado e ajustado para exatamente 30s (5 cenas × 6s), estilo Voxel 3D, tema “criação de aplicativos pelo celular”, ambientes `espaco`, `cidade`, `natureza`, narração `br_001`; sincronizado posteriormente para 33.07s reais.
- `examples/roteiro_teste_20s.json`: existente, inspecionado.
- `scripts/gen_tiktok_criar_apps.js`: criado; sintetiza 5 áudios TikTok TTS (`app30_c1..c5`) e embute em `assets/js/criar_apps_celular_audio.js`.
- `scripts/gen_tiktok_teste_20s.js`: existente/referência.
- `assets/js/criar_apps_celular_audio.js`: gerado com os 5 MP3s em base64.
- `outputs/narracoes/`: contém apenas os MP3 gerados; nenhum vídeo exportado.

## 3. Problemas resolvidos e comportamentos validados
- Falha do Node ao rodar o script de TTS (erro de OpenSSL): contornada com `OPENSSL_CONF="" node scripts/gen_tiktok_criar_apps.js`.
- “Vídeo não gerou nada”: diagnosticado que `gen_tiktok_criar_apps.js` só gerou narração; a exportação do vídeo depende de abertura do `video_editor.html` no navegador e execução do fluxo de export/MediaRecorder — não houve exportação no browser.
- Fluxo de exclusão de projeto: verificado que backend remove narrações por prefixo (`startsWith`); confirmação completa do usuário ainda pendente.

## 4. Estado atual e pendências
- Roteiro Voxel 3D de 30s e narrações MP3 prontos; vídeo final **não renderizado/exportado**.
- Pendente: abrir `video_editor.html` no Chrome, carregar `examples/roteiro_criar_apps_celular.json`, executar exportação e confirmar MP4 em `outputs/`.
- Pendente: validar de fato a limpeza de MP3/assets ao clicar em “excluir projeto” (inspeção de `purgeProjectFiles`/prefixo ficou incompleta no histórico).
