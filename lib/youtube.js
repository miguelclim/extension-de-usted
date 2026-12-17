// Lee el video que se está reproduciendo en una pestaña de YouTube.
// No necesita content script: se inyecta una función puntual con chrome.scripting.

// Esta función se ejecuta DENTRO de la página de YouTube, así que debe ser autónoma
// (no puede usar nada de fuera de ella).
function pageCapture() {
  const video =
    document.querySelector('video.html5-main-video') || document.querySelector('video');
  if (!video) return null;

  const url = new URL(location.href);
  let videoId = url.searchParams.get('v');
  if (!videoId) {
    const match = url.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/);
    if (match) videoId = match[1];
  }
  if (!videoId) return null;

  const text = (selector) => {
    const node = document.querySelector(selector);
    return node ? node.textContent.trim() : '';
  };

  const title =
    text('ytd-watch-metadata h1') ||
    document.title.replace(/^\(\d+\)\s*/, '').replace(/\s*-\s*YouTube$/, '');
  const channel =
    text('ytd-watch-metadata ytd-channel-name a') ||
    text('#owner ytd-channel-name a') ||
    text('ytd-channel-name a');

  return {
    videoId,
    title,
    channel,
    seconds: Math.floor(video.currentTime || 0),
    duration: Number.isFinite(video.duration) ? Math.floor(video.duration) : 0,
  };
}

export async function captureFromTab(tab) {
  if (!tab || !tab.id || !/^https:\/\/www\.youtube\.com\//.test(tab.url || '')) {
    throw new Error('NO_YOUTUBE');
  }
  const [result] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: pageCapture,
  });
  if (!result || !result.result) throw new Error('NO_VIDEO');
  return result.result;
}

// También se ejecuta dentro de la página de YouTube.
function pageSeek(seconds) {
  const video =
    document.querySelector('video.html5-main-video') || document.querySelector('video');
  if (!video) return false;
  video.currentTime = seconds;
  return true;
}

// Mueve el video de la pestaña al minuto indicado.
export async function seekTab(tab, seconds) {
  if (!tab || !tab.id || !/^https:\/\/www\.youtube\.com\//.test(tab.url || '')) {
    throw new Error('NO_YOUTUBE');
  }
  const [result] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: pageSeek,
    args: [seconds],
  });
  return Boolean(result && result.result);
}
