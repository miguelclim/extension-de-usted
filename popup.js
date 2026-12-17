import {
  getClips,
  addClip,
  updateClip,
  deleteClip,
  clipUrl,
  formatTime,
  normalizeTags,
  exportData,
  importData,
} from './lib/clips.js';
import { captureFromTab } from './lib/youtube.js';

const $ = (id) => document.getElementById(id);
const state = { clips: [], query: '', tag: null, editingId: null, tab: null, current: null };

// Crea elementos con textContent (nunca innerHTML) para que el contenido de los clips no pueda inyectar HTML.
function el(tag, attrs = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (value !== false && value != null) node.setAttribute(key, value === true ? '' : value);
  }
  for (const kid of kids.flat()) if (kid != null) node.append(kid);
  return node;
}

let toastTimer;
function toast(message, isError = false) {
  const node = $('toast');
  node.textContent = message;
  node.className = isError ? 'toast error' : 'toast';
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (node.hidden = true), 3200);
}

/* ---------- Momento actual del video ---------- */

async function refreshCurrent() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    state.tab = tab;
    state.current = await captureFromTab(tab);
  } catch {
    state.current = null;
  }
  renderCurrent();
}

function renderCurrent() {
  const { current } = state;
  $('now-time').textContent = current ? formatTime(current.seconds) : '--:--';
  $('now-title').textContent = current
    ? current.title || 'Video sin título'
    : 'Abre un video de YouTube para guardar un momento.';
  $('save').disabled = !current;
}

async function saveCurrent() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const info = await captureFromTab(tab); // lee el minuto exacto en este instante
    const { duplicated } = await addClip({
      ...info,
      note: $('note').value.trim(),
      tags: normalizeTags($('tags').value),
    });
    if (duplicated) {
      toast('Ya tenías guardado este segundo del video.');
      return;
    }
    $('note').value = ''; // las etiquetas se conservan para guardar varios clips del mismo podcast
    toast('Clip guardado.');
    await load();
  } catch {
    toast('No se pudo leer el video. Recarga la pestaña de YouTube e inténtalo otra vez.', true);
  }
}

/* ---------- Biblioteca ---------- */

async function load() {
  state.clips = await getClips();
  render();
}

function visibleClips() {
  const query = state.query.trim().toLowerCase();
  return state.clips.filter((clip) => {
    if (state.tag && !clip.tags.includes(state.tag)) return false;
    if (!query) return true;
    const haystack = [clip.title, clip.channel, clip.note, clip.tags.join(' ')].join(' ');
    return haystack.toLowerCase().includes(query);
  });
}

function render() {
  const total = state.clips.length;
  $('count').textContent = total === 1 ? '1 clip guardado' : `${total} clips guardados`;

  renderTagFilter();

  const list = $('clips');
  list.replaceChildren(...visibleClips().map(clipRow));

  const empty = $('empty');
  if (total === 0) {
    empty.textContent = 'Aún no tienes clips. Abre un video de YouTube y guarda tu primer momento.';
    empty.hidden = false;
  } else if (list.children.length === 0) {
    empty.textContent = 'Ningún clip coincide con tu búsqueda.';
    empty.hidden = false;
  } else {
    empty.hidden = true;
  }
}

function renderTagFilter() {
  const tags = [...new Set(state.clips.flatMap((clip) => clip.tags))].sort();
  if (state.tag && !tags.includes(state.tag)) state.tag = null;

  $('tag-filter').replaceChildren(
    ...tags.map((tag) =>
      el('button', {
        class: 'chip',
        type: 'button',
        text: tag,
        'aria-pressed': String(state.tag === tag),
        onclick: () => {
          state.tag = state.tag === tag ? null : tag;
          render();
        },
      })
    )
  );
}

function clipRow(clip) {
  if (state.editingId === clip.id) return editRow(clip);

  const progress = clip.duration > 0 ? Math.min(100, (clip.seconds / clip.duration) * 100) : null;
  const url = clipUrl(clip);

  let track = null;
  if (progress !== null) {
    const mark = el('span', { class: 'mark' });
    mark.style.left = `${progress}%`;
    track = el(
      'div',
      { class: 'track', role: 'img', 'aria-label': `Ocurre al ${Math.round(progress)}% del video` },
      mark
    );
  }

  return el(
    'li',
    { class: 'clip' },
    el(
      'a',
      {
        class: 'thumb',
        href: url,
        target: '_blank',
        rel: 'noopener',
        'aria-label': `Abrir ${clip.title || 'el video'} en el minuto ${formatTime(clip.seconds)}`,
      },
      el('img', { src: `https://i.ytimg.com/vi/${clip.videoId}/mqdefault.jpg`, alt: '', loading: 'lazy' })
    ),
    el(
      'div',
      { class: 'body' },
      el('p', { class: 'title', text: clip.title || 'Video sin título' }),
      clip.channel ? el('p', { class: 'channel', text: clip.channel }) : null,
      clip.note ? el('p', { class: 'note', text: clip.note }) : null,
      clip.tags.length
        ? el('ul', { class: 'tags' }, clip.tags.map((tag) => el('li', { text: tag })))
        : null,
      el(
        'div',
        { class: 'when' },
        el('span', { class: 'stamp', text: formatTime(clip.seconds) }),
        clip.duration ? el('span', { class: 'of', text: `de ${formatTime(clip.duration)}` }) : null
      ),
      track,
      el(
        'div',
        { class: 'actions' },
        el('button', {
          class: 'link',
          type: 'button',
          text: 'Abrir',
          onclick: () => chrome.tabs.create({ url }),
        }),
        el('button', {
          class: 'link',
          type: 'button',
          text: 'Editar',
          onclick: () => {
            state.editingId = clip.id;
            render();
          },
        }),
        deleteButton(clip)
      )
    )
  );
}

// Eliminar pide confirmación con un segundo clic para evitar borrados accidentales.
function deleteButton(clip) {
  const button = el('button', { class: 'link danger', type: 'button', text: 'Eliminar' });
  let armed = false;
  let timer;
  button.addEventListener('click', async () => {
    if (!armed) {
      armed = true;
      button.textContent = 'Confirmar eliminación';
      timer = setTimeout(() => {
        armed = false;
        button.textContent = 'Eliminar';
      }, 3000);
      return;
    }
    clearTimeout(timer);
    await deleteClip(clip.id);
    toast('Clip eliminado.');
    await load();
  });
  return button;
}

function editRow(clip) {
  const note = el('textarea', { rows: '2', maxlength: '1000', 'aria-label': 'Nota' });
  note.value = clip.note;
  const tags = el('input', { type: 'text', 'aria-label': 'Etiquetas separadas por comas' });
  tags.value = clip.tags.join(', ');

  const form = el(
    'form',
    {
      class: 'edit',
      onsubmit: async (event) => {
        event.preventDefault();
        await updateClip(clip.id, { note: note.value.trim(), tags: normalizeTags(tags.value) });
        state.editingId = null;
        toast('Cambios guardados.');
        await load();
      },
    },
    el('p', { class: 'title', text: clip.title || 'Video sin título' }),
    note,
    tags,
    el(
      'div',
      { class: 'actions' },
      el('button', { class: 'primary small', type: 'submit', text: 'Guardar cambios' }),
      el('button', {
        class: 'link',
        type: 'button',
        text: 'Cancelar',
        onclick: () => {
          state.editingId = null;
          render();
        },
      })
    )
  );
  return el('li', { class: 'clip' }, form);
}

/* ---------- Exportar e importar ---------- */

async function exportClips() {
  const data = await exportData();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = el('a', {
    href: url,
    download: `extension-de-usted-${new Date().toISOString().slice(0, 10)}.json`,
  });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast(`Exportaste ${data.clips.length} clips.`);
}

async function importClips(event) {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const { added, skipped } = await importData(await file.text());
    const extra = skipped ? ` ${skipped} ya existían o no eran válidos.` : '';
    toast(`Importaste ${added} clips.${extra}`);
    await load();
  } catch (error) {
    toast(error.message || 'No se pudo importar el archivo.', true);
  }
  event.target.value = '';
}

/* ---------- Arranque ---------- */

$('save').addEventListener('click', saveCurrent);
$('search').addEventListener('input', (event) => {
  state.query = event.target.value;
  render();
});
$('export').addEventListener('click', exportClips);
$('import').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', importClips);
$('version').textContent = `v${chrome.runtime.getManifest().version}`;

load();
refreshCurrent();
setInterval(refreshCurrent, 1000); // el minuto en pantalla sigue al video mientras el popup está abierto
