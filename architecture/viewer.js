'use strict';
const el = id => document.getElementById(id);
const lang = new URLSearchParams(location.search).get('lang') || navigator.language;
const spanish = lang.toLowerCase().startsWith('es');
const local = value => value.split('|')[spanish ? 0 : 1] || value;
const esc = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const label = text => esc(local(text));
const board = el('architectureBoard');
const boardViewport = board.parentElement;
const macroBands = board.querySelector('.macro-bands');
const pillarGrid = el('pillarGrid');
const crossGrid = el('crossGrid');
const sheet = el('sheet');
const stages = ['areas', 'capabilities', 'products'];
const tabs = [...document.querySelectorAll('.stage-tab')];
const reducedMotionQuery = matchMedia('(prefers-reduced-motion: reduce)');
const zoomJourney = '', securityJourneyActive = false;
let boardFitFrame = 0, securityFocusSizeFrame = 0, currentStage = '';
let queued = '', previous = null, restorePillar = '';
const pillars = catalog.slice(0, 6).map(([key, color, name, entries], index) => ({
  index, key, color, label: label(name),
  capabilities: [{items: entries.map(([feature], i) => [i, label(feature)])}]
}));

// Supply the local catalog and rendering hooks consumed by the shared viewer.
function icon(id) {
  const paths = [
    'M4 4h16v6H4zM4 14h16v6H4zM7 7h3M7 17h3',
    'M2 12h5l3-8 4 16 3-8h5',
    'M6 3h8l4 4v14H6zM10 11h5M10 15h5',
    'M3 20h18M6 17v-5M12 17V5M18 17V9'
  ];
  return `<svg aria-hidden="true" class="capability-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="${paths[id % paths.length]}"/></svg>`;
}
function renderClientZeroSuite() { return ''; }
function tile(index, i) {
  const name = catalog[index][3][i][1];
  return `<button type="button" class="product-tile product-tile-link" data-product="${index}-${i}" aria-haspopup="dialog">
    <span class="product-mark" aria-hidden="true">${esc(name.slice(0,2))}</span><span>${esc(name)}</span>
    <span class="arrow" aria-hidden="true">→</span></button>`;
}
function renderProductGroups({index}) {
  return '<div class="product-groups">' + catalog[index][3].map(([feature], i) =>
    `<section class="product-group"><h3>${label(feature)}</h3><div class="product-tiles">${tile(index, i)}</div></section>`
  ).join('') + '</div>';
}
function renderRows(stage) {
  const rows = catalog.slice(6).map(([key, , name, entries], offset) => {
    const area = stage === 'areas';
    const type = area ? 'area-layer area-' + key : 'cross-row ' + key + '-row';
    const items = entries.map(([feature], i) => stage === 'products' ? tile(offset + 6, i) :
      `<span class="item">${icon(i)}${label(feature)}</span>`).join('');
    return `<div class="cross-split"><section class="${type} cross-full-span" data-zoom-node="${key}">
      ${layerMorphFrame(key)}
      <button class="layer-zoom-hitarea" type="button" data-group="${offset + 6}" ${offset ? 'data-enter-security' : 'data-enter-zoom'} aria-haspopup="dialog"></button>
      <h2 class="layer-morph-title" data-morph-key="layer-title-${key}">${label(name)}</h2>
      ${area ? '' : '<div class="sample-row">' + items + '</div>'}
    </section></div>`;
  }).join('');
  crossGrid.innerHTML = rows + `<section class="area-layer foundation">${layerMorphFrame('foundation')}
    <h2 class="layer-morph-title" data-morph-key="layer-title-foundation">${label('Infraestructura híbrida|Hybrid infrastructure')}</h2></section>`;
}
function setStage(stage) {
  if (!stages.includes(stage)) stage = 'products';
  if (board.classList.contains('is-transitioning')) { queued = stage; return; }
  if (stage === currentStage) return;
  if (sheet.open) sheet.close();
  window.PillarFocus.reset();
  const animate = currentStage && !reducedMotionQuery.matches && document.body.animate;
  const reading = stage === 'areas' || currentStage === 'areas';
  function update() {
    currentStage = stage;
    board.dataset.stage = stage;
    renderPillars(stage);
    renderRows(stage);
    assignAmbientTiming();
    tabs.forEach(button => {
      const active = button.dataset.stage === stage;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    el('hint').textContent = local({
      areas: 'Abrí una banda o una fila transversal para ver su arquitectura.|Open a band or a horizontal layer to explore its architecture.',
      capabilities: 'Usá la lupa para ampliar un área. Esc restaura la vista.|Use a magnifier to enlarge an area. Press Esc to reset.',
      products: 'Abrí un producto para ver su función. Esc vuelve al mapa.|Select a product to see what it does. Press Esc to return.'
    }[stage]);
    el('lang').href = '?lang=' + (spanish ? 'en' : 'es') + '#' + stage;
    fitBoardToViewport(true, stage);
    window.PillarFocus.syncControls();
  }
  if (!animate) { update(); return; }
  board.classList.add('is-transitioning', 'is-content-pending');
  board.inert = true;
  const prepare = () => reading ? prepareReadingWords() : prepareCapabilityProductPillarMorph(true);
  prepare();
  runFallbackPillarMorph(() => { update(); prepare(); }, false, true, () => {
    clearReadingWords();
    clearTransientZoomMorphIdentities();
    board.inert = false;
    window.PillarFocus.syncControls();
    if (queued) { const next = queued; queued = ''; setStage(next); }
  });
}
function showGroup(indices, name) {
  el('kind').textContent = local('Arquitectura|Architecture');
  el('heading').textContent = local(name);
  el('info').innerHTML = indices.map(index => {
    const [, color, title, items] = catalog[index];
    return `<section style="--pillar:${color}"><h3>${label(title)}</h3>` +
      items.map(([feature], i) => `<div class="pair"><span>${label(feature)}</span>${tile(index, i)}</div>`).join('') + '</section>';
  }).join('');
  el('return').textContent = local('Volver al mapa|Back to map');
  previous = null;
  sheet.showModal();
  el('close').focus();
}
function showProduct(button) {
  const [index, i] = button.dataset.product.split('-').map(Number);
  const [, color, area, items] = catalog[index];
  const [feature, name, description] = items[i];
  if (sheet.open) {
    const from = sheet.dataset.from;
    previous = () => {
      openGroup(from);
      sheet.querySelector('[data-product="' + index + '-' + i + '"]').focus();
    };
  } else previous = null;
  el('kind').textContent = local(area);
  el('heading').textContent = name;
  el('info').innerHTML = `<section style="--pillar:${color}"><h3>${label(feature)}</h3><p>${label(description)}</p></section>`;
  el('return').textContent = previous ? local('Volver a la arquitectura|Back to architecture') : local('Volver al mapa|Back to map');
  if (!sheet.open) sheet.showModal();
  el('close').focus();
}
function openGroup(id) {
  sheet.dataset.from = id;
  if (Number(id) < 3) {
    const [, name, indices] = domains[Number(id)];
    showGroup(indices, name);
  } else showGroup([Number(id)], catalog[Number(id)][2]);
}
document.documentElement.lang = spanish ? 'es' : 'en';
el('sample').textContent = local('Catálogo ficticio|Fictional catalog');
el('title').textContent = local('Arquitectura de datos e IA|Data and AI architecture');
document.title = 'ISA · ' + el('title').textContent;
el('other').href = 'https://lucasmarino2004.github.io/isa-client-core/?lang=' + (spanish ? 'es' : 'en') + '#order';
el('other').textContent = local('Mapas de procesos ↗|Process maps ↗');
el('lang').textContent = spanish ? 'EN' : 'ES';
el('lang').lang = spanish ? 'en' : 'es';
el('close').setAttribute('aria-label', local('Cerrar|Close'));
el('close').onclick = () => sheet.close();
el('return').onclick = () => previous ? previous() : sheet.close();
sheet.addEventListener('close', () => {
  previous = null;
  if (restorePillar && currentStage === 'products') window.PillarFocus.restore(restorePillar);
  restorePillar = '';
});
document.addEventListener('click', event => {
  const product = event.target.closest('[data-product]');
  const group = event.target.closest('[data-group]');
  if (product) {
    if (!sheet.open) restorePillar = event.productMapPillar || '';
    showProduct(product);
  }
  else if (group) openGroup(group.dataset.group);
});
macroBands.innerHTML = domains.map(([key, name], i) =>
  `<button class="macro-band macro-${key}" type="button" data-group="${i}" aria-haspopup="dialog">
   <span class="macro-band-surface" data-morph-key="band-${key}" aria-hidden="true"></span>
   <span class="macro-band-label">${label(name)} <span aria-hidden="true">→</span></span></button>`).join('');
tabs.forEach((tab, i) => {
  tab.innerHTML = '<span class="stage-tab-num">0' + (i + 1) + '</span>' + label(['Áreas|Areas', 'Capacidades|Capabilities', 'Productos|Products'][i]);
  tab.onclick = () => {
    const stage = tab.dataset.stage;
    if (location.hash !== '#' + stage) history.pushState(null, '', '#' + stage);
    setStage(stage);
  };
});
const jump = el('jump');
jump.setAttribute('aria-label', local('Ir al área|Jump to area'));
jump.add(new Option(local('Ir al área…|Jump to area…'), ''));
pillars.forEach(({index}) => jump.add(new Option(local(catalog[index][2]), String(index))));
jump.onchange = () => {
  if (jump.value === '') return;
  const column = pillarGrid.children[Number(jump.value)];
  const bounds = column.getBoundingClientRect();
  const frame = boardViewport.getBoundingClientRect();
  boardViewport.scrollBy({left: bounds.left - frame.left + (bounds.width - frame.width) / 2,
    behavior: reducedMotionQuery.matches ? 'instant' : 'smooth'});
  jump.value = '';
};
addEventListener('hashchange', () => setStage(location.hash.slice(1)));
addEventListener('resize', () => fitBoardToViewport());
setStage(location.hash.slice(1));
