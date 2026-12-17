// Ayudas de interfaz compartidas por el popup y la biblioteca.

// Crea elementos con textContent (nunca innerHTML) para que el contenido de los clips no pueda inyectar HTML.
export function el(tag, attrs = {}, ...kids) {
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

// Devuelve una función toast(mensaje, esError) que escribe en el elemento indicado.
export function createToast(node) {
  let timer;
  return (message, isError = false) => {
    node.textContent = message;
    node.className = isError ? 'toast error' : 'toast';
    node.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => (node.hidden = true), 3200);
  };
}

// Botón de eliminar que pide un segundo clic para confirmar.
export function confirmButton(label, confirmLabel, onConfirm) {
  const button = el('button', { class: 'link danger', type: 'button', text: label });
  let armed = false;
  let timer;
  button.addEventListener('click', async () => {
    if (!armed) {
      armed = true;
      button.textContent = confirmLabel;
      timer = setTimeout(() => {
        armed = false;
        button.textContent = label;
      }, 3000);
      return;
    }
    clearTimeout(timer);
    await onConfirm();
  });
  return button;
}
