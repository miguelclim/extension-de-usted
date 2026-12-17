# Extensión de Usted

Extensión de navegador para guardar momentos de videos de YouTube (por ejemplo, de podcasts) con el minuto exacto, y volver a verlos cuando quieras.

Todo se guarda localmente en tu navegador. No hay servidor ni cuentas.

## Probarla en Brave

1. Abre `brave://extensions`.
2. Activa el **Modo de desarrollador** (arriba a la derecha).
3. Pulsa **Cargar descomprimida** y elige esta carpeta (la que contiene `manifest.json`).
4. Fija el ícono de la extensión en la barra con el botón de piezas de rompecabezas.

Después de cambiar el código, pulsa el botón de recargar de la extensión en `brave://extensions` y vuelve a abrir el popup.

## Cómo se usa

- Abre un video de YouTube, abre el popup y pulsa **Guardar clip**. El número grande es el minuto que se guardará. La línea de abajo muestra dónde vas en el video y los momentos que ya guardaste; pulsa uno de sus marcadores para saltar a ese minuto.
- Atajo de teclado: `Alt+Shift+S` guarda el momento actual sin abrir el popup. El ícono muestra `OK` cuando se guardó, `=` si ese segundo ya estaba guardado y `!` si hubo un error. Puedes cambiar el atajo en `brave://extensions/shortcuts`.
- El enlace **Biblioteca** del popup abre una pestaña completa con tus clips agrupados por episodio. Ahí puedes buscar, filtrar por etiqueta, ordenar, editar la nota, abrir el clip en el minuto exacto y eliminarlo.
- **Exportar** descarga un respaldo `.json`. **Importar** mezcla ese respaldo con los clips que ya tienes, sin borrar nada. Ambos están en la biblioteca.

## Estructura

```
manifest.json     Configuración de la extensión (Manifest V3) y número de versión
background.js       Atajo de teclado
popup.html/css/js   Popup: capturar un momento
library.html/css/js Biblioteca en pestaña completa
shared.css          Colores, tipografía, línea de tiempo y componentes comunes
lib/clips.js        Almacenamiento, esquema de datos, agrupado, exportar/importar
lib/youtube.js      Leer el video actual y saltar a un minuto en la pestaña de YouTube
lib/ui.js           Ayudas de interfaz compartidas
fonts/              Barlow Condensed (licencia SIL OFL incluida)
icons/              Íconos 16, 48 y 128 px
CHANGELOG.md      Historial de cambios
```

## Formato de los datos

Se guardan en `chrome.storage.local`, clave `data`:

```json
{
  "schemaVersion": 1,
  "clips": [
    {
      "id": "…",
      "videoId": "dQw4w9WgXcQ",
      "seconds": 754,
      "duration": 3600,
      "title": "…",
      "channel": "…",
      "note": "…",
      "tags": ["podcast"],
      "savedAt": 1762900000000
    }
  ]
}
```

Si cambias esta estructura en una versión futura, sube `SCHEMA_VERSION` en `lib/clips.js` y agrega el paso de migración en la función `migrate`, para que los clips ya guardados no se pierdan.

## Flujo para cada versión nueva

1. Haz los cambios y pruébalos en Brave.
2. Sube `"version"` en `manifest.json` (por ejemplo `0.2.0` a `0.3.0`). La Chrome Web Store rechaza una subida si la versión no es mayor que la anterior.
3. Anota los cambios en `CHANGELOG.md`.
4. Haz commit y crea la etiqueta:

   ```bash
   git add .
   git commit -m "Versión 0.3.0: descripción corta del cambio"
   git tag v0.3.0
   ```

Pautas de numeración: `PARCHE` (0.1.1) para correcciones, `MENOR` (0.2.0) para funciones nuevas, `MAYOR` (1.0.0) cuando la publiques como estable.

## Primer commit

```bash
git init
git add .
git commit -m "Versión 0.1.0: estructura inicial"
git tag v0.1.0
```
