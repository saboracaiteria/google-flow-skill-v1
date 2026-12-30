# MEMORY.md — Contexto Consolidado do Projeto (CODEX-IDE)

> Última consolidação de contexto: 30/12/2026 19:41

## 📌 Diretrizes e Decisões Arquiteturais
# MEMORY.md — CODEX-IDE (A3STUDIO)

## 1. Decisões arquiteturais e regras
- Exportação de vídeo em ambiente local/WebView sem exigir Chrome: `MediaRecorder` + `canvas.captureStream`, com download automático ou salvamento em `outputs/`.
- No Android, abertura do Chrome exige `intent://`; o diálogo nativo “Abrir aplicativo externo?” não pode ser estilizado.
- Modal/card de abertura do Chrome deve ter visual limpo, sem aparência de alerta/vírus.
- Regra: fora do Chrome, bloquear “⚡ Exportar” e “⚡ Gravar & Exportar Vídeo” e ativar “Exportar no Chrome”; dentro do Chrome, liberar exportação e ocultar/desabilitar “Exportar no Chrome”; detecção de ambiente deve evitar loop de popup.
- Exclusão de projeto deve apagar assets, vídeos e MP3 relacionados (correspondência por prefixo do nome), não apenas ocultar o preset.
- Separação de responsabilidades: scripts Node (ex.: `scripts/gen_tiktok_criar_apps.js`) geram apenas narração TTS (MP3 + JS embutido); renderização/exportação ocorre no navegador (`video_editor.html`, canvas + MediaRecorder). Nenhum script Node exporta vídeo.
- Portabilidade de Skill: depende das ferramentas disponíveis; ferramentas nativas do CODEX-IDE (`generate_image`, `flow_generate_image`, `browser_action`, `compile_android_apk`) e caminhos absolutos (`/storage/emulated/0/...`) não existem em outro modelo/PC e exigem substituição manual.

## 2. Arquivos e módulos
- `/storage/emulated/0/IDE-ANDROID/A3STUDIO/video_editor.html` — modificado/inspecionado; `autoLoadPreset` (linhas ~5039–5056) carrega preset no init; lógica de delete/ocultação (~4900–4960); `<select>` com `brasil_30s` marcado como `selected`; 3 ocorrências de localStorage/sessionStorage/indexedDB; 15 de `autoLoadPreset|presetSelect|storyboardPreset`.
- `/storage/emulated/0/IDE-ANDROID/A3STUDIO/` — repo git local, branch `main`, remote `origin` → `https://github.com/saboracaiteria/google-flow-skill-v1.git` (owner `saboracaiteria`).
- `README.md` — planejado/criar para packaging: abrir no CODEX-IDE, rodar `node server.js`, abrir `video_editor.html` no Chrome, gerar narrações.

## 3. Problemas resolvidos e validados
- Diagnóstico da persistência do preset “Brasil em 30 Segundos” após exclusão: provável causa é o `selected` hardcoded em `brasil_30s` + `autoLoadPreset` no init (resíduo em localStorage ainda não confirmado).
- Esclarecido que o commit `da7fab0` (338 arquivos, −42090 linhas) é apenas local, não enviado; inclui exclusões antigas (canaa, moju, mamao, stickman, xadrez) feitas em sessões anteriores.
- Verificado que a árvore de trabalho estava limpa.
- `GIT_TERMINAL_PROMPT=0 git push -u origin main` falhou (código 128): GitHub CLI não autenticado / sem credenciais; solução é adicionar token do GitHub em Settings.

## 4. Estado atual e pendências
- Pendente: corrigir persistência da capa/nome do projeto após exclusão (remover `selected` default e resíduos de storage/autoLoad).
- Pendente: empacotar o projeto (zip) excluindo `session/`, `outputs/`, `*.mp4`, `node_modules` (decidir sobre `.git`).
- Pendente: criar/atualizar `README.md` com instruções de replicação.
- Pendente: autenticar GitHub e executar `git push -u origin main`.
- [30/12/2026 19:41] A3STUDIO precisa ser replicável por outros modelos: docs obrigatórios na raiz são AGENTS.md (regras do estúdio local Node/Chrome, fluxo flow.py removido), COMECE_AQUI.md (como rodar) e COMO_CRIAR_NOVO_VIDEO.md (mapa técnico com números de linha: roteiro em examples/roteiro_*.json, vozes em VOICE_MAP dos scripts/gen_tiktok_*.js via TikTok TTS, áudio base64 em assets/js/*_audio.js, presets/clips em video_editor.html, PROJECT_NARRATION_PREFIXES). Ao mudar o editor, manter esses guias e o zip A3STUDIO-voxel-3d.zip atualizados.
