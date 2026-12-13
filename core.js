// Interactive map primitives. Serve this directory over HTTP and open index.html.
// The host supplies CLIENT_PRODUCTS, CLIENT_PRODUCT_ALIASES and renderClientCapabilities.
// See example.js for the six-column layout and local catalog. No dependencies required.
'use strict';
window.downloadArchitecturePng = function({ blob, filename }) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
};

if (document.getElementById('architectureBoard')) {
/* A local presentation lens, independent of the subarchitecture journey. */
(() => {
  const board = document.getElementById('architectureBoard');
  const grid = document.getElementById('pillarGrid');
  const cross = document.getElementById('crossGrid');
  const viewport = board.closest('.board-viewport');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const duration = 1000;
  const supportsFocus = () => ['products', 'capabilities'].includes(board.dataset.stage);
  const isGeneralReading = () => ['areas', 'products', 'capabilities'].includes(board.dataset.stage);
  const selector = '#pillarGrid > [data-zoom-node], #crossGrid [data-zoom-node]';
  let selected = '', baseline = null, current = null, frame = 0, revision = 0;
  let resizePending = false;
  let boxMotion = [];
  let textMotion = [], textLayer = null, textOrigin = null;
  let groupRoutes = new Map();
  const textIds = new WeakMap();
  let nextTextId = 0;
  const nodes = () => [...board.querySelectorAll(selector)];
  const numbers = value => value.split(' ').map(parseFloat);
  const english = () => document.documentElement.lang === 'en';

  function setNodeZoom(node, zoom) {
    if (zoom == null) {
      node.style.removeProperty('zoom');
      node.style.removeProperty('--presentation-frame-border-width');
      return;
    }
    node.style.zoom = zoom;
    // CSS zoom can snap a 1px border down to half a pixel. Keep the outer
    // frame at one board pixel while its content scales; epsilon avoids
    // floating-point rounding below the device-pixel boundary.
    node.style.setProperty('--presentation-frame-border-width', `${1.01 / zoom}px`);
  }

  const mixRect = (from, to, progress) => Object.fromEntries(['x', 'y', 'width', 'height'].map(key => [key, from[key] + (to[key] - from[key]) * progress]));
  const phase = progress => { const t = Math.max(0, Math.min(1, progress)); return t * t * (3 - 2 * t); };

  function prepareGroupRoutes(before, after) {
    const previous = new Map(groupRoutes);
    groupRoutes.clear();
    const starts = new Map(before.map(rect => [rect.element, rect]));
    const parents = board.querySelectorAll('.integration-product-groups, .applications-product-groups, .capability-groups, .security-family-items');
    for (const parent of parents) {
      const a = starts.get(parent), b = after.get(parent);
      if (!a || !b) continue;
      const children = [...parent.children].filter(element => starts.has(element) && after.has(element));
      const columns = snapshot => new Set(children.map(element => Math.round((snapshot.get(element).x - snapshot.get(parent).x) / snapshot.get(parent).width * 20))).size;
      let fromColumns = columns(starts);
      const toColumns = columns(after), prior = previous.get(children[0]);
      // During interruption, partially travelled columns may still count like
      // the destination. Keep the logical direction of the interrupted reflow.
      if (fromColumns === toColumns && prior) fromColumns = toColumns === prior.toColumns ? prior.fromColumns : prior.toColumns;
      if (fromColumns === toColumns) continue;
      for (const element of children) groupRoutes.set(element, { from: starts.get(element), to: after.get(element), parentFrom: a, parentTo: b, fromColumns, toColumns, expanding: toColumns > fromColumns });
    }
  }

  function motionRect(element, from, to, progress) {
    let anchor = element;
    while (anchor && !groupRoutes.has(anchor)) anchor = anchor.parentElement;
    if (!anchor) return mixRect(from, to, progress);
    const route = groupRoutes.get(anchor), parent = mixRect(route.parentFrom, route.parentTo, progress);
    // Open a free column before moving rows into it. The inverse first restores
    // vertical order, then widens the cards. All descendants share this route.
    const px = phase(progress * 2 - (route.expanding ? 0 : 1));
    const py = phase(progress * 2 - (route.expanding ? 1 : 0));
    const relative = (rect, container, key) => (rect[key] - (key === 'x' ? container.x : key === 'y' ? container.y : 0)) / container[key === 'x' || key === 'width' ? 'width' : 'height'];
    const group = Object.fromEntries(['x', 'y', 'width', 'height'].map(key => {
      const horizontal = key === 'x' || key === 'width', t = horizontal ? px : py;
      const a = relative(route.from, route.parentFrom, key), b = relative(route.to, route.parentTo, key);
      return [key, (key === 'x' ? parent.x : key === 'y' ? parent.y : 0) + (a + (b - a) * t) * parent[horizontal ? 'width' : 'height']];
    }));
    return Object.fromEntries(['x', 'y', 'width', 'height'].map(key => {
      const a = relative(from, route.from, key), b = relative(to, route.to, key);
      return [key, (key === 'x' ? group.x : key === 'y' ? group.y : 0) + (a + (b - a) * progress) * group[key === 'x' || key === 'width' ? 'width' : 'height']];
    }));
  }

  // Measure native words without inserting wrappers into product labels. The
  // live DOM keeps layout, accessible names and links throughout the motion.
  function textPositions() {
    const positions = new Map();
    for (const root of nodes()) {
      const rootScale = root.getBoundingClientRect().width / root.offsetWidth;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const styles = new Map();
      while (walker.nextNode()) {
        const node = walker.currentNode, element = node.parentElement;
        if (!node.textContent.trim() || element.closest('svg, script, style, [aria-hidden="true"], .product-mark, .ask-domain-mark')) continue;
        if (!styles.has(element)) {
          const visible = element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
          const computed = getComputedStyle(element);
          let opacity = 1;
          for (let ancestor = element; ancestor && ancestor !== board.parentElement; ancestor = ancestor.parentElement) opacity *= Number(getComputedStyle(ancestor).opacity);
          styles.set(element, visible ? {
            fontFamily: computed.fontFamily, fontSize: computed.fontSize,
            fontWeight: computed.fontWeight, fontStyle: computed.fontStyle,
            fontStretch: computed.fontStretch, fontVariant: computed.fontVariant,
            letterSpacing: computed.letterSpacing, textTransform: computed.textTransform,
            lineHeight: computed.lineHeight, textAlign: computed.textAlign,
            color: computed.color, opacity
          } : null);
        }
        const style = styles.get(element);
        if (!style) continue;
        if (!textIds.has(node)) textIds.set(node, ++nextTextId);
        const id = textIds.get(node), range = document.createRange();
        const owner = element.closest('.product-tile > span:not(.product-origin-badge), .pillar-label, .layer-morph-title, .capability-item > span, .layer-capability > span, h3, h4, p') || element;
        let index = 0;
        for (const match of node.textContent.matchAll(/\S+/g)) {
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          const rect = range.getBoundingClientRect();
          if (rect.width && rect.height) positions.set(`${id}:${index}`, {
            key: `${id}:${index}`, node, element, index, text: match[0], style,
            multiline: range.getClientRects().length > 1, rootScale,
            owner, parent: owner.getBoundingClientRect(),
            rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
          });
          index++;
        }
      }
    }
    return positions;
  }

  function clearTextMotion() {
    textLayer?.remove();
    textLayer = null;
    textMotion.forEach(({ from }) => from.element.removeAttribute('data-presentation-text-source'));
    textMotion = [];
  }

  function captureTextMotion() {
    const positions = textPositions();
    // A second click reverses from the words actually on screen, not from the
    // hidden live text which may already have wrapped onto another line.
    for (const { from, element, parent, layout } of textMotion) {
      if (!positions.has(from.key)) continue;
      if (Number(element.style.opacity) === 0) continue;
      const range = document.createRange();
      range.selectNodeContents(element);
      const rect = range.getBoundingClientRect();
      const position = positions.get(from.key);
      position.visuals ||= [];
      const snapshot = {
        ...from, parent, visuals: undefined,
        style: { ...layout.style, opacity: Number(element.style.opacity) },
        rootScale: layout.rootScale * rect.width / layout.rect.width,
        rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
      };
      position.visuals.push(snapshot);
      position.rect = snapshot.rect;
      position.parent = parent;
    }
    return positions;
  }

  function prepareTextMotion(before, after) {
    textOrigin = board.getBoundingClientRect();
    textLayer = document.createElement('div');
    textLayer.className = 'presentation-text-motion';
    textLayer.setAttribute('aria-hidden', 'true');
    textLayer.dataset.i18nIgnore = '';
    const reflow = new Set();
    for (const [key, from] of before) {
      const to = after.get(key);
      if (to && (from.visuals || from.multiline || to.multiline || Math.abs((from.rect.y - from.parent.y) / from.rect.height - (to.rect.y - to.parent.y) / to.rect.height) > .35)) reflow.add(from.owner);
    }
    const add = (from, to, phase, layout = from) => {
      const element = document.createElement('span');
      element.className = 'presentation-motion-word';
      element.textContent = from.text;
      Object.assign(element.style, layout.style);
      if (layout.multiline) {
        element.style.whiteSpace = 'normal';
        element.style.overflowWrap = 'anywhere';
        element.style.width = `${layout.rect.width / layout.rootScale + .1}px`;
      }
      if (!textIds.has(from.element)) textIds.set(from.element, ++nextTextId);
      const source = String(textIds.get(from.element));
      element.dataset.key = from.key;
      element.dataset.phase = phase;
      element.dataset.source = source;
      element.dataset.node = [...from.element.childNodes].indexOf(from.node);
      element.dataset.word = from.index;
      textLayer.append(element);
      textMotion.push({ from, to, element, source, phase, layout });
    };
    for (const [key, from] of before) {
      const to = after.get(key);
      if (!to || to.text !== from.text) continue;
      if (reflow.has(from.owner)) {
        for (const visual of from.visuals || [from]) add(visual, to, 'old');
        add(from, to, 'new', to);
      } else add(from, to, 'move');
    }
    document.body.append(textLayer);
    // Use text metrics (not the span's line box) so the temporary rendering
    // lands exactly on the native glyphs at either end, with uniform scaling.
    for (const part of textMotion) {
      const range = document.createRange();
      range.selectNodeContents(part.element);
      const rect = range.getBoundingClientRect();
      part.native = { x: rect.x, y: rect.y, width: rect.width };
      part.from.element.dataset.presentationTextSource = part.source;
    }
    paintTextMotion(0);
  }

  function paintTextMotion(progress) {
    if (!textLayer) return;
    const origin = board.getBoundingClientRect(), clip = viewport.getBoundingClientRect();
    textLayer.style.clipPath = `inset(${Math.max(0, clip.top)}px ${Math.max(0, innerWidth - clip.right)}px ${Math.max(0, innerHeight - clip.bottom)}px ${Math.max(0, clip.left)}px)`;
    const t = Math.max(0, Math.min(1, (progress - .32) / .36)), fade = t * t * (3 - 2 * t);
    for (const part of textMotion) {
      const { from, to, element, native, phase, layout } = part;
      const localRect = rect => ({ x: rect.x - textOrigin.x, y: rect.y - textOrigin.y, width: rect.width, height: rect.height });
      const parent = motionRect(from.element, localRect(from.parent), localRect(to.parent), progress);
      parent.x += origin.x;
      parent.y += origin.y;
      part.parent = parent;
      let x, y, width;
      if (phase === 'move') {
        const rect = motionRect(from.element, localRect(from.rect), localRect(to.rect), progress);
        x = rect.x + origin.x;
        y = rect.y + origin.y;
        width = rect.width;
        element.style.opacity = from.style.opacity + (to.style.opacity - from.style.opacity) * progress;
      } else {
        // Preserve each complete line arrangement while its box moves. The
        // two layouts dissolve together instead of words crossing each other.
        const fit = Math.min(parent.width / layout.parent.width, parent.height / layout.parent.height);
        x = parent.x + (layout.rect.x - layout.parent.x) * fit;
        y = parent.y + (layout.rect.y - layout.parent.y) * fit;
        width = layout.rect.width * fit;
        element.style.opacity = layout.style.opacity * (phase === 'old' ? 1 - fade : fade);
      }
      // CSS zoom quantizes font ascender boxes at small sizes. Width preserves
      // the actual glyph advance/spacing; apply that scale to both axes.
      const scale = width / native.width;
      element.style.transform = `translate(${x - native.x * scale}px, ${y - native.y * scale}px) scale(${scale})`;
    }
  }

  function clearBoxMotion() {
    boxMotion.forEach(({ element, originalStyle }) => {
      if (originalStyle === null) element.removeAttribute('style');
      else element.setAttribute('style', originalStyle);
    });
    boxMotion = [];
  }

  function boxPositions() {
    const origin = board.getBoundingClientRect();
    const content = '.pillar-body, .intelligence-operations-content, .security-product-groups, .security-capability-clusters';
    return [...board.querySelectorAll(`:is(${content}), :is(${content}) *`)].filter(element => {
      if (element.closest('svg') && element.tagName.toLowerCase() !== 'svg') return false;
      if (!element.checkVisibility({ checkVisibilityCSS: true })) return false;
      const style = getComputedStyle(element);
      const painted = !['transparent', 'rgba(0, 0, 0, 0)'].includes(style.backgroundColor)
        || ['Top', 'Right', 'Bottom', 'Left'].some(side => parseFloat(style[`border${side}Width`]) > 0);
      const container = element.childElementCount && !element.matches('span, strong, h2, h3, h4, p');
      return painted || container || element.matches('img, svg, .product-mark, .ask-domain-mark');
    }).map(element => {
      const rect = element.getBoundingClientRect();
      return { element, x: rect.x - origin.x, y: rect.y - origin.y, width: rect.width, height: rect.height };
    }).filter(rect => rect.width > 0 && rect.height > 0);
  }

  function paintBoxMotion(progress) {
    const origin = board.getBoundingClientRect();
    const scales = new Map(nodes().map(node => [node, node.getBoundingClientRect().width / node.offsetWidth]));
    const positions = boxMotion.map(part => {
      const { element, from, to } = part;
      const scale = scales.get(element.closest('[data-zoom-node]')) || 1;
      const rect = motionRect(element, from, to, progress);
      element.style.setProperty('width', `${rect.width / scale}px`, 'important');
      element.style.setProperty('height', `${rect.height / scale}px`, 'important');
      return { part, element, rect, scale };
    });
    // Parent boxes precede their descendants, including cropped logo wrappers.
    // Use the captured visual box only once, without reapplying logo transforms.
    positions.forEach(({ part, element, rect, scale }) => {
      const native = element.getBoundingClientRect();
      part.x += (origin.x + rect.x - native.x) / scale;
      part.y += (origin.y + rect.y - native.y) / scale;
      element.style.setProperty('translate', `${part.x}px ${part.y}px`, 'important');
    });
  }

  function fitReadingNodes() {
    if (!supportsFocus()) return;
    const capabilities = board.dataset.stage === 'capabilities';
    // Leave a real lane below the complete content stack. Fit uniform pillar
    // zoom to the available height instead of painting cards over the control.
    for (let pass = 0; pass < 5; pass++) {
      let adjusted = false;
      for (const node of grid.querySelectorAll(':scope > [data-zoom-node]')) {
        if (capabilities && node.dataset.zoomNode !== 'build') continue;
        const body = node.querySelector('.pillar-body');
        const footer = node.querySelector('.presentation-focus-footer');
        if (!body || !footer) continue;
        const top = body.getBoundingClientRect().top;
        const scale = node.getBoundingClientRect().width / node.offsetWidth;
        const content = capabilities
          ? '.capability-item, .capability-group, .capability-tags'
          : '.product-tile, .product-group, .integration-suite-product, .build-governance-frame, .automation-family-link, .task-link';
        const bottom = Math.max(top, ...[...body.querySelectorAll(content)].map(element => element.getBoundingClientRect().bottom));
        // Reserve the capability reveal's 8px travel plus a visible gutter.
        const available = footer.getBoundingClientRect().top - top - (capabilities ? 16 : 6) * scale;
        const used = bottom - top;
        if (available > 0 && used > available + .25) {
          setNodeZoom(node, (parseFloat(node.style.zoom) || 1) * available / used);
          adjusted = true;
        }
      }
      if (!adjusted) break;
    }
  }

  function controls() {
    nodes().forEach(node => {
      const key = node.dataset.zoomNode;
      let button = node.querySelector(':scope > .presentation-focus-hitarea');
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'presentation-focus-hitarea';
        button.dataset.presentationFocus = key;
        button.innerHTML = `<span class="${key === 'intelligence' || key === 'security' ? 'presentation-focus-rail' : 'presentation-focus-footer'}" aria-hidden="true"></span>`;
        node.append(button);
      }
      const label = node.querySelector('.pillar-label, .layer-morph-title');
      button.setAttribute('aria-label', `${english() ? (selected === key ? 'Restore' : 'Enlarge') : (selected === key ? 'Restaurar' : 'Ampliar')} ${label?.textContent.trim() || key}`);
      button.setAttribute('aria-expanded', String(selected === key));
      button.disabled = !supportsFocus();
      const content = board.dataset.stage === 'capabilities' ? (english() ? 'capabilities' : 'capacidades') : (english() ? 'products' : 'productos');
      button.title = `${english() ? (selected === key ? 'Restore' : 'Enlarge') : (selected === key ? 'Restaurar' : 'Ampliar')} ${content}`;
      const heading = node.querySelector(':scope > .pillar-zoom-hitarea, :scope > .layer-zoom-hitarea');
      if (heading && isGeneralReading()) {
        const architectureEntry = ['intelligence', 'security'].includes(key);
        heading.disabled = !supportsFocus() && !architectureEntry;
        if (architectureEntry) {
          const title = `${english() ? 'Open architecture:' : 'Abrir arquitectura:'} ${label?.textContent.trim() || key}`;
          heading.title = title;
          heading.setAttribute('aria-label', title);
          heading.removeAttribute('aria-expanded');
          heading.style.cursor = 'pointer';
        } else if (supportsFocus()) {
          heading.title = button.title;
          heading.setAttribute('aria-label', button.getAttribute('aria-label'));
          heading.setAttribute('aria-expanded', String(selected === key));
          heading.style.cursor = selected === key ? 'zoom-out' : 'zoom-in';
        } else {
          heading.removeAttribute('title');
          heading.setAttribute('aria-label', label?.textContent.trim() || key);
          heading.removeAttribute('aria-expanded');
          heading.style.cursor = 'default';
        }
      } else if (heading) heading.disabled = false;
      if (['intelligence', 'security'].includes(key)) {
        // The title cap and white magnifier gutter belong to the frame, not
        // to reading content. Give both their own persistent transition boxes.
        const rail = button.querySelector('.presentation-focus-rail');
        [[heading, `presentation-title-${key}`], [rail, `presentation-rail-${key}`]].forEach(([element, identity]) => {
          if (!element) return;
          if (isGeneralReading()) {
            element.dataset.morphKey = identity;
            element.style.viewTransitionName = identity;
          } else {
            delete element.dataset.morphKey;
            element.style.removeProperty('view-transition-name');
          }
        });
      } else {
        // Keep each magnifier above the moving pillar surface instead of
        // letting it disappear into the root snapshot during reading changes.
        const footer = button.querySelector('.presentation-focus-footer');
        if (footer && supportsFocus()) {
          footer.dataset.morphKey = `presentation-footer-${key}`;
          footer.style.viewTransitionName = `presentation-footer-${key}`;
        } else if (footer) {
          delete footer.dataset.morphKey;
          footer.style.removeProperty('view-transition-name');
        }
      }
      if (label) {
        node.style.setProperty('--presentation-heading-height', `${label.offsetHeight}px`);
        node.style.setProperty('--presentation-heading-width', `${label.offsetLeft + label.offsetWidth}px`);
      }
    });
    if (!selected && !baseline && !frame) {
      nodes().forEach(node => setNodeZoom(node, null));
      fitReadingNodes();
    }
  }

  function clearStyles() {
    clearTextMotion();
    clearBoxMotion();
    delete board.dataset.presentationMoving;
    groupRoutes.clear();
    board.style.removeProperty('grid-template-rows');
    board.style.removeProperty('--pillar-columns');
    cross.style.removeProperty('grid-template-rows');
    delete board.dataset.presentationActive;
    nodes().forEach(node => {
      setNodeZoom(node, null);
      delete node.dataset.presentationSelected;
      delete node.dataset.presentationTwoColumns;
    });
  }

  function measure() {
    clearStyles();
    fitReadingNodes();
    return {
      columns: numbers(getComputedStyle(grid).gridTemplateColumns),
      rows: numbers(getComputedStyle(board).gridTemplateRows),
      cross: numbers(getComputedStyle(cross).gridTemplateRows),
      zooms: nodes().map(node => parseFloat(node.style.zoom) || 1)
    };
  }

  function target(key) {
    const next = structuredClone(baseline);
    const all = nodes(), index = all.findIndex(node => node.dataset.zoomNode === key);
    if (index < 0) return next;
    if (index < 6) {
      const width = baseline.columns[index];
      const total = baseline.columns.reduce((a, b) => a + b, 0);
      const enlarged = width * (['integration', 'applications'].includes(key) ? 1.9 : 1.65);
      const ratio = (total - enlarged) / (total - width);
      next.columns = baseline.columns.map((w, i) => i === index ? enlarged : w * ratio);
      next.zooms = all.map((_, i) => i === index ? 1.28 : i < 6 ? ratio : 1);
    } else {
      const rowIndex = key === 'intelligence' ? 0 : 1;
      const extra = baseline.cross[rowIndex] * (board.dataset.stage === 'capabilities' && key === 'security' ? .95 : .7);
      next.cross[rowIndex] += extra;
      next.rows[1] -= extra;
      next.rows[2] += extra;
      next.zooms = all.map((_, i) => i === index ? 1.25 : i < 6 ? next.rows[1] / baseline.rows[1] : 1);
    }
    return next;
  }

  function paint(state) {
    board.style.setProperty('--pillar-columns', state.columns.map(v => `${v}px`).join(' '));
    board.style.gridTemplateRows = state.rows.map(v => `${v}px`).join(' ');
    cross.style.gridTemplateRows = state.cross.map(v => `${v}px`).join(' ');
    nodes().forEach((node, i) => setNodeZoom(node, state.zooms[i]));
    current = state;
  }

  function focus(key, animate = true) {
    if (!supportsFocus()) return;
    revision++;
    resizePending = false;
    cancelAnimationFrame(frame);
    if (!baseline) baseline = measure();
    const shouldAnimate = animate && !reduced.matches;
    const textFrom = shouldAnimate ? captureTextMotion() : null;
    const boxesFrom = shouldAnimate ? boxPositions() : [];
    clearTextMotion();
    clearBoxMotion();
    const from = current || baseline;
    selected = key;
    const wideColumn = grid.querySelector('.pillar-integration, .pillar-applications');
    if (wideColumn?.dataset.zoomNode === key) wideColumn.dataset.presentationTwoColumns = '';
    nodes().forEach(node => {
      if (node.dataset.zoomNode === key) node.dataset.presentationSelected = key;
      else delete node.dataset.presentationSelected;
    });
    board.dataset.presentationActive = key;
    controls();
    const to = target(key);
    const finish = () => {
      frame = 0;
      clearTextMotion();
      clearBoxMotion();
      delete board.dataset.presentationMoving;
      groupRoutes.clear();
      ['integration', 'applications'].forEach(key => {
        const column = grid.querySelector('.pillar-' + key);
        if (column && selected !== key) delete column.dataset.presentationTwoColumns;
      });
      if (!selected) { clearStyles(); baseline = current = null; }
      window.onMapLayout?.();
      controls();
    };
    if (!shouldAnimate) {
      paint(to);
      fitReadingNodes();
      to.zooms = nodes().map(node => parseFloat(node.style.zoom) || 1);
      finish();
      return;
    }
    board.dataset.presentationMoving = '';
    paint(to);
    // Measure the real return layout, including grids that collapse only once
    // the lens finishes. Restore their live state while the boxes travel.
    const collapsing = [...grid.querySelectorAll('[data-presentation-two-columns]')].filter(node => node.dataset.zoomNode !== key);
    collapsing.forEach(node => delete node.dataset.presentationTwoColumns);
    fitReadingNodes();
    to.zooms = nodes().map(node => parseFloat(node.style.zoom) || 1);
    const textTo = textPositions();
    const destinations = new Map(boxPositions().map(position => [position.element, position]));
    prepareGroupRoutes(boxesFrom, destinations);
    collapsing.forEach(node => { node.dataset.presentationTwoColumns = ''; });
    if (boxesFrom.length) {
      boxMotion = boxesFrom.filter(from => destinations.has(from.element)).map(from => ({ element: from.element, originalStyle: from.element.getAttribute('style'), from, to: destinations.get(from.element), x: 0, y: 0 }));
      // Pin ancestors before their children leave flow. Set invariant styles
      // once, rather than reparsing them for every card on every frame.
      for (const { element } of boxMotion) for (const [property, value] of Object.entries({
        position: 'absolute', left: '0px', top: '0px', margin: '0px',
        'box-sizing': 'border-box', 'min-width': '0px', 'min-height': '0px',
        'max-width': 'none', 'max-height': 'none', transform: 'none', translate: 'none'
      })) element.style.setProperty(property, value, 'important');
      paint(from);
      paintBoxMotion(0);
    } else paint(from);
    prepareTextMotion(textFrom, textTo);
    const start = performance.now();
    // Animate layout and uniform zoom together. Text is never stretched by
    // independent X/Y transforms, and interrupted clicks start where we are.
    const tick = now => {
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      const ease = t * t * (3 - 2 * t);
      paint(Object.fromEntries(Object.keys(to).map(k => [k, to[k].map((v, i) => from[k][i] + (v - from[k][i]) * ease)])));
      if (boxMotion.length) paintBoxMotion(ease);
      paintTextMotion(ease);
      if (t < 1) frame = requestAnimationFrame(tick);
      else finish();
    };
    frame = requestAnimationFrame(tick);
  }

  function reset() {
    revision++;
    resizePending = false;
    cancelAnimationFrame(frame);
    frame = 0;
    selected = '';
    baseline = current = null;
    clearStyles();
    window.onMapLayout?.();
    controls();
  }

  // The entire free surface owns presentation focus, including suite gaps.
  // Upper headings, family backgrounds and suite gaps share the same lens.
  // The horizontal titles retain their architecture entries beside the lens.
  board.addEventListener('click', event => {
    if (!isGeneralReading()) return;
    const architectureEntry = event.target.closest('.macro-band, #crossGrid [data-zoom-node="intelligence"] > .layer-zoom-hitarea, [data-enter-security]');
    if (architectureEntry) {
      if (selected) reset();
      return;
    }
    const button = event.target.closest('[data-presentation-focus]');
    const node = event.target.closest('[data-zoom-node]');
    const freeSurface = nodes().includes(node)
      && !event.target.closest('[data-ai-product], [data-product-container], .product-tile, .task-link, .automation-family-link, .suite-product-link');
    if (button || freeSurface) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!supportsFocus()) return;
      const key = button?.dataset.presentationFocus || node.dataset.zoomNode;
      focus(selected === key ? '' : key);
    } else if (selected && event.target.closest('[data-enter-zoom], [data-enter-security], [data-ai-product], [data-product-container]')) {
      event.productMapPillar = selected;
      reset();
    }
  }, true);
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !selected || !supportsFocus()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const button = board.querySelector(`[data-presentation-focus="${selected}"]`);
    focus('');
    button?.focus({ preventScroll: true });
  }, true);
  new MutationObserver(() => {
    if (!supportsFocus()) reset();
    else controls();
  }).observe(board, { attributes: true, attributeFilter: ['data-stage'] });
  new MutationObserver(controls).observe(cross, { childList: true });
  new MutationObserver(() => {
    if (frame || selected) focus(selected, false);
    else controls();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  new ResizeObserver(() => {
    if (!selected && !frame) {
      requestAnimationFrame(() => requestAnimationFrame(controls));
      return;
    }
    const key = selected, requestedRevision = ++revision;
    resizePending = true;
    cancelAnimationFrame(frame);
    frame = 0;
    clearStyles();
    window.onMapLayout?.();
    baseline = current = null;
    // The shared fit runs in the next animation frame; measure after it.
    // Keep logical selection until then. A newer click or Escape cancels this
    // pending resize instead of unexpectedly bringing an old focus back.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (revision === requestedRevision && selected === key && supportsFocus()) focus(key, false);
    }));
  }).observe(viewport);
  reduced.addEventListener('change', () => { if (selected || frame) focus(selected, false); });
  window.PillarFocus = {
    reset,
    syncControls: controls,
    restore(key) {
      if (nodes().some(node => node.dataset.zoomNode === key)) focus(key, false);
    },
    duration,
    get selected() { return selected; },
    get moving() { return Boolean(frame) || resizePending; }
  };
  controls();
})();

(function () {
  'use strict';

  const selector = '[data-ai-product],[data-air-product],[data-sr-product],[data-anr-product]';
  const idFor = element => element?.dataset.aiProduct || element?.dataset.airProduct || element?.dataset.srProduct || element?.dataset.anrProduct;
  const known = id => Boolean(window.CLIENT_PRODUCTS[window.CLIENT_PRODUCT_ALIASES[id] || id]);
  const destination = id => `capabilities.html?id=${encodeURIComponent(id)}`;
  const board = document.getElementById('architectureBoard');
  const references = ['#data-security', '#ai-ml-analytics', '#ai-applications'];

  function hostWindow() {
    try {
      if (parent !== window && parent.location.origin === location.origin) return parent;
    } catch { /* A cross-origin host does not own client navigation. */ }
    return window;
  }

  function remember(id, control, reference) {
    try {
      const host = hostWindow();
      const url = new URL(host.location.href);
      if (url.pathname.endsWith('/architecture.html')) url.pathname = '/index.html';
      if (references.includes(location.hash)) url.hash = location.hash;
      if (board?.dataset.stage === 'zoom' && board.dataset.zoomJourney === 'ready') url.hash = '#ai-ready-data';
      if (!url.hash) url.hash = '#arquitectura';
      if (['areas', 'capabilities', 'products'].includes(board?.dataset.stage)) url.searchParams.set('view', board.dataset.stage);
      else if (!url.searchParams.has('view')) url.searchParams.set('view', 'products');
      sessionStorage.setItem('client-capability-return', JSON.stringify({
        id,
        url: url.href,
        position: window.captureClientProductMapPosition?.(id, control, reference)
      }));
    } catch { /* Direct entry retains a valid default return. */ }
  }

  function open(id, control, reference) {
    if (!known(id)) return false;
    remember(id, control, reference);
    hostWindow().location.assign(new URL(destination(id), location.href).href);
    return true;
  }

  function prepare() {
    document.querySelectorAll(selector).forEach(element => {
      if (!known(idFor(element)) || element.getAttribute('aria-hidden') === 'true') return;
      if (element.tagName === 'SPAN' && element.getAttribute('role') !== 'link') {
        element.setAttribute('role', 'link');
        element.tabIndex = 0;
      }
      element.classList.add('client-capability-link');
    });
  }

  document.addEventListener('click', event => {
    const control = event.target.closest(selector);
    const id = idFor(control);
    if (!known(id) || control.getAttribute('aria-hidden') === 'true') return;
    if (control.tagName === 'A') {
      if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) remember(id, control);
      // Links keep native navigation and context-menu actions. The map's
      // preview buttons own their first-touch behavior.
      event.stopPropagation();
    } else if (control.tagName === 'SPAN') {
      event.preventDefault();
      event.stopPropagation();
      open(id, control);
    }
  }, true);

  document.addEventListener('keydown', event => {
    const control = event.target.closest('span.client-capability-link');
    if (!control || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    open(idFor(control), control);
  }, true);

  window.ClientProductNavigation = { open };
  prepare();
  new MutationObserver(prepare).observe(document.querySelector('main'), { childList: true, subtree: true });

  let wasReadyZoom = board?.dataset.stage === 'zoom' && board.dataset.zoomJourney === 'ready';
  if (board) new MutationObserver(() => {
    const ready = board.dataset.stage === 'zoom' && board.dataset.zoomJourney === 'ready';
    if (wasReadyZoom && !ready) {
      const host = hostWindow();
      if (host.location.hash === '#ai-ready-data') host.history.replaceState(host.history.state, '', `${host.location.pathname}${host.location.search}#arquitectura`);
    }
    wasReadyZoom = ready;
  }).observe(board, { attributes: true, attributeFilter: ['data-stage', 'data-zoom-journey'] });
})();
} else if (document.getElementById('sectionStage')) {
(function () {
  'use strict';

  const root = document.documentElement;
  let rendered = false;
  let readyRequested = false;
  let finishing = false;
  let failed = false;
  let watchdog;
  let removalTimer;
  let slowTimer;
  let language = 'es';
  try {
    language = localStorage.getItem('map-language') === 'en' ? 'en' : 'es';
  } catch {
    // The loading view still works when browser storage is unavailable.
  }
  root.dataset.pageLoadingLanguage = language;
  root.lang = language;
  root.dataset.pageLoadingState = 'loading';

  function finishTransition() {
    const view = document.querySelector('#productPageLoading');
    if (view) view.hidden = true;
    root.classList.remove('product-page-revealing');
    clearTimeout(removalTimer);
  }

  function reveal() {
    clearTimeout(watchdog);
    clearTimeout(slowTimer);
    root.dataset.pageLoadingState = 'ready';
    document.querySelectorAll('[data-loading-surface]').forEach((surface) => {
      surface.removeAttribute('inert');
      surface.removeAttribute('aria-busy');
    });
    root.classList.remove('product-page-pending');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finishTransition();
      return;
    }
    root.classList.add('product-page-revealing');
    // This is only cleanup of the fade: the product is already usable.
    removalTimer = setTimeout(finishTransition, 220);
  }

  function fail() {
    if (root.dataset.pageLoadingState === 'ready' || failed) return;
    failed = true;
    clearTimeout(watchdog);
    clearTimeout(slowTimer);
    root.dataset.pageLoadingState = 'error';
    const show = () => {
      const view = document.querySelector('#productPageLoading');
      if (!view) return;
      view.querySelector('[data-loading-status]').hidden = true;
      view.querySelector('[data-loading-error]').hidden = false;
      view.querySelector('[data-loading-track]').hidden = true;
      view.querySelector('[data-loading-actions]').hidden = false;
    };
    if (document.readyState === 'loading' && !document.querySelector('#productPageLoading')) {
      document.addEventListener('DOMContentLoaded', show, { once: true });
    } else show();
  }

  function waitForImage(image) {
    if (!image || image.complete) return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        image.removeEventListener('load', done);
        image.removeEventListener('error', done);
        resolve();
      };
      image.addEventListener('load', done, { once: true });
      image.addEventListener('error', done, { once: true });
    });
  }

  async function ready() {
    if (!rendered || finishing || failed) return;
    readyRequested = true;
    finishing = true;
    if (document.readyState === 'loading') {
      await new Promise((resolve) => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
    }
    // Let language initialization and the first selected panel settle before revealing.
    await new Promise((resolve) => {
      let firstFrame;
      let secondFrame;
      const done = () => {
        clearTimeout(frameFallback);
        cancelAnimationFrame(firstFrame);
        cancelAnimationFrame(secondFrame);
        resolve();
      };
      // Background tabs can suspend rAF; completed content must still be released.
      const frameFallback = setTimeout(done, 120);
      firstFrame = requestAnimationFrame(() => { secondFrame = requestAnimationFrame(done); });
    });
    const firstImage = document.querySelector('#sectionStage img:not([loading="lazy"])');
    let escapeTimer;
    await Promise.race([
      Promise.all([waitForImage(document.querySelector('#productLogo')), waitForImage(firstImage), document.fonts?.ready]),
      new Promise((resolve) => { escapeTimer = setTimeout(resolve, 2500); })
    ]);
    clearTimeout(escapeTimer);
    if (!failed) reveal();
  }

  window.ProductPageLoading = {
    rendered: () => { rendered = true; },
    isRendered: () => rendered,
    ready,
    fail
  };

  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-loading-retry]')) window.location.reload();
  });
  window.addEventListener('error', (event) => {
    const script = event.target;
    if (script instanceof HTMLScriptElement && script.hasAttribute('data-product-critical')) fail();
  }, true);
  window.addEventListener('pagehide', () => {
    clearTimeout(watchdog);
    clearTimeout(slowTimer);
    clearTimeout(removalTimer);
  });
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    if (root.dataset.pageLoadingState === 'ready') finishTransition();
    else if (!failed) {
      if (readyRequested) ready();
      watchdog = setTimeout(fail, 25000);
    }
  });

  slowTimer = setTimeout(() => {
    const note = document.querySelector('[data-loading-slow]');
    if (note && !failed && root.dataset.pageLoadingState !== 'ready') note.hidden = false;
  }, 8000);
  watchdog = setTimeout(fail, 25000);
})();
(async function () {
  'use strict';
  const params = new URLSearchParams(location.search);
  const requestedId = params.get('id');
  const id = window.CLIENT_PRODUCT_ALIASES[requestedId] || requestedId;
  const product = window.CLIENT_PRODUCTS[id];
  const stage = document.getElementById('sectionStage');
  const english = () => window.DataPlatformI18n?.getLanguage() === 'en';
  const backLinks = [...document.querySelectorAll('[data-capability-back],[data-capability-return]')];
  try {
    const saved = JSON.parse(sessionStorage.getItem('client-capability-return') || 'null');
    const url = saved && new URL(saved.url, location.origin);
    if (saved?.id === requestedId && url?.origin === location.origin && url.pathname === new URL('index.html', location.href).pathname) {
      url.searchParams.set('capabilityReturn', requestedId);
      backLinks.forEach(link => { link.href = url.href; });
    }
  } catch { /* Direct entry keeps the default architecture return. */ }
  const localize = () => {
    backLinks.forEach(link => {
      link.textContent = link.closest('.breadcrumb') ? (english() ? 'Back to map' : 'Volver al mapa')
        : (english() ? 'Back to architecture' : 'Volver a la arquitectura');
    });
    document.title = `${english() ? 'Task' : 'Tarea'} — ${product?.name || 'Mapa'}`;
  };
  window.addEventListener('data-platform:language-change', localize);
  localize();
  if (!product) {
    stage.replaceChildren();
    const message = document.createElement('p');
    message.textContent = english() ? 'Unknown task.' : 'Tarea desconocida.';
    stage.append(message);
    stage.setAttribute('aria-busy', 'false');
    window.ProductPageLoading?.rendered();
    await window.ProductPageLoading?.ready();
    return;
  }
  document.body.dataset.productLayout = 'capabilities';
  document.getElementById('sectionTitle').textContent = product.name;
  document.getElementById('productCrumb').textContent = product.name;
  document.getElementById('productCategory').textContent = [product.area, product.category].filter(Boolean).join(' · ');
  document.getElementById('productDescription').textContent = product.description || '';
  try {
    stage.replaceChildren();
    window.renderClientCapabilities(product, requestedId, params, stage);
    window.DataPlatformI18n?.applyLanguage(english() ? 'en' : 'es');
    document.documentElement.dataset.capabilitiesReady = 'true';
    window.ProductPageLoading?.rendered();
    await window.ProductPageLoading?.ready();
  } catch (error) {
    console.error('Unable to load product capabilities', error);
    stage.classList.add('client-capability-error');
    stage.replaceChildren();
    const message = document.createElement('p');
    message.textContent = english() ? 'Capabilities could not be loaded. Please try again.' : 'No se pudieron cargar las capacidades. Volvé a intentar.';
    const retry = document.createElement('a');
    retry.href = location.href;
    retry.textContent = english() ? 'Retry' : 'Reintentar';
    stage.append(message, retry);
    window.ProductPageLoading?.fail();
  } finally { stage.setAttribute('aria-busy', 'false'); }
})();
}
