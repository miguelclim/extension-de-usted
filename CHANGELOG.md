# Historial de cambios

Todas las versiones de Extensión de Usted. El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y la numeración sigue [Versionado Semántico](https://semver.org/lang/es/).

## [0.1.0] - 2026-11-12

### Agregado
- Guardar el momento actual de un video de YouTube (enlace, minuto, título, canal y duración) desde el popup.
- Atajo de teclado `Alt+Shift+S` para guardar sin abrir el popup.
- Nota y etiquetas opcionales en cada clip.
- Lista de clips con miniatura, búsqueda y filtro por etiqueta.
- Línea que muestra en qué parte del video ocurre cada clip.
- Abrir un clip directamente en su minuto.
- Editar la nota y las etiquetas, y eliminar clips (con confirmación).
- Exportar e importar los clips en un archivo JSON.
- Almacenamiento local con `schemaVersion` para poder migrar los datos en el futuro.
