import { addClip } from './lib/clips.js';
import { captureFromTab } from './lib/youtube.js';

// Muestra un aviso breve sobre el ícono de la extensión.
function flash(text, color) {
  chrome.action.setBadgeBackgroundColor({ color });
  chrome.action.setBadgeText({ text });
  setTimeout(() => chrome.action.setBadgeText({ text: '' }), 1800);
}

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'guardar-clip') return;

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const info = await captureFromTab(tab);
    const { duplicated } = await addClip(info);
    // "=" avisa que ese segundo del video ya estaba guardado.
    flash(duplicated ? '=' : 'OK', duplicated ? '#5B6B82' : '#2E7D32');
  } catch {
    flash('!', '#B3261E');
  }
});
