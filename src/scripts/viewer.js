import {
  createConcertCrowd,
  createScene,
  fitCameraPosition,
  getSeatSurroundingsView,
  getSeatView,
  HOVER,
  PIN,
  setLightstickTheme,
} from '../scene.js';
import {
  describeSeat,
  describeSightline,
  describeStage,
  describeWheelchair,
  translate,
} from '../lib/i18n.js';
import {
  findLinkedSeat,
  parseSeatParams,
  seatFromPlacement,
  seatLinkPath,
  serializeSeatParams,
} from '../lib/seat-link.js';
import { getSeatPlan, getSeatStatus, seatStatusKey } from '../lib/seat-plan.js';
import { createSightlineCache } from '../lib/sightlines.js';
import { getVenue, resolveLayout, venues } from '../venues/index.js';
import { getActiveLocale, initializeLocale } from './locale.js';

function disposeGroup(group) {
  group.traverse((object) => {
    if (object.isInstancedMesh) object.dispose();
    object.geometry?.dispose();
    if (object.material) {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        material.map?.dispose();
        material.dispose();
      }
    }
  });
  group.clear();
}

function goToViewer(venueId, layoutId) {
  location.assign(`/viewer/${venueId}/${layoutId}/`);
}

const LIGHTSTICK_STORAGE_KEY = 'concert-lightsticks';

function storage() {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

function savedLightstickTheme() {
  try {
    return storage()?.getItem(LIGHTSTICK_STORAGE_KEY);
  } catch {
    return undefined;
  }
}

function saveLightstickTheme(theme) {
  try {
    storage()?.setItem(LIGHTSTICK_STORAGE_KEY, theme);
  } catch {
    // Keep the active theme even when persistence is unavailable.
  }
}

export function shouldDestroyViewer(event) {
  return !event?.persisted;
}

const TAP_TOLERANCE = 6;

export function isTap(start, end, tolerance = TAP_TOLERANCE) {
  if (!start) return true;
  return Math.hypot(end.clientX - start.clientX, end.clientY - start.clientY) <= tolerance;
}

export const BOTTOM_SHEET_QUERY = '(max-width: 560px)';
export const COMPACT_LAYOUT_QUERY = '(max-width: 560px), (max-height: 500px) and (pointer: coarse)';

// The collapsed toggle already pads itself above the home indicator, so only
// the taller seat-card peek needs the safe-area inset added.
export function sheetPeekHeight({ toggleHeight, seatCardBottom = 0, hasSeat = false, gap = 12, safeBottom = 0 }) {
  return hasSeat ? Math.max(toggleHeight, seatCardBottom + gap + safeBottom) : toggleHeight;
}

export function initializeViewer() {
  initializeLocale();
  const root = document.querySelector('[data-viewer]');
  if (!root || root.dataset.initialized) return;
  root.dataset.initialized = 'true';

  const venue = getVenue(root.dataset.venueId);
  const layout = resolveLayout(venue, root.dataset.layoutId);
  const canvas = root.querySelector('#scene');
  const tooltip = document.querySelector('#tooltip');
  const tooltipMain = tooltip.querySelector('b');
  const tooltipSub = tooltip.querySelector('.dim');
  const seatCard = root.querySelector('[data-seat-card]');
  const seatActions = root.querySelector('[data-seat-actions]');
  const seatMain = root.querySelector('[data-seat-main]');
  const seatSub = root.querySelector('[data-seat-sub]');
  const viewBadge = root.querySelector('[data-view-badge]');
  const viewLabel = root.querySelector('[data-view-label]');
  const viewDetail = root.querySelector('[data-view-detail]');
  const seatPlanNote = root.querySelector('[data-seat-plan-note]');
  const searchMessage = root.querySelector('[data-search-message]');
  const searchInputs = [...root.querySelectorAll('[data-search]')];
  const stageButton = root.querySelector('[data-action="stage-view"]');
  const surroundingsButton = root.querySelector('[data-action="surroundings-view"]');
  const shareButton = root.querySelector('[data-action="share"]');
  const toast = root.querySelector('[data-toast]');
  const roofInput = root.querySelector('[data-setting="roof"]');
  const labelsInput = root.querySelector('[data-setting="labels"]');
  const autoRotateInput = root.querySelector('[data-setting="auto-rotate"]');
  const showInput = root.querySelector('[data-setting="show-effects"]');
  const crowdInput = root.querySelector('[data-setting="crowd"]');
  const roofOpenInput = root.querySelector('[data-setting="roof-open"]');
  const obstructedInput = root.querySelector('[data-setting="obstructed"]');
  const lightstickRow = root.querySelector('[data-lightsticks]');
  const lightstickCustom = root.querySelector('[data-lightstick-custom]');
  const nightInput = root.querySelector('[data-setting="night"]');
  const viewerPanel = root.querySelector('#viewer-controls');
  const panelButton = root.querySelector('[data-action="panel"]');
  const panelSymbol = root.querySelector('[data-panel-symbol]');

  const seatPlan = getSeatPlan(venue, layout);

  const engine = createScene(canvas);
  const { camera, controls, flyTo, scene, THREE } = engine;
  const overviewMaxPolarAngle = controls.maxPolarAngle;
  const modelGroup = new THREE.Group();
  scene.add(modelGroup);

  let placements;
  let seats;
  let baseColors;
  let seatIndex;
  let wheelchairMeshes;
  let stage;
  let roofGroup;
  let labelGroup;
  let showGroup;
  let setRoofOpen;
  let setTimeOfDay;
  let describe;
  let model;
  let crowd = null;
  let sightlines;
  let tintFrame = 0;
  let hoveredId = -1;
  let pinnedId = -1;
  let seatViewMode = null;
  let pointerX = 0;
  let pointerY = 0;
  let pointerType = 'mouse';
  let pointerInside = false;
  let pointerStart = null;
  let mouseDirty = false;
  let picking = true;
  let pickingFrame = 0;

  function t(key) {
    return translate(getActiveLocale(), key);
  }

  function isBottomSheet() {
    return matchMedia(BOTTOM_SHEET_QUERY).matches;
  }

  function isCompactLayout() {
    return matchMedia(COMPACT_LAYOUT_QUERY).matches;
  }

  function setSeatColor(index, color) {
    if (index < 0) return;
    seats.setColorAt(index, color);
    seats.instanceColor.needsUpdate = true;
    crowd?.highlight(index, color === HOVER || color === PIN ? color : null);
  }

  // The crowd is built on first use; the chosen seat stays clear of figures,
  // as does its sight line to the stage in stage view.
  function syncCrowd() {
    if (crowdInput?.checked && !crowd) {
      crowd = createConcertCrowd(model);
      modelGroup.add(crowd.group);
    }
    if (!crowd) return;
    crowd.group.visible = !!crowdInput?.checked;
    const view = pinnedId >= 0 && seatViewMode === 'stage' ? getSeatView(placements[pinnedId], stage) : null;
    crowd.setFocus(pinnedId, view);
  }

  const TINTS = { partial: new THREE.Color('#ff9418'), restricted: new THREE.Color('#e0262f') };
  const CLEAR_TINT = new THREE.Color('#3b3f47');

  function baseColor(index) {
    const color = new THREE.Color(
      baseColors[index * 3],
      baseColors[index * 3 + 1],
      baseColors[index * 3 + 2],
    );
    if (!obstructedInput?.checked) return color;
    const level = sightlines.get(index)?.level;
    return TINTS[level] ? color.copy(TINTS[level]) : color.lerp(CLEAR_TINT, 0.85);
  }

  // Recolours every seat for the obstructed-view tint in ~12 ms slices,
  // since assessing a large bowl's seats takes up to about a second.
  function refreshSeatTints() {
    cancelAnimationFrame(tintFrame);
    let next = 0;
    const slice = () => {
      const until = performance.now() + 12;
      while (next < placements.length && performance.now() < until) {
        const end = Math.min(placements.length, next + 200);
        for (; next < end; next++) {
          if (next !== pinnedId && next !== hoveredId) seats.setColorAt(next, baseColor(next));
        }
      }
      seats.instanceColor.needsUpdate = true;
      if (next < placements.length) tintFrame = requestAnimationFrame(slice);
    };
    slice();
  }

  function showSightline(index) {
    const view = sightlines.get(index);
    viewBadge.hidden = !view;
    if (!view) return;
    const text = describeSightline(getActiveLocale(), view);
    viewBadge.dataset.level = view.level;
    viewLabel.textContent = text.label;
    viewDetail.textContent = text.detail;
  }

  function showSeatPlanStatus(index) {
    const status = index >= 0 ? getSeatStatus(seatPlan, placements[index]) : 'verified';
    const key = seatStatusKey(status);
    seatPlanNote.hidden = !key;
    seatPlanNote.dataset.status = status;
    seatPlanNote.textContent = key ? t(key) : '';
  }

  function restoreSeat(index) {
    if (index < 0 || index === pinnedId) return;
    setSeatColor(index, baseColor(index));
  }

  function hideTooltip() {
    tooltip.hidden = true;
    canvas.classList.remove('hovering');
  }

  function showTooltip(main, sub = '') {
    tooltipMain.textContent = main;
    tooltipSub.textContent = sub;
    tooltip.hidden = false;
    tooltip.style.left = `${pointerX}px`;
    tooltip.style.top = `${pointerY}px`;
    const rect = tooltip.getBoundingClientRect();
    tooltip.classList.toggle('flip-x', pointerX + rect.width + 28 > innerWidth);
    tooltip.classList.toggle('flip-y', pointerY + rect.height + 28 > innerHeight);
    canvas.classList.add('hovering');
  }

  function describePlacement(placement) {
    return describeSeat(getActiveLocale(), venue, placement, describe(placement));
  }

  function showSeatInfo(index) {
    const info = describePlacement(placements[index]);
    seatMain.textContent = info.main;
    seatSub.textContent = info.sub;
    showSightline(index);
    showSeatPlanStatus(index);
    updateSheetPeek();
  }

  function clearSeatInfo() {
    seatMain.textContent = t('noSeatSelected');
    seatSub.textContent = t('selectSeatHint');
    viewBadge.hidden = true;
    showSeatPlanStatus(-1);
    updateSheetPeek();
  }

  function applyLightstickTheme(value) {
    const theme = setLightstickTheme(value);
    if (!lightstickRow) return theme;
    const custom = theme.startsWith('#');
    for (const radio of lightstickRow.querySelectorAll('input[type="radio"]')) radio.checked = radio.value === theme;
    const customSwatch = lightstickCustom.parentElement;
    customSwatch.classList.toggle('active', custom);
    if (custom) {
      lightstickCustom.value = theme;
      customSwatch.style.setProperty('--swatch', theme);
    }
    return theme;
  }

  function syncLightstickRow() {
    if (lightstickRow) lightstickRow.hidden = !showInput?.checked;
  }

  function setViewMode(mode) {
    seatViewMode = mode;
    // The overview's above-horizon limit otherwise lifts distant floor-seat
    // views away from their requested eye position on every controls update.
    controls.maxPolarAngle = mode === 'stage' ? Math.PI / 2 : overviewMaxPolarAngle;
    stageButton.classList.toggle('active', mode === 'stage');
    surroundingsButton.classList.toggle('active', mode === 'surroundings');
    controls.autoRotate = autoRotateInput.checked && !mode;
    labelGroup.visible = labelsInput.checked && !mode;
    syncCrowd();
  }

  function clearPin({ reset = false } = {}) {
    const hover = hoveredId;
    hoveredId = -1;
    if (hover >= 0) setSeatColor(hover, baseColor(hover));
    if (pinnedId >= 0) setSeatColor(pinnedId, baseColor(pinnedId));
    pinnedId = -1;
    hideTooltip();
    seatCard.classList.remove('has-seat');
    root.classList.remove('has-seat');
    seatActions.hidden = true;
    setViewMode(null);
    clearSeatInfo();
    updateSeatUrl(-1);
    if (reset) resetCamera();
  }

  function updateSeatUrl(index) {
    const seat = index >= 0 ? seatFromPlacement(placements[index]) : null;
    const search = serializeSeatParams(location.search, seat);
    if (search === location.search) return;
    history.replaceState(history.state, '', `${location.pathname}${search}${location.hash}`);
  }

  let toastTimer = 0;
  function showToast(key, duration = 2400) {
    toast.textContent = t(key);
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, duration);
  }

  const canShare = typeof navigator.share === 'function';
  if (!canShare) {
    shareButton.dataset.i18n = 'copySeatLink';
    shareButton.textContent = t('copySeatLink');
  }

  async function shareSeat() {
    if (pinnedId < 0) return;
    const path = seatLinkPath(venue.id, layout.id, seatFromPlacement(placements[pinnedId]));
    const url = new URL(path, location.href).href;
    if (canShare) {
      try {
        await navigator.share({ title: document.title, text: seatMain.textContent, url });
        showToast('seatLinkShared');
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast('seatLinkCopied');
    } catch {
      showToast('seatLinkCopyFailed');
    }
  }

  function viewFromSeat(index) {
    const view = getSeatView(placements[index], stage);
    setViewMode('stage');
    flyTo(view.target, view.cameraPosition);
  }

  function viewSeatSurroundings(index) {
    const view = getSeatSurroundingsView(placements[index]);
    setViewMode('surroundings');
    flyTo(view.target, view.cameraPosition);
  }

  function selectSeat(index) {
    const previousPinnedId = pinnedId;
    pinnedId = index;
    restoreSeat(previousPinnedId);
    setSeatColor(index, PIN);
    seatCard.classList.add('has-seat');
    root.classList.add('has-seat');
    seatActions.hidden = false;
    showSeatInfo(index);
    updateSeatUrl(index);
    viewFromSeat(index);
    if (pointerType !== 'mouse') hideTooltip();
    if (isCompactLayout()) {
      document.activeElement?.blur?.();
      setPanelOpen(false);
    }
  }

  function defaultFraming() {
    const target = venue.defaultCamera?.target ?? [0, 4, 0];
    const position = venue.defaultCamera?.position ?? [76, 58, 76];
    return {
      target: new THREE.Vector3(...target),
      position: new THREE.Vector3(...fitCameraPosition(target, position, camera.aspect)),
    };
  }

  function resetCamera() {
    setViewMode(null);
    const framing = defaultFraming();
    flyTo(framing.target, framing.position);
  }

  function buildModel() {
    disposeGroup(modelGroup);
    crowd = null;
    model = venue.build({ scene: modelGroup, environment: engine.environment }, { layout: layout.id });
    ({
      placements,
      seats,
      baseColors,
      seatIndex,
      wpMeshes: wheelchairMeshes,
      stage,
      roofGroup,
      labelGroup,
      showGroup,
      setRoofOpen,
      setTimeOfDay,
      describe,
    } = model);
    sightlines = createSightlineCache(placements, venue.sightlines?.(layout.id));
    roofGroup.visible = roofInput.checked;
    if (setRoofOpen && roofOpenInput) setRoofOpen(roofOpenInput.checked, { instant: true });
    labelGroup.visible = labelsInput.checked;
    if (showGroup && showInput) showGroup.visible = showInput.checked;
    syncCrowd();
    syncLightstickRow();
    if (setTimeOfDay && nightInput) setTimeOfDay(nightInput.checked ? 'night' : 'day');

    const framing = defaultFraming();
    camera.position.copy(framing.position);
    controls.target.copy(framing.target);
    controls.update();
  }

  applyLightstickTheme(savedLightstickTheme());
  buildModel();

  const raycaster = new THREE.Raycaster();
  const mouseNDC = new THREE.Vector2();

  function pick() {
    raycaster.setFromCamera(mouseNDC, camera);
    const hit = raycaster.intersectObjects([seats, ...wheelchairMeshes, stage], false)[0];
    if (!hit) {
      restoreSeat(hoveredId);
      hoveredId = -1;
      hideTooltip();
      if (pinnedId >= 0) showSeatInfo(pinnedId);
      return;
    }

    if (hit.object === stage) {
      restoreSeat(hoveredId);
      hoveredId = -1;
      showTooltip(
        describeStage(getActiveLocale(), venue, layout, stage.userData.label),
        t('performanceArea'),
      );
      return;
    }

    if (hit.object.userData.wp) {
      restoreSeat(hoveredId);
      hoveredId = -1;
      const wheelchair = describeWheelchair(getActiveLocale(), {
        id: hit.object.userData.wp,
        main: hit.object.userData.main,
        sub: hit.object.userData.sub,
      });
      showTooltip(
        wheelchair.main || `${t('wheelchairPlatform')} WP${hit.object.userData.wp}`,
        wheelchair.sub || t('wheelchairDetails'),
      );
      return;
    }

    const index = hit.instanceId;
    if (index !== hoveredId) {
      restoreSeat(hoveredId);
      hoveredId = index;
      setSeatColor(index, index === pinnedId ? PIN : HOVER);
    }
    const info = describePlacement(placements[index]);
    showTooltip(info.main, info.sub);
  }

  function searchSeat() {
    const [section, row, seat] = searchInputs.map((input) => input.value.trim().toUpperCase());
    const index = seatIndex.get(`${section}-${row}-${seat}`);
    if (index === undefined) {
      searchMessage.textContent = t('seatNotFound');
      return;
    }
    searchMessage.textContent = '';
    selectSeat(index);
  }

  function updatePointer(event) {
    pointerInside = true;
    const rect = canvas.getBoundingClientRect();
    mouseNDC.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    pointerX = event.clientX;
    pointerY = event.clientY;
  }

  function onPointerMove(event) {
    if (event.pointerType && event.pointerType !== 'mouse') return;
    pointerType = 'mouse';
    updatePointer(event);
    mouseDirty = true;
  }

  function onPointerDown(event) {
    pointerType = event.pointerType || 'mouse';
    pointerStart = { clientX: event.clientX, clientY: event.clientY };
    canvas.classList.add('dragging');
    root.classList.add('hint-dismissed');
    if (pointerType !== 'mouse') hideTooltip();
  }

  function onCanvasClick(event) {
    const tapped = isTap(pointerStart, event);
    pointerStart = null;
    if (!tapped) return;
    updatePointer(event);
    pick();
    mouseDirty = false;
    if (hoveredId >= 0) selectSeat(hoveredId);
    else clearPin();
  }

  function onPointerLeave() {
    pointerInside = false;
    mouseDirty = false;
    hideTooltip();
    restoreSeat(hoveredId);
    hoveredId = -1;
  }

  function refreshLocale() {
    searchMessage.textContent = '';
    hideTooltip();
    if (pinnedId >= 0) showSeatInfo(pinnedId);
    else clearSeatInfo();
    if (hoveredId >= 0) {
      restoreSeat(hoveredId);
      hoveredId = -1;
    }
    mouseDirty = pointerInside && pointerType === 'mouse';
  }

  root.querySelector('[data-picker="venue"]').addEventListener('change', (event) => {
    const nextVenue = venues.find((item) => item.id === event.currentTarget.value);
    if (nextVenue) goToViewer(nextVenue.id, nextVenue.defaultLayout);
  });
  root.querySelector('[data-picker="layout"]').addEventListener('change', (event) => {
    goToViewer(venue.id, event.currentTarget.value);
  });
  root.querySelector('[data-action="reset"]').addEventListener('click', resetCamera);
  root.querySelector('[data-action="search"]').addEventListener('click', searchSeat);
  root.querySelector('[data-action="clear"]').addEventListener('click', () => clearPin({ reset: true }));
  stageButton.addEventListener('click', () => pinnedId >= 0 && viewFromSeat(pinnedId));
  surroundingsButton.addEventListener('click', () => pinnedId >= 0 && viewSeatSurroundings(pinnedId));
  shareButton.addEventListener('click', shareSeat);

  function sheetPeek() {
    return sheetPeekHeight({
      toggleHeight: panelButton.offsetHeight,
      seatCardBottom: seatCard.offsetTop + seatCard.offsetHeight,
      hasSeat: pinnedId >= 0,
      safeBottom: parseFloat(getComputedStyle(viewerPanel).getPropertyValue('--safe-bottom')) || 0,
    });
  }

  function updateSheetPeek() {
    if (!isBottomSheet()) {
      root.style.removeProperty('--sheet-peek');
      return;
    }
    root.style.setProperty('--sheet-peek', `${sheetPeek()}px`);
  }

  function setPanelOpen(open) {
    viewerPanel.classList.toggle('is-open', open);
    panelButton.setAttribute('aria-expanded', String(open));
    panelSymbol.textContent = open ? '↓' : '↑';
    viewerPanel.style.transform = '';
    if (!open) viewerPanel.scrollTop = 0;
    updateSheetPeek();
  }

  let panelDrag;
  let suppressPanelClick = false;
  panelButton.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !isBottomSheet()) return;
    const travel = Math.max(0, viewerPanel.offsetHeight - sheetPeek());
    panelDrag = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startOffset: viewerPanel.classList.contains('is-open') ? 0 : travel,
      travel,
    };
    suppressPanelClick = false;
    viewerPanel.classList.add('is-dragging');
    panelButton.setPointerCapture(event.pointerId);
  });
  panelButton.addEventListener('pointermove', (event) => {
    if (!panelDrag || event.pointerId !== panelDrag.pointerId) return;
    const delta = event.clientY - panelDrag.startY;
    const offset = Math.max(0, Math.min(panelDrag.travel, panelDrag.startOffset + delta));
    suppressPanelClick ||= Math.abs(delta) > 5;
    viewerPanel.style.transform = `translateY(${offset}px)`;
  });
  panelButton.addEventListener('pointerup', (event) => {
    if (!panelDrag || event.pointerId !== panelDrag.pointerId) return;
    const delta = event.clientY - panelDrag.startY;
    const wasOpen = panelDrag.startOffset === 0;
    const open = Math.abs(delta) > 30 ? delta < 0 : wasOpen;
    panelDrag = null;
    viewerPanel.classList.remove('is-dragging');
    setPanelOpen(open);
  });
  panelButton.addEventListener('pointercancel', () => {
    panelDrag = null;
    viewerPanel.classList.remove('is-dragging');
    setPanelOpen(viewerPanel.classList.contains('is-open'));
  });
  panelButton.addEventListener('click', (event) => {
    if (suppressPanelClick) {
      event.preventDefault();
      suppressPanelClick = false;
      return;
    }
    setPanelOpen(!viewerPanel.classList.contains('is-open'));
  });

  const settingsButton = root.querySelector('[data-action="settings"]');
  const settingsPanel = root.querySelector('#viewer-settings');
  settingsButton.addEventListener('click', () => {
    const open = settingsPanel.hidden;
    settingsPanel.hidden = !open;
    settingsButton.classList.toggle('active', open);
    settingsButton.setAttribute('aria-expanded', String(open));
    root.querySelector('[data-settings-symbol]').textContent = open ? '−' : '+';
  });

  autoRotateInput.addEventListener('change', () => {
    controls.autoRotate = autoRotateInput.checked && !seatViewMode;
  });
  roofInput.addEventListener('change', () => {
    roofGroup.visible = roofInput.checked;
  });
  labelsInput.addEventListener('change', () => {
    labelGroup.visible = labelsInput.checked && !seatViewMode;
  });
  showInput?.addEventListener('change', () => {
    if (showGroup) showGroup.visible = showInput.checked;
    syncLightstickRow();
  });
  lightstickRow?.addEventListener('change', (event) => {
    if (event.target.name === 'lightstick-theme') saveLightstickTheme(applyLightstickTheme(event.target.value));
  });
  lightstickRow?.addEventListener('input', (event) => {
    if (event.target === lightstickCustom) saveLightstickTheme(applyLightstickTheme(lightstickCustom.value));
  });
  crowdInput?.addEventListener('change', syncCrowd);
  obstructedInput?.addEventListener('change', refreshSeatTints);
  roofOpenInput?.addEventListener('change', () => {
    setRoofOpen?.(roofOpenInput.checked);
  });
  nightInput?.addEventListener('change', () => {
    setTimeOfDay?.(nightInput.checked ? 'night' : 'day');
  });
  searchInputs.forEach((input) => {
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') searchSeat();
    });
  });

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('click', onCanvasClick);
  addEventListener('pointerup', () => canvas.classList.remove('dragging'));
  addEventListener('keydown', (event) => {
    if (event.key === 'Escape') clearPin({ reset: true });
  });
  addEventListener('concert:locale', refreshLocale);

  function pickingLoop() {
    if (!picking) return;
    pickingFrame = requestAnimationFrame(pickingLoop);
    if (mouseDirty && !engine.isFlying()) {
      pick();
      mouseDirty = false;
    }
  }

  clearSeatInfo();
  const linkedSeat = parseSeatParams(location.search);
  if (linkedSeat) {
    const values = [linkedSeat.section, linkedSeat.row, linkedSeat.seat];
    searchInputs.forEach((input, axis) => { input.value = values[axis]; });
    const index = findLinkedSeat(seatIndex, linkedSeat);
    if (index >= 0) selectSeat(index);
    else {
      searchMessage.textContent = t('linkedSeatNotFound');
      showToast('linkedSeatNotFound', 4000);
      updateSeatUrl(-1);
    }
  }
  pickingLoop();
  engine.animate();

  addEventListener('pageshow', () => {
    engine.resize();
  });
  addEventListener('resize', updateSheetPeek);
  addEventListener('pagehide', (event) => {
    if (!shouldDestroyViewer(event)) return;
    picking = false;
    cancelAnimationFrame(pickingFrame);
    cancelAnimationFrame(tintFrame);
    engine.destroy();
    disposeGroup(modelGroup);
  });
}
