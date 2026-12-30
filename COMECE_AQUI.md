# A3STUDIO — Vídeo Voxel 3D direto no celular

Estúdio de vídeo vertical **9:16** que roda no navegador: cenas 3D/Voxel procedurais em canvas, narração TTS embutida (base64), legendas automáticas e exportação em vídeo via `MediaRecorder`. **Não precisa instalar bibliotecas** — só Node.js e Chrome.

---

## 1. Requisitos

| Item | Para quê |
|---|---|
| **Node.js 18+** | rodar o servidor local que salva os vídeos exportados |
| **Chrome** (obrigatório) | exportar/gravar o vídeo (`MediaRecorder`) — WebView não exporta |
| Internet | **só** ao gerar novas narrações (TTS). Com os áudios já embutidos, funciona offline |

---

## 2. Rodar em 3 passos (CODEX-IDE, celular ou PC)

1. Abra esta pasta no **CODEX-IDE** (ou abra um terminal nela, no PC).
2. Inicie o servidor local:
   ```
   node server.js
   ```
   Saída esperada:
   `A3STUDIO Server ativo: http://127.0.0.1:8787/video_editor.html`
3. Abra no **Chrome**: `http://127.0.0.1:8787/video_editor.html`

Pronto. No editor: escolha o roteiro no menu → **✨ Carregar** → **▶** para assistir → **⚡ Exportar**.

> Dica: use sempre `http://127.0.0.1:8787/video_editor.html`. Abrindo por `file://` o editor funciona, mas **não salva nem apaga arquivos** (o servidor não está no meio).

---

## 3. Roteiros prontos (presets)

| Preset | Duração | Estilo |
|---|---|---|
| 🧊 **Criar Apps 30s — Voxel 3D** | 33.07s | Voxel 3D isométrico procedural + narração pt-BR |
| 🧪 **Teste 20s** | 20.76s | Brasil em 20s (TikTok TTS) |
| 🇧🇷 **Brasil em 30s** | ~30s | 5 cenas, 3 vozes |

Cada preset já traz roteiro, cenas, tempos e áudio embutido — não precisa gerar nada para assistir e exportar.

---

## 4. Criar um roteiro novo / gerar narração (opcional)

1. Copie um roteiro de `examples/` e edite os textos (`roteiro_criar_apps_celular.json` é o do Voxel 3D).
2. Rode o gerador de narração:

   **Android / Termux:**
   ```
   OPENSSL_CONF="" node scripts/gen_tiktok_criar_apps.js
   ```
   **PC (Windows/Linux/macOS):**
   ```
   node scripts/gen_tiktok_criar_apps.js
   ```

O script baixa os MP3 para `outputs/narracoes/` **e** regrava `assets/js/criar_apps_celular_audio.js` (base64). É esse `.js` que o editor carrega para tocar offline — sem ele o vídeo fica mudo.

Outros geradores disponíveis: `scripts/gen_tiktok_brasil.js`, `scripts/gen_tiktok_teste_20s.js`.

> Para criar um vídeo **novo** (roteiro, vozes, cenas, renderer, checklist) leia **`COMO_CRIAR_NOVO_VIDEO.md`** — é o mapa técnico completo, escrito para pessoas e para modelos de IA.

---

## 5. Exportar o vídeo

- Use **⚡ Exportar** ou **⚡ Gravar & Exportar Vídeo** dentro do **Chrome**.
- Fora do Chrome o editor bloqueia e oferece **"Exportar no Chrome"** (o Android pede confirmação nativa "Abrir aplicativo externo?" — não é possível estilizar).
- O vídeo é salvo em `outputs/<projeto>/` e também baixado pelo navegador.

---

## 6. Excluir um projeto

O botão de excluir remove de verdade:

1. a pasta `outputs/<projeto>/` inteira (vídeos, imagens, assets);
2. os MP3 do projeto em `outputs/narracoes/` (prefixos `brasil_`, `teste20_`, `app30_`);
3. arquivos extras referenciados pelos clipes (validados para não sair de `outputs/`);
4. a opção do preset é escondida e o editor **não recarrega mais** esse projeto no boot.

> A exclusão de arquivos só acontece com o servidor local rodando (`http://127.0.0.1:8787`). Em `file://` a lista é limpa, mas os arquivos continuam no disco.

---

## 7. Estrutura do pacote

```
video_editor.html         editor completo (HTML+JS: timeline, canvas, legendas, exportação)
server.js                 servidor local (salva exports/uploads, exclui projetos)
assets/js/
  criar_apps_renderer.js  renderizador Voxel 3D (canvas isométrico, 5 cenas)
  criar_apps_celular_audio.js  narrações pt-BR embutidas (base64)
  brasil_30s_renderer.js  renderizador do preset Brasil
  hook_engine.js          ganchos sonoros
  mp4_fixer.js            correção de container MP4
examples/                 roteiros JSON
scripts/gen_tiktok_*.js   geradores de narração TTS
SKILL.md / MEMORY.md      manual e decisões técnicas do projeto
COMO_CRIAR_NOVO_VIDEO.md  guia técnico: roteiro, vozes, presets, renderer, checklist
```

---

## 8. Levar para o PC depois

Não precisa converter nada: é **HTML + JS puro + um arquivo Node**.

- No PC: instale Node 18+, rode `node server.js`, abra no Chrome.
- Edite `video_editor.html` em qualquer editor (VS Code, etc.). Os caminhos no código são relativos, então funciona em Windows, Linux e macOS.

---

## 9. O que NÃO vai neste pacote

- `outputs/` — vídeos e MP3 gerados por você;
- `session/` — perfil/login do Google Flow (**nunca compartilhe**);
- vídeos de teste exportados.

---

Licença: veja `LICENSE`.
