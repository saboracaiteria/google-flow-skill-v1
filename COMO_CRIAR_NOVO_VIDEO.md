# COMO CRIAR UM VÍDEO NOVO — Guia técnico (para humanos e para modelos de IA)

Este guia existe para que **qualquer modelo de IA (ou pessoa)** que receba este projeto saiba
exatamente onde mexer: onde ficam as vozes, onde se escreve o roteiro, onde o vídeo é montado.

> Leia também: `COMECE_AQUI.md` (como rodar) e `AGENTS.md` (regras do projeto).

---

## 0. Visão geral do fluxo

```
1) ROTEIRO            examples/roteiro_<projeto>.json        (cenas, falas, legendas)
        │
        ▼
2) VOZES (TTS)        scripts/gen_tiktok_<projeto>.js
        ├─ baixa MP3  → outputs/narracoes/<audioKey>.mp3
        └─ regrava    → assets/js/<projeto>_audio.js   (base64, toca OFFLINE)
        │
        ▼
3) MONTAGEM           video_editor.html
        ├─ <option> do preset (dropdown)
        ├─ bloco `if (preset === '<chave>') { clips = [...] }`
        ├─ renderer do visual: assets/js/<projeto>_renderer.js
        └─ banner de título (drawVideoTitleBanner)
        │
        ▼
4) EXPORTAÇÃO         Chrome → ✨ Carregar → ▶ → ⚡ Exportar
        └─ MediaRecorder (canvas.captureStream) → outputs/<projeto>/*.mp4 + download
```

---

## 1. Mapa do código (onde está cada coisa)

| O que você quer mudar | Arquivo | Localização |
|---|---|---|
| Texto falado (roteiro) | `examples/roteiro_criar_apps_celular.json` | `scenes[].dialogue[].text` |
| Legendas na tela | mesmo arquivo | `scenes[].subtitleCues[].text` |
| Vozes (IDs do TikTok TTS) | `scripts/gen_tiktok_criar_apps.js` | `VOICE_MAP` (linha 15) |
| Endpoint do TTS | `scripts/gen_tiktok_criar_apps.js` | `TTS_URL` (linha 14) |
| Onde o gerador lê/escreve | `scripts/gen_tiktok_criar_apps.js` | linhas 7–12 (`ROOT`, `OUT_DIR`, `ROTEIRO_PATH`, `AUDIO_JS_PATH`, `AUDIO_GLOBAL`, `OVERLAY_TITLE`) |
| MP3 gerados | `outputs/narracoes/` | `<audioKey>.mp3` |
| Áudio embutido (offline) | `assets/js/criar_apps_celular_audio.js` | `window.CRIAR_APPS_CELULAR_AUDIO = { audioKey: "data:audio/mpeg;base64,..." }` |
| `<script>` que carrega o áudio | `video_editor.html` | linhas 43–45 |
| Lista de presets no dropdown | `video_editor.html` | linhas 851–854 |
| Cenas (durações, títulos, audioKey) | `video_editor.html` | linhas 3817–3906 (`if (preset === 'criar_apps_30s')`) |
| Renderer do visual Voxel | `assets/js/criar_apps_renderer.js` | `window.CriarAppsRenderer.render(ctx, w, h, clipIndex, clipElapsed, clipDuration, clip)` |
| Chamada do renderer | `video_editor.html` | ~1850 |
| Título/tag sobre o vídeo | `video_editor.html` | ~2108–2116 (`drawVideoTitleBanner`) |
| Resolução do áudio por `audioKey` | `video_editor.html` | ~3238 (`embeddedMaps`) |
| Prefixos apagados ao excluir projeto | `video_editor.html` | ~5010 (`PROJECT_NARRATION_PREFIXES`) |
| Servidor local (salvar/excluir) | `server.js` | porta 8787 |

---

## 2. Estrutura do roteiro JSON

```json
{
  "project": "criar_apps_30s",
  "voice_provider": "tiktok_tts",
  "characters": {
    "narrador": { "name": "Narrador", "tiktok_voice": "br_001" }
  },
  "scenes": [
    {
      "id": 1,
      "title": "Cena 1: O Poder na Palma da Mão",
      "duration": 6.61,
      "modelKey": "criar_apps_30s",
      "environment": "espaco",
      "dialogue": [
        { "speaker": "narrador", "audioKey": "app30_c1_narrador", "text": "Crie apps profissionais..." }
      ],
      "subtitleCues": [
        { "start": 0.0, "end": 6.61, "text": "Crie apps profissionais em Voxel 3D direto do celular!" }
      ]
    }
  ]
}
```

Regras:
- `audioKey` é único e segue `<prefixo>_c<cenário>_<speaker>` (ex.: `app30_c1_narrador`).
  O **prefixo** (`app30_`, `brasil_`, `teste20_`) é o que a exclusão de projeto usa para apagar os MP3.
- `duration`, `start` e `end` são **recalculados pelo gerador** a partir da duração real dos MP3.
  Depois de rodar o gerador, copie os valores novos para o bloco `clips` do `video_editor.html`.
- `subtitleCues`: um por turno de fala, na mesma ordem de `dialogue`.

---

## 3. Passo a passo — criar um vídeo novo (mesma estética Voxel)

```bash
# 1) copiar roteiro e gerador
cp examples/roteiro_criar_apps_celular.json examples/roteiro_meu_video.json
cp scripts/gen_tiktok_criar_apps.js      scripts/gen_tiktok_meu_video.js
```

2. Editar `examples/roteiro_meu_video.json`: textos das falas, legendas, títulos e trocar o
   prefixo dos `audioKey` (ex.: `app30_` → `meuvid_`).

3. Editar `scripts/gen_tiktok_meu_video.js` (só o topo, linhas 7–15):
   ```js
   const ROTEIRO_PATH  = path.join(ROOT, 'examples', 'roteiro_meu_video.json');
   const AUDIO_JS_PATH = path.join(ROOT, 'assets', 'js', 'meu_video_audio.js');
   const AUDIO_GLOBAL  = 'MEU_VIDEO_AUDIO';
   const OVERLAY_TITLE = 'TITULO DO MEU VIDEO';
   const VOICE_MAP     = { narrador: 'br_001' };
   ```
   Ajuste também o prefixo dos arquivos em `OUT_DIR` (`outputs/narracoes/meuvid_*.mp3`) se o
   gerador montar o nome a partir do `audioKey` — se montar, nada a fazer.

4. Gerar as vozes (precisa de internet):
   ```bash
   # Android / Termux (obrigatório o OPENSSL_CONF)
   OPENSSL_CONF="" node scripts/gen_tiktok_meu_video.js

   # PC (Windows / Linux / macOS)
   node scripts/gen_tiktok_meu_video.js
   ```
   Saída esperada: um MP3 por fala em `outputs/narracoes/` + o arquivo
   `assets/js/meu_video_audio.js` com todos os áudios em base64, e no terminal a duração real
   de cada cena.

5. Em `video_editor.html`:
   - linha ~45: adicionar `<script src="assets/js/meu_video_audio.js"></script>`;
   - linha ~3238: incluir `window.MEU_VIDEO_AUDIO` no array `embeddedMaps`;
   - linha ~853: adicionar `<option value="meu_video_30s">🎬 Meu Vídeo</option>`;
   - linha ~3817: duplicar o bloco `if (preset === 'criar_apps_30s') { ... }` para
     `if (preset === 'meu_video_30s') { ... }`, trocando `activeProjectKey`, `modelKey`,
     `duration`, `audioKey`, títulos e legendas pelos valores do JSON gerado;
   - linha ~2112: adicionar um `else if (activeProjectKey === 'meu_video_30s')` com o título;
   - linha ~5010: adicionar `meu_video_30s: ['meuvid_']` em `PROJECT_NARRATION_PREFIXES`.

6. Visual diferente? Criar `assets/js/meu_video_renderer.js` no mesmo padrão do
   `criar_apps_renderer.js` e chamar no bloco de render (~linha 1850).

7. Testar:
   ```bash
   node server.js
   # abrir no Chrome: http://127.0.0.1:8787/video_editor.html
   ```
   Escolher o preset → ✨ Carregar → ▶ → ⚡ Exportar.

---

## 4. Vozes (TikTok TTS)

- Endpoint: `https://ottsy.weilbyte.dev/api/generation` (POST `{ text, voice }` → base64 MP3).
- IDs usados no projeto: `br_001` (narrador), `br_003` (lucas), `br_005` (ana).
- `VOICE_MAP` liga o `speaker` do roteiro ao ID da voz. Trocar o ID = trocar a voz.
- Sem internet não há geração nova — mas os áudios **já gerados** ficam embutidos em base64 em
  `assets/js/*_audio.js` e continuam tocando offline.
- O gerador grava também `tiktok_voice` em `roteiro.characters` para documentar a voz usada.

---

## 5. Armadilhas conhecidas (não repetir erros)

1. **Exportação só funciona no Chrome** (MediaRecorder + canvas.captureStream). No WebView do
   app o editor bloqueia e mostra "Exportar no Chrome".
2. **`speechSynthesis` NÃO é gravado** pelo MediaRecorder. A voz precisa SEMPRE ser MP3 real
   embutido (via `audioKey`).
3. **Durações são fixas no editor.** Depois de regerar o áudio, copie `duration`/`start`/`end`
   do JSON para o bloco `clips`. Se não, o vídeo e a voz dessincronizam.
4. **Use `http://127.0.0.1:8787`**, nunca `file://`. Em `file://` a exclusão de arquivos e o
   salvamento falham, e o `localStorage` é de outra origem (presets ocultos não valem lá).
5. **Android:** sempre `OPENSSL_CONF="" node ...` (o TTS falha sem isso no Termux/Android).
6. **Caminhos relativos.** Nada de `/storage/emulated/0/...` no código.
7. Ao excluir um projeto, o editor apaga `outputs/<projeto>/`, os MP3 pelos prefixos de
   `PROJECT_NARRATION_PREFIXES` e esconde a opção do dropdown (localStorage).
8. O boot do editor escolhe o último preset usado; se ele estiver oculto, escolhe o primeiro
   visível — não há preset fixo no código.

---

## 6. Checklist antes de exportar

- [ ] `audioKey` de cada fala existe em `assets/js/<projeto>_audio.js`
- [ ] `<script>` do áudio adicionado no HTML e global incluída em `embeddedMaps`
- [ ] `<option>` no select + bloco `if (preset === ...)` com `clips` corretos
- [ ] durações dos clips iguais às do JSON gerado
- [ ] `modelKey` / `activeProjectKey` coerentes com o renderer
- [ ] prefixo em `PROJECT_NARRATION_PREFIXES`
- [ ] banner de título (`drawVideoTitleBanner`) com o texto novo
- [ ] testado no Chrome: carregar, play, exportar
