function renderCapabilityGroups(pillar) {
  return `<div class="capability-groups${pillar.key === 'applications' ? ' applications-capability-groups' : ''}">${pillar.capabilities.map((group) => `
    <section class="capability-group${group.grid ? ' capability-grid' : ''}${group.familyGrid ? ' automation-family-capability-group' : ''}">
      ${group.section ? `<h3>${group.section}</h3>` : ''}
      ${group.tags ? `<div class="capability-tags">${group.tags.map((tag) => `<span>${tag}</span>`).join('')}</div>` : ''}
      ${group.items ? `<div class="capability-items">${group.items.map(([iconName, label]) => `
        <div class="capability-item">${icon(iconName)}<span>${label.replace('\n', '<br>')}</span></div>`).join('')}</div>` : ''}
    </section>`).join('')}${pillar.key === 'applications' ? renderClientZeroSuite() : ''}</div>`;
}

function renderPillars(stage) {
  const zoomMorphKeys = {
    sources: 'sources',
    integration: 'integration',
    storage: 'storage',
    build: 'build',
    automation: 'automation',
    applications: 'applications'
  };
  const grid = document.getElementById('pillarGrid');
  grid.dataset.contentStage = stage;
  const useZoomMorph = stage === 'products' || board?.dataset.stage === 'zoom';

  pillars.forEach((pillar) => {
    const readyDataEntry = ['sources', 'integration', 'storage'].includes(pillar.key);
    let element = grid.querySelector(`[data-pillar-key="${pillar.key}"]`);

    if (!element) {
      grid.insertAdjacentHTML('beforeend', `
        <section class="pillar pillar-${pillar.key}" data-pillar-key="${pillar.key}" data-zoom-node="${pillar.key}" style="--pillar:${pillar.color}">
          <span class="pillar-morph-surface" aria-hidden="true"></span>
          <button class="pillar-zoom-hitarea" type="button" data-enter-zoom ${readyDataEntry ? 'data-zoom-journey="ready"' : ''} data-zoom-target="${pillar.key}" aria-label="Ampliar ${pillar.label} dentro del recorrido de arquitectura"></button>
          <h2 class="pillar-label"><span class="pillar-label-text" data-morph-key="pillar-label-${pillar.key}" style="view-transition-name:pillar-label-${pillar.key}">${pillar.label}</span></h2>
          <div class="pillar-body"></div>
        </section>`);
      element = grid.querySelector(`[data-pillar-key="${pillar.key}"]`);
    }

    const morphSurface = element.querySelector('.pillar-morph-surface');
    const body = element.querySelector('.pillar-body');
    const zoomMorphKey = useZoomMorph ? zoomMorphKeys[pillar.key] : '';
    if (zoomMorphKey) {
      morphSurface.dataset.morphKey = `zoom-${zoomMorphKey}`;
      morphSurface.style.setProperty('view-transition-name', `zoom-${zoomMorphKey}`);
      body.dataset.morphKey = `zoom-${zoomMorphKey}-content`;
      body.style.setProperty('view-transition-name', `zoom-${zoomMorphKey}-content`);
    } else {
      [morphSurface, body].forEach((morphElement) => {
        if (morphElement.dataset.transientZoomMorph) return;
        delete morphElement.dataset.morphKey;
        morphElement.style.removeProperty('view-transition-name');
      });
    }

    if (body.dataset.renderedStage === stage) return;
    body.innerHTML = stage === 'capabilities'
      ? renderCapabilityGroups(pillar)
      : stage === 'products'
        ? renderProductGroups(pillar)
        : '';
    body.dataset.renderedStage = stage;
  });
}

function layerMorphFrame(key, morphKey = `layer-frame-${key}`) {
  return `<span class="layer-morph-frame" aria-hidden="true" data-morph-key="${morphKey}" style="view-transition-name:${morphKey}"></span>`;
}

function syncSecurityFocusCardSizes(immediate = false) {
  cancelAnimationFrame(securityFocusSizeFrame);
  const sync = () => {
    securityFocusSizeFrame = 0;
    const source = board.querySelector('.security-product-core .product-tile');
    if (!source || board.dataset.stage !== 'products') return;

    const width = source.offsetWidth;
    const height = source.offsetHeight;
    // Detail views hide the general board. A resize in that state must not
    // persist its zero measurements as the dimensions of the return cards.
    if (width <= 0 || height <= 0) return;
    board.querySelectorAll(
      '.security-product-cryptography-core .product-tile, .security-ai-group .security-product-list-single .product-tile'
    ).forEach((tile) => {
      tile.style.width = `${width}px`;
      tile.style.height = `${height}px`;
      tile.style.marginInline = 'auto';
    });
  };
  if (immediate) sync();
  else securityFocusSizeFrame = requestAnimationFrame(sync);
}

function applyBoardFit(stage = currentStage) {
  if (!boardViewport.clientWidth || !boardViewport.clientHeight) return;
  const shouldFit = ['areas', 'capabilities', 'products', 'zoom'].includes(stage);
  const isMobile = window.innerWidth <= 900;
  const previousPan = shouldFit && isMobile ? boardViewport.scrollLeft : null;
  board.classList.toggle('is-height-fitted', shouldFit);
  board.classList.toggle('is-mobile-height-fitted', shouldFit && isMobile);
  boardViewport.classList.toggle('is-horizontal-pan-enabled', shouldFit && isMobile);
  const hooks = window.architectureFitHooks;
  if (hooks?.lockViewport) hooks.lockViewport();
  else if (!isMobile) boardViewport.scrollLeft = 0;
  board.style.removeProperty('--board-scale');
  board.style.removeProperty('--board-scale-inverse');
  if (!shouldFit) return;

  const referenceWidth = 1180;
  const compactDesktopProducts = stage === 'products' && !isMobile && window.innerHeight <= 840;
  const referenceHeights = {
    areas: isMobile ? 620 : 690,
    capabilities: isMobile ? 700 : 740,
    products: isMobile ? 758 : compactDesktopProducts ? 782 : 864,
    zoom: zoomJourney === 'ready' && !securityJourneyActive ? (isMobile ? 810 : 790) : (isMobile ? 732 : 742)
  };
  const referenceHeight = referenceHeights[stage] || 710;
  const scale = Math.min(
    1,
    isMobile ? 1 : boardViewport.clientWidth / referenceWidth,
    boardViewport.clientHeight / referenceHeight
  );
  const minimumScale = stage === 'capabilities' && isMobile ? 0.8 : 0.55;
  const fittedScale = Math.max(minimumScale, scale);
  board.style.setProperty('--board-scale', fittedScale.toFixed(4));
  board.style.setProperty('--board-scale-inverse', (1 / fittedScale).toFixed(4));

  // The scale also determines the board's CSS width and height. Settle the
  // real card sizes now, before capturing a shared-element return, and repair
  // any stale size left by an earlier hidden view.
  syncSecurityFocusCardSizes(true);

  if (stage === 'zoom') hooks?.fitOverview?.(fittedScale);
  // Measuring the board at another scale can temporarily clamp mobile scroll.
  if (previousPan !== null && boardViewport.scrollLeft !== previousPan) {
    boardViewport.scrollLeft = previousPan;
  }
}

function fitBoardToViewport(immediate = false, stage = currentStage) {
  cancelAnimationFrame(boardFitFrame);
  if (immediate) {
    boardFitFrame = 0;
    applyBoardFit(stage);
    return;
  }
  boardFitFrame = requestAnimationFrame(() => {
    boardFitFrame = 0;
    applyBoardFit(stage);
  });
}

function assignAmbientTiming() {
  [...macroBands.children].forEach((band, index) => band.style.setProperty('--ambient-delay', `${index * 2.4}s`));
  [...pillarGrid.children].forEach((pillar, index) => {
    pillar.style.setProperty('--ambient-delay', `${.3 + index * 1.25}s`);
  });
}

function revealStageContent(preserveExisting = false) {
  const products = !preserveExisting && currentStage === 'products';
  const targets = preserveExisting
    ? [...board.querySelectorAll('.zoom-connectors')]
    : [
        ...board.querySelectorAll('.pillar-body > :not(.area-name)'),
        ...board.querySelectorAll('.cross-row > :not(.layer-morph-frame):not(.layer-morph-title):not(.layer-zoom-hitarea):not(.presentation-focus-hitarea)'),
        ...board.querySelectorAll('.zoom-connectors')
      ];

  targets.forEach((target, index) => {
    // Intrinsic content can extend past a flex wrapper's border box. A clip
    // here would cut the last row until the reveal animation releases it.
    const pillar = target.closest('.pillar');
    const order = products && pillar ? [...pillarGrid.children].indexOf(pillar) : 6;
    const delay = products ? order * 48 : Math.min(index, 6) * 22;
    target.animate([
      { opacity: 0, transform: products ? 'translateY(12px)' : 'translateY(8px)' },
      { opacity: 1, transform: 'translateY(0)' }
    ], {
      duration: products ? 460 : 340,
      delay,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'backwards'
    });
    if (products) {
      target.querySelectorAll('.product-tile > :is(img, .product-mark, .ready-data-overview__warehouse-mark)').forEach((logo, rank) => {
        logo.animate([
          { opacity: 0, transform: 'scale(.65) rotate(-8deg)' },
          { opacity: 1, transform: 'none' }
        ], {
          duration: 340,
          delay: delay + 90 + Math.min(rank, 4) * 22,
          easing: 'cubic-bezier(.2, .8, .2, 1)',
          fill: 'backwards'
        });
      });
    }
  });
  board.classList.remove('is-content-pending');
}

function prepareReadingWords() {
  board.classList.add('is-reading-morph');
  for (const key of ['intelligence', 'security']) {
    const label = crossGrid.querySelector(`[data-zoom-node="${key}"] > .layer-morph-title`);
    if (!label || label.dataset.readingText) continue;
    const text = window.DataPlatformI18n?.translate(label.textContent) || label.textContent;
    label.dataset.readingText = text;
    label.dataset.i18nIgnore = '';
    label.setAttribute('aria-label', text);
    label.style.viewTransitionName = 'none';
    delete label.dataset.morphKey;
    let index = 0;
    label.replaceChildren(...text.split(/(\s+)/).filter(Boolean).map(part => {
      if (/^\s+$/.test(part)) return document.createTextNode(part);
      const word = document.createElement('span');
      word.className = 'reading-morph-word';
      word.dataset.morphKey = `reading-word-${key}-${index++}`;
      word.style.viewTransitionName = word.dataset.morphKey;
      word.textContent = part;
      return word;
    }));
  }
}

function clearReadingWords() {
  board.classList.remove('is-reading-morph');
  crossGrid.querySelectorAll('[data-reading-text]').forEach(label => {
    const key = label.closest('[data-zoom-node]').dataset.zoomNode;
    label.textContent = label.dataset.readingText;
    delete label.dataset.readingText;
    delete label.dataset.i18nIgnore;
    label.removeAttribute('aria-label');
    label.dataset.morphKey = `layer-title-${key}`;
    label.style.viewTransitionName = label.dataset.morphKey;
  });
  document.getElementById('readingMorphSurfaces')?.remove();
}

function readingSurfaceStyle(element) {
  const style = getComputedStyle(element);
  const scale = element.getBoundingClientRect().width / element.offsetWidth || 1;
  const title = element.matches('.layer-zoom-hitarea');
  const borderWidth = title
    ? parseFloat(getComputedStyle(element, '::before').height) || 0
    : parseFloat(style.borderTopWidth);
  return {
    backgroundColor: style.backgroundColor,
    borderColor: title ? style.color : style.borderTopColor,
    borderWidth: `${borderWidth * scale}px`,
    title
  };
}

function captureMorphElements() {
  return new Map(Array.from(board.querySelectorAll('[data-morph-key]')).map((element) => {
    const styles = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    if (styles.display === 'none' || styles.visibility === 'hidden' || rect.width <= 0 || rect.height <= 0) return null;
    return [element.dataset.morphKey, {
      element,
      text: element.textContent,
      rect,
      opacity: styles.opacity,
      readingSurface: element.matches('#crossGrid [data-zoom-node] > .layer-morph-frame, #crossGrid [data-zoom-node] > .layer-zoom-hitarea') ? readingSurfaceStyle(element) : null,
      styles: {
        color: styles.color,
        backgroundColor: styles.backgroundColor,
        border: styles.border,
        borderTop: styles.borderTop,
        borderRight: styles.borderRight,
        borderBottom: styles.borderBottom,
        borderLeft: styles.borderLeft,
        boxSizing: styles.boxSizing,
        fontFamily: styles.fontFamily,
        fontSize: styles.fontSize,
        fontWeight: styles.fontWeight,
        lineHeight: styles.lineHeight,
        padding: styles.padding,
        textAlign: styles.textAlign,
        display: styles.display,
        flexDirection: styles.flexDirection,
        gridTemplateColumns: styles.gridTemplateColumns,
        gap: styles.gap,
        alignItems: styles.alignItems,
        justifyContent: styles.justifyContent,
        overflow: styles.overflow
      }
    }];
  }).filter(Boolean));
}

function createMorphClone(snapshot, suppressStageContent = false) {
  const clone = snapshot.element.cloneNode(true);
  clone.classList.add('pillar-morph-clone');
  // The destination may be the same persistent shell hidden for the fallback
  // morph, so the detached visual copy must explicitly remain visible.
  clone.style.visibility = 'visible';
  clone.removeAttribute('id');
  clone.querySelectorAll('[data-morph-key]').forEach((element) => element.remove());
  clone.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
  clone.querySelectorAll('button, a').forEach((element) => {
    element.removeAttribute('href');
    element.setAttribute('tabindex', '-1');
  });
  if (suppressStageContent) {
    if (clone.matches('.pillar-body')) clone.style.visibility = 'hidden';
    clone.querySelectorAll('.pillar-body > :not(.area-name), .cross-row > :not(.layer-morph-frame):not(.layer-morph-title):not(.layer-zoom-hitarea):not(.presentation-focus-hitarea)').forEach((element) => {
      element.style.visibility = 'hidden';
    });
  }
  Object.assign(clone.style, {
    left: `${snapshot.rect.left}px`,
    top: `${snapshot.rect.top}px`,
    width: `${snapshot.rect.width}px`,
    height: `${snapshot.rect.height}px`,
    color: snapshot.styles.color,
    backgroundColor: snapshot.styles.backgroundColor,
    border: snapshot.styles.border,
    borderTop: snapshot.styles.borderTop,
    borderRight: snapshot.styles.borderRight,
    borderBottom: snapshot.styles.borderBottom,
    borderLeft: snapshot.styles.borderLeft,
    boxSizing: snapshot.styles.boxSizing,
    fontFamily: snapshot.styles.fontFamily,
    fontSize: snapshot.styles.fontSize,
    fontWeight: snapshot.styles.fontWeight,
    lineHeight: snapshot.styles.lineHeight,
    padding: snapshot.styles.padding,
    textAlign: snapshot.styles.textAlign,
    display: snapshot.styles.display,
    flexDirection: snapshot.styles.flexDirection,
    gridTemplateColumns: snapshot.styles.gridTemplateColumns,
    gap: snapshot.styles.gap,
    alignItems: snapshot.styles.alignItems,
    justifyContent: snapshot.styles.justifyContent,
    overflow: snapshot.styles.overflow
  });
  document.body.appendChild(clone);
  return clone;
}

function runFallbackPillarMorph(update, preserveExisting = false, suppressStageContent = false, onComplete = () => {}) {
  const before = captureMorphElements();
  update();
  const after = captureMorphElements();
  const animations = [];
  const clones = [];

  before.forEach((oldSnapshot, key) => {
    const newSnapshot = after.get(key);
    if (!newSnapshot) {
      if (key === 'zoom-consumers') {
        const oldClone = createMorphClone(oldSnapshot, suppressStageContent);
        clones.push(oldClone);
        animations.push(oldClone.animate([
          { opacity: 1, transform: 'translateX(0)' },
          { opacity: 0, transform: 'translateX(8px)' }
        ], {
          duration: 140,
          easing: 'ease-in',
          fill: 'both'
        }));
      }
      return;
    }
    newSnapshot.element.style.visibility = 'hidden';

    const deltaX = newSnapshot.rect.left - oldSnapshot.rect.left;
    const deltaY = newSnapshot.rect.top - oldSnapshot.rect.top;
    const scaleX = newSnapshot.rect.width / oldSnapshot.rect.width;
    const scaleY = newSnapshot.rect.height / oldSnapshot.rect.height;
    const inverseScaleX = oldSnapshot.rect.width / newSnapshot.rect.width;
    const inverseScaleY = oldSnapshot.rect.height / newSnapshot.rect.height;
    const oldClone = createMorphClone(oldSnapshot, suppressStageContent);
    if (oldSnapshot.readingSurface && newSnapshot.readingSurface) {
      const keyframe = snapshot => ({
        left: `${snapshot.rect.left}px`, top: `${snapshot.rect.top}px`,
        width: `${snapshot.rect.width}px`, height: `${snapshot.rect.height}px`,
        backgroundColor: snapshot.readingSurface.backgroundColor,
        borderColor: snapshot.readingSurface.borderColor,
        borderWidth: snapshot.readingSurface.title
          ? '0px'
          : snapshot.readingSurface.borderWidth,
        // Shadows preserve fractional fitted strokes; CSS borders round them
        // to device pixels when the moving copy is outside the scaled board.
        boxShadow: snapshot.readingSurface.title
          ? `inset 0 ${snapshot.readingSurface.borderWidth} 0 0 ${snapshot.readingSurface.borderColor}`
          : 'none'
      });
      oldClone.style.borderStyle = 'solid';
      oldClone.style.zIndex = oldSnapshot.readingSurface.title ? '12' : '10';
      clones.push(oldClone);
      animations.push(oldClone.animate([keyframe(oldSnapshot), keyframe(newSnapshot)], {
        duration: 900, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both'
      }));
      return;
    }
    if (key.startsWith('presentation-rail-') || key.startsWith('presentation-footer-')) {
      // Keep zoom controls attached to their moving frame, above the opaque
      // pillar snapshots, for the entire capabilities/products transition.
      const keyframe = snapshot => ({
        left: `${snapshot.rect.left}px`, top: `${snapshot.rect.top}px`,
        width: `${snapshot.rect.width}px`, height: `${snapshot.rect.height}px`,
        opacity: snapshot.opacity
      });
      oldClone.remove();
      const rail = createMorphClone(newSnapshot);
      Object.assign(rail.style, { zIndex: '13', overflow: 'hidden' });
      clones.push(rail);
      animations.push(rail.animate([keyframe(oldSnapshot), keyframe(newSnapshot)], {
        duration: 900, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both'
      }));
      return;
    }
    if (key.startsWith('reading-word-')) {
      // Fixed-position copies are outside the fitted board. Apply its rendered
      // type size, then interpolate type and position without scaling glyphs.
      const keyframe = snapshot => {
        const scale = snapshot.rect.height / parseFloat(snapshot.styles.lineHeight);
        return {
          left: `${snapshot.rect.left}px`, top: `${snapshot.rect.top}px`,
          fontSize: `${parseFloat(snapshot.styles.fontSize) * scale}px`,
          lineHeight: `${snapshot.rect.height}px`, fontWeight: snapshot.styles.fontWeight,
          color: snapshot.styles.color
        };
      };
      Object.assign(oldClone.style, { width: 'max-content', height: 'auto', overflow: 'visible', zIndex: '14' });
      clones.push(oldClone);
      animations.push(oldClone.animate([keyframe(oldSnapshot), keyframe(newSnapshot)], {
        duration: 900, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both'
      }));
      return;
    }
    const isContinuousLabel = key.startsWith('pillar-label-')
      || key.endsWith('-band-label')
      || key.startsWith('layer-title-');

    if (isContinuousLabel) {
      clones.push(oldClone);
      animations.push(oldClone.animate([
        { opacity: 1, color: oldSnapshot.styles.color, transform: 'translate(0, 0)' },
        { opacity: 1, color: newSnapshot.styles.color, transform: `translate(${deltaX}px, ${deltaY}px) scale(${scaleX}, ${scaleY})` }
      ], {
        duration: 900,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'both'
      }));
      return;
    }

    const newClone = createMorphClone(newSnapshot, suppressStageContent);
    clones.push(oldClone, newClone);

    animations.push(oldClone.animate([
      { opacity: 1, transform: 'translate(0, 0)' },
      { opacity: 0, transform: `translate(${deltaX}px, ${deltaY}px) scale(${scaleX}, ${scaleY})` }
    ], {
      duration: 900,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'both'
    }));

    animations.push(newClone.animate([
      { opacity: 0, transform: `translate(${-deltaX}px, ${-deltaY}px) scale(${inverseScaleX}, ${inverseScaleY})` },
      { opacity: 1, transform: 'translate(0, 0)' }
    ], {
      duration: 900,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'both'
    }));
  });

  ['zoom-consumers'].forEach((key) => {
    const enteringNode = after.get(key);
    if (!enteringNode || before.has(key)) return;
    enteringNode.element.style.visibility = 'hidden';
    const enteringClone = createMorphClone(enteringNode, suppressStageContent);
    clones.push(enteringClone);
    animations.push(enteringClone.animate([
      { opacity: 0, transform: 'translateX(12px)' },
      { opacity: 1, transform: 'translateX(0)' }
    ], {
      duration: 220,
      delay: 360,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'both'
    }));
  });

  Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
    clones.forEach((clone) => clone.remove());
    after.forEach((snapshot) => {
      snapshot.element.style.visibility = '';
    });
    revealStageContent(preserveExisting);
    board.classList.remove('is-transitioning');
    onComplete();
  });
}

function assignZoomMorphIdentity(element, key, transient = false) {
  if (!element) return;
  if (transient && !element.dataset.transientZoomMorph) {
    element.dataset.transientHadMorphKey = String(element.hasAttribute('data-morph-key'));
    element.dataset.transientPreviousMorphKey = element.dataset.morphKey || '';
    element.dataset.transientPreviousViewTransitionName = element.style.getPropertyValue('view-transition-name');
  }
  element.dataset.morphKey = key;
  element.style.setProperty('view-transition-name', key);
  if (transient) element.dataset.transientZoomMorph = 'true';
}

function assignPillarZoomMorphIdentity(key, transient = false) {
  const pillar = board.querySelector(`[data-pillar-key="${key}"]`);
  if (!pillar) return;
  assignZoomMorphIdentity(pillar.querySelector('.pillar-morph-surface'), `zoom-${key}`, transient);
  const body = pillar.querySelector('.pillar-body');
  if (body && getComputedStyle(body).display !== 'none' && body.getBoundingClientRect().height > 0) {
    assignZoomMorphIdentity(body, `zoom-${key}-content`, transient);
  }
}

function prepareCapabilityProductPillarMorph(transient = false) {
  ['sources', 'integration', 'storage', 'build', 'automation', 'applications'].forEach((key) => {
    assignPillarZoomMorphIdentity(key, transient);
  });
}

function clearTransientZoomMorphIdentities() {
  board.querySelectorAll('[data-transient-zoom-morph]').forEach((element) => {
    if (element.dataset.transientHadMorphKey === 'true') {
      element.dataset.morphKey = element.dataset.transientPreviousMorphKey;
    } else {
      delete element.dataset.morphKey;
    }
    const previousName = element.dataset.transientPreviousViewTransitionName;
    if (previousName) element.style.setProperty('view-transition-name', previousName);
    else element.style.removeProperty('view-transition-name');
    delete element.dataset.transientZoomMorph;
    delete element.dataset.transientHadMorphKey;
    delete element.dataset.transientPreviousMorphKey;
    delete element.dataset.transientPreviousViewTransitionName;
  });
}
