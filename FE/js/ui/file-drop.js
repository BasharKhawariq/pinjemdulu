const mountedRoots = new WeakMap();
const ACTIVE_DROP_CLASSES = ['border-primary', 'bg-accent/20', 'ring-2', 'ring-primary'];

function getDropZone(root, event) {
  const zone = event.target?.closest?.('[data-file-drop]');
  return zone && root.contains(zone) ? zone : null;
}

function getInput(root, zone) {
  const inputId = zone.dataset.fileDropInput;
  return Array.from(root.querySelectorAll('input[type="file"]'))
    .find((input) => input.id === inputId) || null;
}

function setActive(zone, active) {
  zone.classList[active ? 'add' : 'remove'](...ACTIVE_DROP_CLASSES);
}

export function mountFileDropZones(root) {
  if (!root || mountedRoots.has(root)) return;

  const onDragEnter = (event) => {
    const zone = getDropZone(root, event);
    if (!zone) return;
    event.preventDefault();
    const input = getInput(root, zone);
    if (input && !input.disabled) setActive(zone, true);
  };

  const onDragOver = (event) => {
    const zone = getDropZone(root, event);
    if (!zone) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    const input = getInput(root, zone);
    if (input && !input.disabled) setActive(zone, true);
  };

  const onDragLeave = (event) => {
    const zone = getDropZone(root, event);
    if (!zone || (event.relatedTarget && zone.contains(event.relatedTarget))) return;
    setActive(zone, false);
  };

  const onDrop = (event) => {
    const zone = getDropZone(root, event);
    if (!zone) return;
    event.preventDefault();
    setActive(zone, false);

    const input = getInput(root, zone);
    const files = event.dataTransfer?.files;
    if (!input || input.disabled || !files?.length) return;

    input.files = files;
    const EventConstructor = root.ownerDocument?.defaultView?.Event || globalThis.Event;
    input.dispatchEvent(new EventConstructor('change', { bubbles: true }));
  };

  root.addEventListener('dragenter', onDragEnter);
  root.addEventListener('dragover', onDragOver);
  root.addEventListener('dragleave', onDragLeave);
  root.addEventListener('drop', onDrop);
  mountedRoots.set(root, { onDragEnter, onDragOver, onDragLeave, onDrop });
}

export function unmountFileDropZones(root) {
  const handlers = root && mountedRoots.get(root);
  if (!handlers) return;

  root.removeEventListener('dragenter', handlers.onDragEnter);
  root.removeEventListener('dragover', handlers.onDragOver);
  root.removeEventListener('dragleave', handlers.onDragLeave);
  root.removeEventListener('drop', handlers.onDrop);
  mountedRoots.delete(root);
}
