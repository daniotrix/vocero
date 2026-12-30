// Dos idiomas: español si el sistema está en español; inglés en cualquier otro caso.
// El texto en español es la clave. Lo usan el panel (script normal) y el servidor.
(() => {
  const EN = {
    // Panel
    'Tu chat de TikTok, YouTube y Twitch, en voz alta': 'Your TikTok, YouTube and Twitch chat, out loud',
    'Hay una versión nueva de Vocero (': 'A new version of Vocero is available (',
    'Recomendamos actualizar para tener los últimos cambios. Descarga el instalador, cierra Vocero y ábrelo.': 'We recommend updating to get the latest changes. Download the installer, quit Vocero and open it.',
    'Actualizar (recomendado)': 'Update (recommended)',
    'Saltar esta versión': 'Skip this version',
    'tu usuario de TikTok': 'your TikTok username',
    'Conectar': 'Connect',
    'Parar': 'Stop',
    'Usuarios guardados': 'Saved users',
    'Desconectado': 'Disconnected',
    'Canal: @nombre o URL': 'Channel: @name or URL',
    'Buscar lives': 'Find streams',
    'Buscar en todos': 'Search all',
    'Canales guardados': 'Saved channels',
    'Guarda tu canal y busca sus directos activos': 'Save your channel and find its live streams',
    '+ Agregar live': '+ Add stream',
    'Conectar todos': 'Connect all',
    'Parar todos': 'Stop all',
    'Canal de Twitch': 'Twitch channel',
    'Canales de Twitch guardados': 'Saved Twitch channels',
    'Voz y filtros': 'Voice and filters',
    'Leer de TikTok': 'Read from TikTok',
    'Leer de YouTube': 'Read from YouTube',
    'Leer de Twitch': 'Read from Twitch',
    'Todos': 'Everyone',
    'Solo seguidores': 'Followers only',
    'Solo miembros y moderadores': 'Members and moderators only',
    'Solo suscriptores y moderadores': 'Subscribers and moderators only',
    'Detectar género': 'Detect gender',
    'Se adivina por el nombre y no es 100% preciso: puede equivocarse. Si no se reconoce, se usa la voz neutral.': 'Guessed from the name and not 100% accurate. If it is not recognized, the neutral voice is used.',
    'Voz de hombre': 'Male voice',
    'Voz de mujer': 'Female voice',
    'Voz neutral': 'Neutral voice',
    'Voz': 'Voice',
    'Velocidad': 'Speed',
    'Tono': 'Pitch',
    'Volumen': 'Volume',
    'Máximo de caracteres': 'Maximum characters',
    'Máximo en espera': 'Maximum waiting',
    'Decir el nombre': 'Say the name',
    'Palabras bloqueadas': 'Blocked words',
    'separadas por comas': 'comma separated',
    'Probar voz': 'Test voice',
    'Saltar': 'Skip',
    'Vaciar cola': 'Clear queue',
    'Chat unificado': 'Unified chat',
    'Vaciar chat': 'Clear chat',
    'Abrir en ventana': 'Open in window',
    'Fuente web para OBS o LIVE Studio:': 'Browser source for OBS or LIVE Studio:',
    'Copiar': 'Copy',
    'URL del directo': 'Live stream URL',
    'Quitar': 'Remove',
    'Borrar {item}': 'Delete {item}',
    // Voces y lectura
    'Efectos (requieren internet)': 'Effects (need internet)',
    'Neuronales (requieren internet)': 'Neural (need internet)',
    'Del sistema (sin internet)': 'System (offline)',
    'mujer': 'female',
    'hombre': 'male',
    '{name} dice: {text}': '{name} says: {text}',
    '{name} dice:': '{name} says:',
    'Hola, así se van a escuchar los comentarios de tu directo.': 'Hi, this is how your stream comments will sound.',
    'Esta es la voz de hombre.': 'This is the male voice.',
    'Esta es la voz de mujer.': 'This is the female voice.',
    'Esta es la voz neutral.': 'This is the neutral voice.',
    'La voz no respondió, se saltó el mensaje': 'The voice did not respond, message skipped',
    'No hay una voz del sistema para ese idioma; elige una voz neuronal': 'There is no system voice for that language; choose a neural voice',
    'No se pudo reproducir el audio': 'Could not play the audio',
    // Estados y errores
    'Reinicia el servidor: Ctrl+C y npm start': 'Restart the server: Ctrl+C and npm start',
    'Sin conexión con el servidor local': 'No connection to the local server',
    'Buscando lives en {channel}…': 'Searching live streams on {channel}…',
    '{channel}: {count} en vivo': '{channel}: {count} live',
    '{channel} no tiene directos públicos ahora': '{channel} has no public live streams right now',
    'alguien': 'someone',
    '{reason}. No se pudo reconectar; pulsa Conectar': '{reason}. Could not reconnect; press Connect',
    '{reason}. Reintento {n} en {s} s…': '{reason}. Retry {n} in {s} s…',
    'Conectando con @{user}…': 'Connecting to @{user}…',
    'El live terminó': 'The live stream ended',
    'Se perdió la conexión': 'Connection lost',
    'Conectado a @{user}': 'Connected to @{user}',
    '@{user} no está en vivo': '@{user} is not live',
    'No se pudo conectar con @{user}': 'Could not connect to @{user}',
    'TikTok dejó de enviar datos': 'TikTok stopped sending data',
    'Usuario no válido': 'Invalid username',
    'Canal no válido': 'Invalid channel',
    'No se pudo revisar ese canal': 'Could not check that channel',
    'Pega la URL del directo': 'Paste the live stream URL',
    'Texto o voz no válidos': 'Invalid text or voice',
    'Conectando con YouTube…': 'Connecting to YouTube…',
    'El live de YouTube terminó': 'The YouTube live stream ended',
    'Ese enlace no es un directo con chat': 'That link is not a live stream with chat',
    'Conectado a YouTube: {title}': 'Connected to YouTube: {title}',
    'YouTube cerró el chat': 'YouTube closed the chat',
    'No se pudo conectar con YouTube': 'Could not connect to YouTube',
    'YouTube desconectado': 'YouTube disconnected',
    'Conectando con Twitch: {channel}…': 'Connecting to Twitch: {channel}…',
    'Twitch no respondió': 'Twitch did not respond',
    'Twitch dejó de enviar datos': 'Twitch stopped sending data',
    'Twitch pidió reconectar': 'Twitch asked to reconnect',
    'No se encontró el canal {channel} en Twitch': 'Channel {channel} was not found on Twitch',
    'Conectado a Twitch: {channel}': 'Connected to Twitch: {channel}',
    'Se perdió la conexión con Twitch': 'Lost the connection to Twitch',
    'Twitch desconectado': 'Twitch disconnected',
    // App de escritorio
    'Vocero no pudo abrir': 'Vocero could not open',
    'El puerto {port} está ocupado. Cierra la otra copia de Vocero (o la terminal donde corre) y vuelve a abrirlo.': 'Port {port} is in use. Close the other copy of Vocero (or the terminal running it) and open it again.',
  };

  const i18n = {
    lang: globalThis.document?.documentElement.lang === 'en' ? 'en' : 'es',
    of: (locale) => (/^es\b/i.test(locale ?? '') ? 'es' : 'en'),
    t(text, vars = {}) {
      const out = (i18n.lang === 'en' && EN[text]) || text;
      return out.replace(/\{(\w+)\}/g, (all, key) => (key in vars ? vars[key] : all));
    },
    // Traduce los textos fijos de la página.
    page(root) {
      const walker = root.ownerDocument.createTreeWalker(root, 4 /* solo texto */);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.nodeValue.replace(/\s+/g, ' ').trim();
        if (EN[text]) node.nodeValue = node.nodeValue.replace(/\S[\s\S]*\S|\S/, () => i18n.t(text));
      }
      for (const el of root.querySelectorAll('[placeholder], [title], [aria-label]')) {
        for (const name of ['placeholder', 'title', 'aria-label']) {
          if (el.hasAttribute(name)) el.setAttribute(name, i18n.t(el.getAttribute(name)));
        }
      }
    },
  };
  globalThis.voceroI18n = i18n;
})();
