import test from 'node:test';
import assert from 'node:assert/strict';
import { mountFileDropZones, unmountFileDropZones } from '../js/ui/file-drop.js';

class MockClassList {
  values = new Set();

  add(...names) {
    names.forEach((name) => this.values.add(name));
  }

  remove(...names) {
    names.forEach((name) => this.values.delete(name));
  }
}

function createRoot({ disabled = false } = {}) {
  const listeners = new Map();
  const dispatchedEvents = [];
  const input = {
    id: 'photo-input',
    disabled,
    files: [],
    dispatchEvent(event) {
      dispatchedEvents.push(event);
    },
  };
  const zone = {
    dataset: { fileDropInput: 'photo-input' },
    classList: new MockClassList(),
    contains(target) {
      return target === this;
    },
    closest(selector) {
      return selector === '[data-file-drop]' ? this : null;
    },
  };
  const root = {
    ownerDocument: { defaultView: { Event } },
    addEventListener(type, handler) {
      listeners.set(type, handler);
    },
    removeEventListener(type, handler) {
      if (listeners.get(type) === handler) listeners.delete(type);
    },
    contains(target) {
      return target === zone;
    },
    querySelectorAll(selector) {
      return selector === 'input[type="file"]' ? [input] : [];
    },
    emit(type, event) {
      listeners.get(type)?.({ target: zone, preventDefault() {}, ...event });
    },
    listeners,
    input,
    zone,
    dispatchedEvents,
  };
  return root;
}

test('file drop: assigns dropped files and dispatches the existing change flow', () => {
  const root = createRoot();
  const files = [{ name: 'photo.png' }];
  mountFileDropZones(root);

  root.emit('dragenter', {});
  assert.ok(root.zone.classList.values.has('border-primary'));

  root.emit('drop', { dataTransfer: { files } });
  assert.equal(root.input.files, files);
  assert.equal(root.dispatchedEvents.length, 1);
  assert.equal(root.dispatchedEvents[0].type, 'change');
  assert.equal(root.dispatchedEvents[0].bubbles, true);
  assert.equal(root.zone.classList.values.has('border-primary'), false);

  unmountFileDropZones(root);
  assert.equal(root.listeners.size, 0);
});

test('file drop: disabled inputs do not receive dropped files', () => {
  const root = createRoot({ disabled: true });
  mountFileDropZones(root);
  root.emit('drop', { dataTransfer: { files: [{ name: 'photo.png' }] } });

  assert.deepEqual(root.input.files, []);
  assert.equal(root.dispatchedEvents.length, 0);
  unmountFileDropZones(root);
});
