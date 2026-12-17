import {
  getClips,
  updateClip,
  deleteClip,
  clipUrl,
  formatTime,
  normalizeTags,
  groupByVideo,
  exportData,
  importData,
} from './lib/clips.js';
import { el, createToast, confirmButton } from './lib/ui.js';

const $ = (id) => document.getElementById(id);
const toast = createToast($('toast'));
const state = { clips: [], query: '', tag: null, sort: 'recent', editingId: null };

/* ---------- Datos y filtros ---------- */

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

function sortEpisodes(episodes) {
  const byRecent = (a, b) => b.lastSavedAt - a.lastSavedAt;
  if (state.sort === 'channel') {
    return episodes.sort((a, b) => {
      if (!a.channel !== !b.channel) return a.channel ? -1 : 1; // los que no tienen canal, al final
      return (a.channel || '').localeCompare(b.channel || '', 'es') || byRecent(a, b);
    });
  }
  return episodes.sort(byRecent);
}

/* ---------- Pantalla ---------- */

function render() {
  const total = state.clips.length;
  const episodesTotal = new Set(state.clips.map((clip) => clip.videoId)).size;
  $('summary').textContent = total
    ? `${total} ${total === 1 ? 'clip' : 'clips'} en ${episodesTotal} ${episodesTotal === 1 ? 'episodio' : 'episodios'}`
    : '';

  renderTagFilter();

  const episodes = sortEpisodes(groupByVideo(visibleClips()));
  $('episodes').replaceChildren(...episodes.map(episodeBlock));

  const empty = $('empty');
  if (total === 0) {
    empty.textContent = 'Aún no tienes clips. Abre un video de YouTube y guarda tu primer momento desde el popup o con Alt+Shift+S.';
    empty.hidden = false;
  } else if (episodes.length === 0) {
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

// Un episodio: miniatura, título, línea de tiempo con todos sus marcadores y la lista de momentos.
function episodeBlock(episode) {
  const marks = new Map();
  let timeline = null;

  if (episode.duration > 0) {
    timeline = el('div', { class: 'timeline', role: 'presentation' });
    for (const clip of episode.clips) {
      // Los marcadores son un apoyo visual: el camino accesible es la lista de momentos de abajo.
      const mark = el('a', {
        class: 'mark',
        href: clipUrl(clip),
        target: '_blank',
        rel: 'noopener',
        tabindex: '-1',
        'aria-hidden': 'true',
      });
      mark.style.left = `${Math.min(100, (clip.seconds / episode.duration) * 100)}%`;
      marks.set(clip.id, mark);
      timeline.append(mark);
    }
  }

  const count = episode.clips.length;
  return el(
    'article',
    { class: 'episode' },
    el(
      'a',
      {
        class: 'thumb',
        href: `https://www.youtube.com/watch?v=${episode.videoId}`,
        target: '_blank',
        rel: 'noopener',
        'aria-label': `Abrir ${episode.title || 'el video'} desde el inicio`,
      },
      el('img', { src: `https://i.ytimg.com/vi/${episode.videoId}/mqdefault.jpg`, alt: '', loading: 'lazy' })
    ),
    el(
      'div',
      { class: 'episode-body' },
      el('h2', { class: 'episode-title', text: episode.title || 'Video sin título' }),
      episode.channel ? el('p', { class: 'channel', text: episode.channel }) : null,
      el('p', { class: 'count', text: count === 1 ? '1 momento guardado' : `${count} momentos guardados` }),
      timeline,
      el('ul', { class: 'moments' }, episode.clips.map((clip) => momentRow(clip, marks.get(clip.id))))
    )
  );
}

function momentRow(clip, mark) {
  if (state.editingId === clip.id) return editRow(clip);

  const url = clipUrl(clip);
  const row = el(
    'li',
    { class: 'moment' },
    el('span', { class: 'stamp', text: formatTime(clip.seconds) }),
    el(
      'div',
      { class: 'moment-main' },
      clip.note
        ? el('p', { class: 'note', text: clip.note })
        : el('p', { class: 'no-note', text: 'sin nota' }),
      clip.tags.length
        ? el('ul', { class: 'tags' }, clip.tags.map((tag) => el('li', { text: tag })))
        : null
    ),
    el(
      'div',
      { class: 'actions' },
      el('a', { class: 'link', href: url, target: '_blank', rel: 'noopener', text: 'Abrir' }),
      el('button', {
        class: 'link',
        type: 'button',
        text: 'Editar',
        onclick: () => {
          state.editingId = clip.id;
          render();
        },
      }),
      confirmButton('Eliminar', 'Confirmar eliminación', async () => {
        await deleteClip(clip.id);
        toast('Clip eliminado.');
        await load();
      })
    )
  );

  // Al señalar un momento se resalta su marcador en la línea de tiempo, y al revés.
  const on = () => {
    row.classList.add('active');
    if (mark) mark.classList.add('active');
  };
  const off = () => {
    row.classList.remove('active');
    if (mark) mark.classList.remove('active');
  };
  row.addEventListener('pointerenter', on);
  row.addEventListener('pointerleave', off);
  row.addEventListener('focusin', on);
  row.addEventListener('focusout', off);
  if (mark) {
    mark.addEventListener('pointerenter', on);
    mark.addEventListener('pointerleave', off);
  }
  return row;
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
    el('p', { class: 'channel', text: `Momento ${formatTime(clip.seconds)}` }),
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
  return el('li', { class: 'moment' }, form);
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

$('search').addEventListener('input', (event) => {
  state.query = event.target.value;
  render();
});
$('sort').addEventListener('change', (event) => {
  state.sort = event.target.value;
  render();
});
$('export').addEventListener('click', exportClips);
$('import').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', importClips);
$('version').textContent = `v${chrome.runtime.getManifest().version}`;

// Si se guarda un clip desde otra pestaña o con el atajo, la biblioteca se actualiza sola.
chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== 'local' || !changes.data) return;
  if (state.editingId) {
    state.clips = await getClips(); // no se redibuja mientras estás editando
    return;
  }
  await load();
});

load();
