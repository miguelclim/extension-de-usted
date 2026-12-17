# Historial de cambios

Todas las versiones de Extensión de Usted. El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y la numeración sigue [Versionado Semántico](https://semver.org/lang/es/).

## [0.2.0] - 2026-12-17

### Agregado
- Biblioteca en una pestaña completa, con los clips agrupados por episodio.
- Cada episodio muestra una línea de tiempo con todos sus momentos guardados; al señalar un momento de la lista se resalta su marcador, y al revés.
- Orden de la biblioteca por guardado más reciente o por canal.
- En el popup, la línea de tiempo del video actual muestra los momentos que ya guardaste y permite saltar a cualquiera de ellos.
- Animación del marcador al guardar un clip (se desactiva si el sistema pide reducir el movimiento).
- Fuente Barlow Condensed incluida en la extensión (licencia SIL OFL), para que los tiempos se vean igual en cualquier equipo.
- Los clips sin nota muestran "sin nota" en lugar de una fila vacía.
- Si guardas un clip con el atajo de teclado, el popup y la biblioteca abiertos se actualizan solos.

### Cambiado
- El popup ahora solo sirve para capturar un momento; la lista, la búsqueda, la edición, exportar e importar pasaron a la biblioteca.
- Estilos compartidos en `shared.css`.

### Sin cambios en los datos
- El formato guardado sigue en `schemaVersion` 1, así que no hace falta migrar los clips de la 0.1.0.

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
