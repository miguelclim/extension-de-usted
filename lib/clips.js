// Almacenamiento local de clips.
// Todo vive en chrome.storage.local bajo una sola clave, junto con schemaVersion,
// para poder migrar los datos cuando cambie su estructura en versiones futuras.

export const SCHEMA_VERSION = 1;
const STORAGE_KEY = 'data';
const VIDEO_ID = /^[\w-]{11}$/;

function emptyData() {
  return { schemaVersion: SCHEMA_VERSION, clips: [] };
}

// Lleva datos de cualquier versión anterior a la versión actual del esquema.
// Cuando SCHEMA_VERSION suba a 2, agrega aquí el paso de 1 a 2, y así sucesivamente.
function migrate(data) {
  if (!data || !Array.isArray(data.clips)) return emptyData();
  // if (data.schemaVersion < 2) { ...; data.schemaVersion = 2; }
  return data;
}

async function load() {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  return migrate(stored[STORAGE_KEY]);
}

async function save(data) {
  await chrome.storage.local.set({ [STORAGE_KEY]: data });
}

export function normalizeTags(input) {
  const list = Array.isArray(input) ? input : String(input || '').split(',');
  const clean = list.map((t) => String(t).trim().toLowerCase()).filter(Boolean);
  return [...new Set(clean)].slice(0, 10);
}

export function formatTime(total) {
  const s = Math.max(0, Math.floor(Number(total) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

export function clipUrl(clip) {
  return `https://www.youtube.com/watch?v=${clip.videoId}&t=${clip.seconds}s`;
}

export async function getClips() {
  return (await load()).clips;
}

export async function addClip(info) {
  const data = await load();
  const existing = data.clips.find(
    (c) => c.videoId === info.videoId && c.seconds === info.seconds
  );
  if (existing) return { clip: existing, duplicated: true };

  const clip = {
    id: crypto.randomUUID(),
    videoId: info.videoId,
    seconds: info.seconds,
    duration: info.duration || 0,
    title: info.title || '',
    channel: info.channel || '',
    note: info.note || '',
    tags: normalizeTags(info.tags),
    savedAt: Date.now(),
  };
  data.clips.unshift(clip);
  await save(data);
  return { clip, duplicated: false };
}

export async function updateClip(id, changes) {
  const data = await load();
  const clip = data.clips.find((c) => c.id === id);
  if (!clip) return null;
  if ('note' in changes) clip.note = String(changes.note).slice(0, 1000);
  if ('tags' in changes) clip.tags = normalizeTags(changes.tags);
  await save(data);
  return clip;
}

export async function deleteClip(id) {
  const data = await load();
  data.clips = data.clips.filter((c) => c.id !== id);
  await save(data);
}

export async function exportData() {
  const data = await load();
  return {
    app: 'extension-de-usted',
    schemaVersion: data.schemaVersion,
    exportedAt: new Date().toISOString(),
    clips: data.clips,
  };
}

function sanitizeClip(raw) {
  if (!raw || typeof raw.videoId !== 'string' || !VIDEO_ID.test(raw.videoId)) return null;
  const seconds = Number(raw.seconds);
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  const duration = Number(raw.duration);
  const savedAt = Number(raw.savedAt);
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : crypto.randomUUID(),
    videoId: raw.videoId,
    seconds: Math.floor(seconds),
    duration: Number.isFinite(duration) && duration > 0 ? Math.floor(duration) : 0,
    title: String(raw.title || '').slice(0, 300),
    channel: String(raw.channel || '').slice(0, 200),
    note: String(raw.note || '').slice(0, 1000),
    tags: normalizeTags(raw.tags),
    savedAt: Number.isFinite(savedAt) ? savedAt : Date.now(),
  };
}

// Mezcla los clips de un archivo exportado con los que ya existen (no borra nada).
export async function importData(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }

  const incoming = Array.isArray(parsed) ? parsed : parsed && parsed.clips;
  if (!Array.isArray(incoming)) throw new Error('El archivo no contiene una lista de clips.');
  if (parsed && parsed.schemaVersion > SCHEMA_VERSION) {
    throw new Error('El archivo viene de una versión más nueva de la extensión.');
  }

  const data = await load();
  const ids = new Set(data.clips.map((c) => c.id));
  const moments = new Set(data.clips.map((c) => `${c.videoId}@${c.seconds}`));
  let added = 0;

  for (const raw of incoming) {
    const clip = sanitizeClip(raw);
    if (!clip) continue;
    const moment = `${clip.videoId}@${clip.seconds}`;
    if (ids.has(clip.id) || moments.has(moment)) continue;
    data.clips.push(clip);
    ids.add(clip.id);
    moments.add(moment);
    added += 1;
  }

  data.clips.sort((a, b) => b.savedAt - a.savedAt);
  await save(data);
  return { added, skipped: incoming.length - added };
}

// Agrupa los clips por episodio (video). No cambia el formato guardado: es solo una vista.
// Cada episodio trae sus clips ordenados por minuto.
export function groupByVideo(clips) {
  const episodes = new Map();
  for (const clip of clips) {
    let episode = episodes.get(clip.videoId);
    if (!episode) {
      episode = {
        videoId: clip.videoId,
        title: clip.title,
        channel: clip.channel,
        duration: 0,
        clips: [],
        lastSavedAt: 0,
      };
      episodes.set(clip.videoId, episode);
    }
    episode.clips.push(clip);
    episode.duration = Math.max(episode.duration, clip.duration || 0);
    episode.lastSavedAt = Math.max(episode.lastSavedAt, clip.savedAt || 0);
    if (!episode.title && clip.title) episode.title = clip.title;
    if (!episode.channel && clip.channel) episode.channel = clip.channel;
  }
  for (const episode of episodes.values()) episode.clips.sort((a, b) => a.seconds - b.seconds);
  return [...episodes.values()];
}
