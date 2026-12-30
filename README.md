# Vocero

TTS para lives de TikTok, YouTube y Twitch.

Lee en voz alta los comentarios de tu directo. Corre en tu equipo.

## Uso
1. Instala Node.js 20 o superior y descarga el proyecto (botón **Code → Download ZIP**, y descomprímelo).
2. Mac: abre `iniciar.command`. Windows: abre `iniciar.bat`. (O `npm install --omit=dev && npm start`.)
3. En http://localhost:3000 elige voz, pulsa **Probar voz**, empieza tu live, escribe tu usuario y **Conectar**.
4. Deja la pestaña abierta: el audio sale de ahí. En TikTok LIVE Studio activa la captura del audio del escritorio.

## App de escritorio
Descárgala en [Releases](https://github.com/daniotrix/vocero/releases/latest).

No necesita Node.js. Al abrirla se muestra el panel en su propia ventana; al cerrarla se deja de leer.
- La app no está firmada con un certificado de pago, así que el sistema avisa la primera vez.
  Mac: Ajustes del Sistema → Privacidad y seguridad → **Abrir igualmente**. Windows: **Más información → Ejecutar de todas formas**.
- Guarda sus canales aparte de los del navegador, y `tts.log` queda en la carpeta de datos de la app.
- Usa el puerto 3000: no la abras a la vez que `npm start`.
- Para generarla: `npm install && npm run dist` (queda en `dist/`). `npm run app` la abre sin empaquetar.

Cuando sale una versión nueva, la app lo avisa: **Actualizar** descarga el instalador y **Saltar esta versión** oculta el aviso hasta la siguiente.

## Idiomas compatibles
Vocero elige la voz según la escritura del comentario y lo lee en ese idioma, sin traducir.

| Idioma | Escritura |
|---|---|
| Español (y otros idiomas en alfabeto latino, con la voz en español que elijas) | Latina |
| Japonés | Kana |
| Chino (mandarín) | Han |
| Coreano | Hangul |
| Hindi | Devanagari |
| Bengalí | Bengalí |
| Tamil | Tamil |
| Telugu | Telugu |
| Guyaratí | Guyaratí |
| Canarés | Canarés |
| Malayalam | Malayalam |
| Ruso | Cirílica |
| Árabe | Árabe |
| Hebreo | Hebrea |
| Tailandés y griego (inestables: a veces el mensaje se salta) | Tailandesa y griega |

- Un idioma que comparta escritura con otro se lee con esa voz (por ejemplo, ucraniano con la rusa o maratí con la hindi).
- Los idiomas distintos del español requieren internet, salvo que elijas una voz del sistema y tengas instalada una de ese idioma.

La interfaz sale en español si el sistema está en español, y en inglés en cualquier otro caso (con voces en inglés además de las españolas).

## Chat en pantalla
- **Abrir en ventana** en el panel, o http://localhost:3000/chat.
- Fuente web para OBS / TikTok LIVE Studio: http://localhost:3000/chat?overlay=1 (fondo transparente).
  Opciones: `&size=24` (tamaño de letra) y `&hide=30` (segundos que dura cada mensaje).

## Notas
- Twitch: escribe tu canal y pulsa **Conectar**. No necesita clave. El filtro disponible es suscriptores y moderadores.
- **Detectar género** elige voz de hombre, mujer o neutral según el nombre. Es una suposición y no es 100% precisa.
- YouTube: escribe tu canal y pulsa **Buscar lives** para agregar sus directos activos. Para directos ocultos, pulsa **+ Agregar live** y pega la URL de cada directo (los que quieras). Usa `youtubei.js` (no oficial, sin clave).
  YouTube no indica quién está suscrito, así que el filtro es "miembros y moderadores".
- Las voces "neuronales" son las de Microsoft Edge: gratis, pero el texto se envía a Microsoft y el servicio no es oficial.
- Las voces "del sistema" funcionan sin internet.
- La lectura del chat usa `tiktok-live-connector` (no oficial), que depende del servidor de firmas de Euler Stream.
  Si al conectar aparece un error de límite, crea una clave gratuita en eulerstream.com y arranca con `EULER_API_KEY=tu_clave npm start`.
- Si deja de leer, revisa `tts.log`: guarda conexiones, cortes y errores (no los comentarios).
- ★ en el registro = seguidor. Los comentarios en gris no se leyeron.

## About (English)
Vocero is a free, open source desktop app for Windows and macOS that reads TikTok, YouTube and Twitch live chat aloud, with a chat overlay for OBS.

## Privacidad y firma de código
- [Política de privacidad / Privacy policy](PRIVACY.md)
- [Code signing policy](CODE_SIGNING.md)

## Licencia
[MIT](LICENSE).
