// The module has no global listeners or startup code. Each map owns one empty host.
export { downloadArchitecturePng } from './download.js';

const mounted = new WeakSet();

/** Validate data once. IDs are opaque strings and never become markup or selectors. */
export function normalizeSteps(steps) {
  if (!Array.isArray(steps) || steps.length === 0) throw new TypeError('Provide at least one step');
  const seen = new Set();
  return Object.freeze(Array.from(steps, (step, index) => {
    const { id, label, description = '' } = step ?? {};
    if (typeof id !== 'string' || !id.trim() || typeof label !== 'string' || !label.trim() ||
        typeof description !== 'string') throw new TypeError('Invalid step at index ' + index);
    if (seen.has(id)) throw new TypeError('Duplicate step at index ' + index);
    seen.add(id);
    return Object.freeze({ id, label, description });
  }));
}

/** Return the keyboard destination, or null for keys the host should handle. */
export function focusIndex(key, current, count, rtl = false) {
  if (!Number.isInteger(current) || !Number.isInteger(count) || current < 0 || current >= count) {
    throw new RangeError('Invalid focus position');
  }
  switch (key) {
    case 'Home': return 0;
    case 'End': return count - 1;
    case 'ArrowUp': return Math.max(0, current - 1);
    case 'ArrowDown': return Math.min(count - 1, current + 1);
    case 'ArrowLeft': return rtl ? Math.min(count - 1, current + 1) : Math.max(0, current - 1);
    case 'ArrowRight': return rtl ? Math.max(0, current - 1) : Math.min(count - 1, current + 1);
    default: return null;
  }
}

/**
 * Mount a single-selection map with native buttons. onChange receives a step
 * and its index, or null and -1 when the focus view closes.
 */
export function createMap(host, { steps, onChange, renderIcon, controls, label } = {}) {
  if (host?.nodeType !== 1 || mounted.has(host) || host.childNodes.length) {
    throw new TypeError('Expected an empty, unmounted HTML element');
  }
  if ((onChange !== undefined && typeof onChange !== 'function') ||
      (renderIcon !== undefined && typeof renderIcon !== 'function')) {
    throw new TypeError('Callbacks must be functions');
  }

  const items = normalizeSteps(steps);
  const doc = host.ownerDocument;
  const list = doc.createElement('ol');
  list.className = 'isa-map';
  if (label) list.setAttribute('aria-label', label);
  let active = -1;
  let destroyed = false;

  const note = doc.createElement('p');
  note.className = 'isa-map__description';
  note.setAttribute('aria-live', 'polite');
  note.hidden = true;

  function selectAt(next) {
    if (destroyed) throw new Error('Map was destroyed');
    if (next === active) return;
    const previous = active;
    active = next;
    if (previous !== -1) buttons[previous].setAttribute('aria-expanded', 'false');
    if (active !== -1) buttons[active].setAttribute('aria-expanded', 'true');
    list.classList.toggle('isa-map--focused', active !== -1);
    if (!onChange) {
      note.textContent = items[active]?.description || '';
      note.hidden = !note.textContent;
    }
    onChange?.(items[active] ?? null, active);
  }

  function reset({ restoreFocus = false } = {}) {
    const previous = buttons[active];
    selectAt(-1);
    if (restoreFocus && previous?.isConnected) previous.focus();
  }

  function handleKey(event) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'Escape' && active !== -1) {
      event.preventDefault();
      reset({ restoreFocus: true });
      return;
    }
    const current = buttons.indexOf(event.target);
    if (current === -1) return;
    const rtl = doc.defaultView.getComputedStyle(list).direction === 'rtl';
    const next = focusIndex(event.key, current, items.length, rtl);
    if (next !== null) {
      event.preventDefault();
      buttons[next].focus();
    }
  }

  const buttons = items.map((step, index) => {
    const cell = doc.createElement('li');
    const button = doc.createElement('button');
    button.type = 'button';
    button.dataset.step = step.id;
    button.setAttribute('aria-expanded', 'false');
    if (controls) button.setAttribute('aria-controls', controls);
    const number = doc.createElement('span');
    number.className = 'isa-map__number';
    number.textContent = String(index + 1).padStart(2, '0');
    number.setAttribute('aria-hidden', 'true');
    const title = doc.createElement('span');
    title.className = 'isa-map__label';
    title.textContent = step.label;
    if (renderIcon) {
      const image = doc.createElement('span');
      image.className = 'isa-map__art';
      image.setAttribute('aria-hidden', 'true');
      image.append(renderIcon(step, index));
      button.append(image);
    }
    button.append(number, title);
    cell.append(button);
    list.append(cell);
    return button;
  });

  function activate(event) {
    const index = buttons.indexOf(event.target.closest('button[data-step]'));
    if (index >= 0) selectAt(index === active ? -1 : index);
  }

  list.addEventListener('click', activate);
  list.addEventListener('keydown', handleKey);
  host.append(list);
  if (!onChange) host.append(note);
  mounted.add(host);
  return Object.freeze({
    get selectedId() { return items[active]?.id ?? null; },
    select(id) {
      const index = items.findIndex(step => step.id === id);
      if (index < 0) throw new RangeError('Unknown step');
      selectAt(index);
    },
    reset,
    destroy() {
      if (destroyed) return;
      list.removeEventListener('keydown', handleKey);
      list.removeEventListener('click', activate);
      list.remove();
      note.remove();
      mounted.delete(host);
      active = -1;
      destroyed = true;
    }
  });
}
