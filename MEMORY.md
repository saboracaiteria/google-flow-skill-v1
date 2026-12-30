# MEMORY.md — Contexto Consolidado do Projeto (CODEX-IDE)

> Última consolidação de contexto: 30/12/2026 18:52

## 📌 Diretrizes e Decisões Arquiteturais
# MEMORY.md — Consolidado

## 1. Decisões arquiteturais e regras
- Exportação e geração de vídeo devem funcionar no ambiente local/WebView sem exigir Chrome; usar `MediaRecorder` + `canvas.captureStream`, com download automático ou salvamento em `outputs/`.
- No Android, WebView não abre Chrome por link comum; é necessário `intent://`. A confirmação “Abrir aplicativo externo?” é nativa do Android e não pode ser estilizada.
- O card/modal de abertura do Chrome deve ter visual limpo, sem aparência de alerta/vírus.
- Regra final solicitada: fora do Chrome, bloquear “⚡ Exportar” e “⚡ Gravar & Exportar Vídeo”; exibir/ativar “Exportar no Chrome”. Dentro do Chrome, liberar exportação e ocultar/desabilitar “Exportar no Chrome”.
- Reconhecimento de ambiente deve evitar loop de popup após abrir no Chrome.
- Exclusão de projeto no editor deve apagar assets e arquivos de vídeo relacionados, não apenas ocultar o preset.

## 2. Arquivos e módulos
- `/storage/emulated/0/IDE-ANDROID/A3STUDIO/video_editor.html`: modificado e inspecionado repetidamente; contém `btnExportVideo`, exportação rápida, `isEmbeddedWebView()`, `isChromeMobile()`/`isInChrome`, `getChromeIntentUrl`, `chromeGateModal`, `showChromeGateModal`, `openInChromeMobile`, `btnOpenInChrome`, `btnCopyChromeUrl`, `checkLocalServerStatus`, `initStudioTabs`, `autoLoadPreset`, handlers de exportação e lógica de exclusão de preset.
- `server.js` (mesmo projeto; caminho absoluto não registrado): inspecionado para exclusão de projetos; endpoint planejado `DELETE /api/delete-project?name=<project>` para remover `outputs/<project>/`.
- `outputs/` e `outputs/narracoes/`: inspecionados; projetos/assets ficam em `outputs/<project>/`.
- `flow.py`: apenas status verificado.

## 3. Problemas resolvidos e comportamentos validados
- Removido bloqueio inicial que impedia exportação em WebView/servidor offline.
- Modal `intent://` foi removido e depois restaurado com visual polido; usuário considerou o visual “bom”, mas o Chrome não abria.
- Identificado que `intent://` é tecnicamente necessário e que o popup nativo é inevitável.
- Corrigido loop em que o botão rápido reabria o modal do Chrome, mas isso causou regressão: Chrome deixou de ser chamado.
- Não validado pelo usuário: lógica final de bloqueio/liberação por ambiente e abertura do Chrome; houve relatos de botão “Exportar no Chrome” sumindo e botões não bloqueados.

## 4. Estado atual e pendências
- Pendente crítico: corrigir em `/storage/emulated/0/IDE-ANDROID/A3STUDIO/video_editor.html` a lógica exata de ambiente: fora do Chrome bloquear exportações e mostrar “Exportar no Chrome” via intent; dentro do Chrome liberar exportações e ocultar/desabilitar o botão Chrome; sem loop.
- Pendente: implementar exclusão real de projeto, apagando assets e vídeos em `outputs/<project>/`, com endpoint em `server.js` e chamada pelo editor.
- Última ação registrada foi inspeção do código de exclusão e de `server.js`; implementação final não concluída/confirmada.
