import {
  getClips,
  addClip,
  formatTime,
  normalizeTags,
} from './lib/clips.js';
import { captureFromTab, seekTab } from './lib/youtube.js';
import { el, createToast } from './lib/ui.js';

const $ = (id) => document.getElementById(id);
const toast = createToast($('toast'));

const state = {
  clips: [],
  tab: null,
  current: null, // video que se está viendo: { videoId, title, channel, seconds, duration }
  justSaved: null, // { seconds, at } del clip recién guardado, para animar su marcador
  timelineKey: '',
};

const playhead = el('span', { class: 'playhead', 'aria-hidden': 'true' });

/* ---------- Momento actual ---------- */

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
  renderTimeline();
}

/* ---------- Línea de tiempo del video actual ---------- */

function renderTimeline() {
  const box = $('timeline-box');
  const { current } = state;

  // En transmisiones en vivo no hay duración, así que no hay línea.
  if (!current || !current.duration) {
    box.hidden = true;
    state.timelineKey = '';
    state.justSaved = null;
    return;
  }
  box.hidden = false;

  const saved = state.clips
    .filter((clip) => clip.videoId === current.videoId)
    .sort((a, b) => a.seconds - b.seconds);

  // Los marcadores solo se reconstruyen cuando algo cambia; el cursor se mueve cada segundo.
  const recent = state.justSaved && Date.now() - state.justSaved.at < 3000 ? state.justSaved : null;
  const key = `${current.videoId}|${current.duration}|${saved.map((c) => c.id).join(',')}`;
  if (key !== state.timelineKey) {
    state.timelineKey = key;
    const marks = saved.map((clip) => {
      const mark = el('button', {
        class: 'mark',
        type: 'button',
        'aria-label': `Saltar al momento guardado en ${formatTime(clip.seconds)}`,
        title: clip.note ? `${formatTime(clip.seconds)}: ${clip.note}` : formatTime(clip.seconds),
        onclick: () => jumpTo(clip.seconds),
      });
      mark.style.left = `${Math.min(100, (clip.seconds / current.duration) * 100)}%`;
      if (recent && clip.seconds === recent.seconds) mark.classList.add('drop');
      return mark;
    });
    $('timeline').replaceChildren(playhead, ...marks);
    $('timeline-caption').textContent = saved.length
      ? saved.length === 1
        ? '1 momento guardado en este episodio'
        : `${saved.length} momentos guardados en este episodio`
      : 'Aún no guardas momentos de este episodio';
    state.justSaved = null; // la animación ya se aplicó
  }
  playhead.style.left = `${Math.min(100, (current.seconds / current.duration) * 100)}%`;
}

async function jumpTo(seconds) {
  try {
    await seekTab(state.tab, seconds);
    await refreshCurrent();
  } catch {
    toast('No se pudo mover el video.', true);
  }
}

/* ---------- Guardar ---------- */

async function saveCurrent() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const info = await captureFromTab(tab); // lee el minuto exacto en este instante
    state.justSaved = { seconds: info.seconds, at: Date.now() };
    const { duplicated } = await addClip({
      ...info,
      note: $('note').value.trim(),
      tags: normalizeTags($('tags').value),
    });
    if (duplicated) {
      state.justSaved = null;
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

/* ---------- Datos ---------- */

async function load() {
  state.clips = await getClips();
  const total = state.clips.length;
  $('count').textContent = total ? `(${total})` : '';
  renderTimeline();
}

// Abre la biblioteca en una pestaña; si ya está abierta, la trae al frente.
async function openLibrary() {
  const url = chrome.runtime.getURL('library.html');
  try {
    const [existing] = await chrome.runtime.getContexts({
      contextTypes: ['TAB'],
      documentUrls: [url],
    });
    if (existing) {
      await chrome.tabs.update(existing.tabId, { active: true });
      await chrome.windows.update(existing.windowId, { focused: true });
      window.close();
      return;
    }
  } catch {
    // Si no se puede buscar la pestaña, simplemente se abre una nueva.
  }
  await chrome.tabs.create({ url });
  window.close();
}

$('save').addEventListener('click', saveCurrent);
$('open-library').addEventListener('click', openLibrary);

// Si el atajo de teclado guarda un clip mientras el popup está abierto, se refleja aquí.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.data) load();
});

load();
refreshCurrent();
setInterval(refreshCurrent, 1000); // el minuto en pantalla sigue al video mientras el popup está abierto
