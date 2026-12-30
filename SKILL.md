---
name: google-flow
version: 2.0.0
description: Controla Google Flow desde un agente de IA con terminal y Chrome local. Genera y descarga imágenes o videos individuales y por lotes sin copiar prompts manualmente.
---

# Google Flow Skill v2

Esta skill permite que un **agente externo** (Claude Code, Codex, OpenCode u otro con terminal local) convierta una petición en trabajos de Google Flow, los ejecute en Chrome y entregue los archivos descargados. `flow.py` es la única entrada pública. No escribas Playwright ad hoc.

## Requisitos de entorno

- Python 3.10+, Google Chrome y una sesión interactiva de escritorio en la **misma máquina** donde corre el agente.
- Un entorno remoto o sandbox puede ejecutar el script sin mostrar la ventana al usuario. `FLOW_HEADLESS=false` no crea una pantalla visible donde no existe.
- La sesión queda en `session/flowbot-profile/`. Nunca compartas, subas ni copies esa carpeta.
- La skill no necesita una API key. Las generaciones **consumen créditos de Google Flow** según modelo y duración. Comprueba el costo actual en la interfaz o en la [ayuda oficial](https://support.google.com/flow/answer/16526234?hl=es-419).

Lee este archivo completo antes de instalar o ejecutar. Respeta las reglas de terminal y aprobación del workspace anfitrión.

## Arranque

Desde la raíz de esta carpeta:

```powershell
python setup.py
python flow.py status
python flow.py login
```

`setup.py` instala dependencias; ejecútalo cuando prepares el entorno o falte un paquete. `status` comprueba que existe un perfil local, **no** garantiza que Google siga autenticado. `login` abre Chrome visible para que el humano inicie sesión; el agente no debe pedir ni guardar contraseñas. Si un sandbox impide ver la ventana, ejecuta el agente en un terminal de escritorio local.

## Elegir operación

| Petición | Acción del agente |
|---|---|
| Una imagen desde texto | `python flow.py image --prompt "..." --name nombre` |
| Imagen con referencia local | `python flow.py image --prompt "..." --image referencia.png --name nombre` |
| Un video desde texto | `python flow.py video --prompt "..." --name nombre` |
| Animar un fotograma | `python flow.py video --prompt "..." --start inicio.png --name nombre` |
| Interpolar inicio y fin | `python flow.py video --prompt "..." --start inicio.png --end fin.png --name nombre` |
| Dos o más entregables | Construye un JSON y ejecuta `python flow.py batch archivo.json` |
| Video corto narrado, duración libre | Construye un roteiro JSON y ejecuta `python flow.py short roteiro.json` (ver `examples/roteiro_casa_praia.json`) |

Opciones: `--ratio` (por defecto `9:16`), `--model`, `--out`, `--name`; video admite `--duration 8s` si el modelo ofrece esa duración. Modelos reconocidos por el proveedor actual: imagen `Nano Banana 2 Lite`, `Nano Banana 2`, `Nano Banana Pro`, `Imagen 4`; video `Veo 3.1 - Lite`, `Veo 3.1 - Fast`, `Veo 3.1 - Quality`, `Omni 1.1 Flash`. La disponibilidad real depende de Flow y de la cuenta.

Cada trabajo descarga **un archivo**. Para varias variantes o imágenes por lotes, crea varios `jobs` con nombres distintos y `count: 1`; `count > 1` se rechaza para evitar perder resultados.

## Lotes: el agente se encarga de todo

Interpreta la petición libre del usuario, separa entregables, escribe prompts completos y crea un JSON. No pidas al usuario copiar cada prompt ni esperar y descargar cada resultado. Usa `examples/lote_imagenes.json` para imágenes y `examples/guion_ejemplo.json` para imagen → video.

```json
{
  "project": "mi_lote",
  "defaults": {"ratio": "9:16", "image_model": "Nano Banana 2 Lite", "video_model": "Veo 3.1 - Lite"},
  "jobs": [
    {"type": "image", "name": "imagen_01", "prompt": "A complete, self-contained prompt"},
    {"type": "image", "name": "imagen_02", "prompt": "A different complete prompt"},
    {"type": "video", "name": "clip_01", "start": "imagen_01", "duration": "8s", "prompt": "Motion and action"}
  ]
}
```

Los trabajos se ejecutan **en orden dentro de un proyecto Flow**. `start` puede ser el `name` de una imagen anterior del lote. También admite `image` para una referencia en un trabajo de imagen y `end` para fotograma final de video. `duration` puede ponerse en cada video o como `defaults.video_duration`.

Ejecuta `python flow.py batch mi_lote.json`. Revisa `outputs/<project>/batch_report.json` y comprueba que los archivos indicados existen. Un error en un trabajo no impide que el lote pruebe los siguientes; informa qué entregables fallaron. Los comandos individuales guardan en `outputs/`.

## Cómo actuar ante peticiones comunes

- **"¿Imágenes por lotes?"** Sí: un `job image` por imagen. El agente redacta y ejecuta el JSON, luego entrega las rutas.
- **"¿Contenido para YouTube?"** Sí: esta skill genera imágenes y clips para Shorts o videos largos. El montaje, voz, subtítulos y exportación del video final necesitan un editor o un pipeline adicional.
- **"¿Flow + Remotion + Claude?"** Claude puede usar esta CLI para crear assets y después usar Remotion en otro proyecto para componerlos. Esta carpeta no instala ni ejecuta Remotion.
- **"No aparece Chrome"** Comprueba que el proceso corre en la máquina con escritorio, que Chrome está instalado y que el agente tiene acceso a esa sesión gráfica. Algunos ejecutores, incluido Antigravity en modo sandbox, aíslan el navegador; cambia a ejecución local si quieres verlo.
- **"Quiero personajes consistentes, audio nativo y un short final"** La CLI pública cubre trabajos de Flow. Un pipeline como `short-generator` puede añadir referencias de personajes, ASR y Remotion, pero es otro proyecto y no viene en esta skill.

## Límites y mantenimiento

La automatización usa la interfaz web de Flow; cambios en esa interfaz pueden exigir ajustes de selectores. El agente integrado de Flow también genera medios y lotes; esta skill sirve para dirigir Flow desde un agente externo y guardar archivos locales. No presentes la generación como ilimitada o completamente gratuita.

## Pipeline `short` (video narrado de duración libre)

`python flow.py short roteiro.json` produce un MP4 360p de la duración-alvo pedida (ej. `"target_duration": "30s"` o `"3:00"`). El pipeline:

1. Genera clips de ~10s en Flow con el modelo **Omni 1.1 Flash** (fijo), calculando `N = ceil(alvo/10)`; cada clip encadena con el último cuadro del anterior para evitar cortes.
2. Narra en pt-BR con **edge-tts** (voz `pt-BR-AntonioNeural` por defecto, alternativa `pt-BR-FranciscaNeural`); el audio queda cacheado en `vendor/voices/cache/`.
3. Monta con **ffmpeg** (embebido en `vendor/bin/`): concatena con crossfade, mezcla la narración sobre el audio ambiente, quema subtítulos `.srt` y exporta 640x360.

Es autossuficiente: el ffmpeg viaja en la carpeta. La primera síntesis de cada texto nuevo requiere internet (edge-tts); las repeticiones usan el cache. Cada clip consume créditos Omni; el comando avisa `N` antes de correr.

### Guardião de política de contenido

Cuando Flow bloquea un prompt, `flow_provider/policy_guard.py` clasifica el motivo y sugiere una **reescrita genuinamente dentro de la política** (menos gráfica, personaje adulto, actividad recreativa supervisada). **Nunca reenvía solo**: requiere aprobación humana y registra el caso en `blocked_prompts.json`. No inyecta pretextos tipo "educativo/cinemático" para burlar la moderación; eso viola los Términos del Google y no funciona.

⚠️ **ADVERTENCIA:** `python flow.py clean nombre_proyecto` borra ese proyecto local de `outputs/`; `python flow.py clean` borra todos los resultados. No ejecutes limpieza sin una solicitud explícita y un objetivo verificado.

---

## Modo Android / Web Studio (100% sem Python)

Quando o agente rodar em Android/Termux (sem Python, Playwright ou Chrome desktop), use o pipeline local **Node.js + `video_editor.html` + áudio MP3 embutido**:

### 1. Auditar e iniciar servidor local (salva direto em `outputs/<projeto>/`)
```bash
OPENSSL_CONF=/dev/null node scripts/audit.js
OPENSSL_CONF=/dev/null node server.js
```
Abra no **Chrome do celular**: `http://127.0.0.1:8787/video_editor.html` (confirme o selo verde `● Salva em A3STUDIO` no topo). Sem o servidor (`file://`), o export cai automaticamente em `Download/`. O editor inclui painel de Hooks (`0–100`), barra de progresso com `ETA` + botão **Cancelar**, e SFX offline via `assets/js/procedural_audio.js`.

### 2. Gerar vozes reais gratuitas sem login (pt-BR)
`MediaRecorder` **não grava** `window.speechSynthesis`. Sempre gere MP3s reais em `outputs/narracoes/`, meça a duração exata de cada arquivo e embuta em `assets/js/<projeto>_audio.js` (`data:audio/mpeg;base64,...`) para funcionar offline e sem CORS:
- **PADRÃO OFICIAL — TikTok TTS** (`POST https://ottsy.weilbyte.dev/api/generation`, `128kbps / 24kHz`): `br_005` (narrador), `br_003` (2ª voz), `br_001` (feminina). Referência: `scripts/gen_tiktok_brasil.js`.
- **Fallback legado — StreamLabs Polly** (`POST https://streamlabs.com/polly/speak`, `48kbps / 22kHz`): `Ricardo`, `Thiago`, `Camila`, `Vitoria` (mais robotizado).
- **Sliders ao vivo:** em `video_editor.html`, **Tom**, **Velocidade** e **Volume** modulam `activeDialogueNodes` em tempo real e na exportação (`playbackRate` + formantes). O seletor legado (`Francisca`/`Antônio`/`Donato`) é desativado automaticamente em projetos com multi-vozes TikTok TTS.

### 3. Regras obrigatórias de Hook & Retenção (`assets/js/hook_engine.js`)
- **0,0s sem silêncio:** primeira fala em `start: 0.0`, acompanhada de impacto visual (`HookEngine.expoOut` + `HookEngine.microFlashAlpha`) e SFX (`sfxEngine.playHookImpact()`).
- **Micro-ganchos a cada 3–5s:** corte de cena, deriva contínua de câmera, badge animado (`HookEngine.drawHookBadge`), balão de fala e SFX variado por corte (nunca câmera parada nem cena > 5,5s sem novo estímulo).
- **Duração exata:** ajuste `clip.duration` ao tempo medido do MP3 + ~0,3–0,5s de respiro (zero corte e zero silêncio sobrando). Valide com `OPENSSL_CONF=/dev/null node scripts/audit.js` antes de exportar.
- **Consulte `AUDIT_REPORT.md` e `MEMORY.md`** antes de reutilizar arquivos antigos (`assets/projetos/` legada não existe e `vendor/voices/ptbr/*.mp3` estão corrompidos).
