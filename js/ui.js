import { ICONS, GLYPH_ICONS } from './icons.js?v=12';

export function escapeHTML(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function glyphHTML(emoji, color = 'blue', size = 32) {
  const safeColor = escapeHTML(color || 'gray');
  const style = `--glyph-size:${size}px; background:var(--ios-${safeColor}-tint); color:var(--ios-${safeColor});`;
  const inner = GLYPH_ICONS[emoji] || escapeHTML(emoji || '•');
  return `<span class="glyph" style="${style}" aria-hidden="true">${inner}</span>`;
}

/**
 * Bind iOS large-title scroll collapsing behavior between a scroll container and its fixed nav bar.
 */
export function setupNavScroll(scrollEl, navEl) {
  const update = () => {
    navEl.classList.toggle('is-scrolled', scrollEl.scrollTop > 36);
  };
  scrollEl.addEventListener('scroll', update, { passive: true });
  update();
}

/**
 * Create an Apple-style segmented control with sliding white thumb.
 */
export function createSegmentedControl({ options, value, onChange, ariaLabel = 'Filter' }) {
  const root = document.createElement('div');
  root.className = `segmented${options.length >= 5 ? ' is-compact' : ''}`;
  root.setAttribute('role', 'tablist');
  if (ariaLabel) root.setAttribute('aria-label', ariaLabel);

  const thumb = document.createElement('div');
  thumb.className = 'segmented-thumb';
  thumb.style.width = `calc((100% - 4px) / ${options.length})`;
  root.appendChild(thumb);

  let current = value ?? options[0]?.value;
  const buttons = options.map((opt, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'segmented-btn';
    btn.setAttribute('role', 'tab');
    btn.dataset.value = opt.value;
    btn.textContent = opt.label;
    btn.addEventListener('click', () => {
      if (current === opt.value) return;
      setValue(opt.value);
      if (onChange) onChange(opt.value);
    });
    root.appendChild(btn);
    return { btn, value: opt.value, idx };
  });

  function setValue(val) {
    current = val;
    let activeIdx = 0;
    buttons.forEach(({ btn, value: v, idx }) => {
      const isSelected = v === current;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      if (isSelected) activeIdx = idx;
    });
    thumb.style.transform = `translateX(${activeIdx * 100}%)`;
  }

  setValue(current);
  return {
    el: root,
    setValue,
    getValue: () => current,
  };
}

/**
 * Create an authentic iOS toggle switch (51x31).
 */
export function createSwitch({ checked = false, disabled = false, onChange, ariaLabel = 'Toggle' } = {}) {
  let state = Boolean(checked);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `ios-switch ${state ? 'is-on' : ''}`;
  btn.setAttribute('role', 'switch');
  btn.setAttribute('aria-checked', state ? 'true' : 'false');
  btn.setAttribute('aria-label', ariaLabel);
  btn.disabled = Boolean(disabled);
  btn.innerHTML = '<span class="ios-switch-knob"></span>';

  function setChecked(val) {
    state = Boolean(val);
    btn.classList.toggle('is-on', state);
    btn.setAttribute('aria-checked', state ? 'true' : 'false');
  }

  btn.addEventListener('click', () => {
    if (btn.disabled) return;
    const next = !state;
    setChecked(next);
    if (onChange) onChange(next, { setChecked });
  });

  return {
    el: btn,
    setChecked,
    getChecked: () => state,
    setDisabled(d) {
      btn.disabled = Boolean(d);
    },
  };
}

// --- Toast ---

let toastTimer = null;

export function showToast(message, opts = {}) {
  const { actionLabel, onAction, duration = 4000 } = opts;
  const root = document.getElementById('toast-root');
  if (!root) return;

  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }

  root.innerHTML = '';
  const pill = document.createElement('div');
  pill.className = 'toast';
  pill.setAttribute('role', 'status');
  pill.innerHTML = `<span class="toast-msg">${escapeHTML(message)}</span>`;

  if (actionLabel && onAction) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-action';
    btn.textContent = actionLabel;
    btn.addEventListener('click', () => {
      dismiss();
      onAction();
    });
    pill.appendChild(btn);
  }

  root.appendChild(pill);
  requestAnimationFrame(() => pill.classList.add('is-visible'));

  const dismiss = () => {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    pill.classList.remove('is-visible');
    setTimeout(() => {
      if (pill.parentNode === root) root.removeChild(pill);
    }, 260);
  };

  toastTimer = setTimeout(dismiss, duration);
  return dismiss;
}

// --- Stackable Modal Manager (Sheets, Alerts, Action Sheets) ---

const modalStack = [];

function getModalRoot() {
  return document.getElementById('modal-root');
}

export function openSheet({
  title = '',
  primaryLabel = 'Done',
  primaryDisabled = false,
  onPrimary,
  onRenderBody,
  isDirty,
  onClose,
  hidePrimary = false,
}) {
  const root = getModalRoot();
  const layer = document.createElement('div');
  layer.className = 'modal-layer modal-layer-sheet';
  layer.style.zIndex = String(100 + modalStack.length * 10);

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';

  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');

  const grabberZone = document.createElement('div');
  grabberZone.className = 'sheet-grabber-zone';
  grabberZone.innerHTML = '<div class="sheet-grabber"></div>';

  const header = document.createElement('div');
  header.className = 'sheet-header';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'sheet-nav-btn';
  cancelBtn.textContent = hidePrimary ? 'Close' : 'Cancel';

  const titleEl = document.createElement('h2');
  titleEl.className = 'sheet-title';
  titleEl.textContent = title;

  const primaryBtn = document.createElement('button');
  primaryBtn.type = 'button';
  primaryBtn.className = 'sheet-nav-btn sheet-nav-btn-primary';
  primaryBtn.textContent = primaryLabel;
  primaryBtn.disabled = Boolean(primaryDisabled);
  if (hidePrimary) {
    primaryBtn.style.visibility = 'hidden';
    primaryBtn.setAttribute('aria-hidden', 'true');
  }

  header.append(cancelBtn, titleEl, primaryBtn);

  const bodyEl = document.createElement('div');
  bodyEl.className = 'sheet-body';

  sheet.append(grabberZone, header, bodyEl);
  layer.append(backdrop, sheet);
  root.appendChild(layer);

  let closed = false;
  const entry = { layer, close: null };
  modalStack.push(entry);

  function close(force = false) {
    if (closed) return;
    if (!force && isDirty && isDirty()) {
      openActionSheet({
        actions: [
          {
            label: 'Discard Changes',
            role: 'destructive',
            onClick: () => close(true),
          },
        ],
        cancelLabel: 'Keep Editing',
      });
      return;
    }
    closed = true;
    const idx = modalStack.indexOf(entry);
    if (idx !== -1) modalStack.splice(idx, 1);
    layer.classList.remove('is-open');
    sheet.style.transform = '';
    setTimeout(() => {
      if (layer.parentNode) layer.parentNode.removeChild(layer);
      if (onClose) onClose();
    }, 360);
  }
  entry.close = close;

  cancelBtn.addEventListener('click', () => close(false));
  backdrop.addEventListener('click', () => close(false));
  primaryBtn.addEventListener('click', () => {
    if (primaryBtn.disabled) return;
    if (onPrimary) onPrimary(handle);
  });

  // Drag-to-dismiss on grabber or header
  let dragStartY = 0;
  let dragStartTime = 0;
  let dragDelta = 0;
  let dragging = false;

  const startDrag = (e) => {
    if (e.target.closest('button')) return;
    dragging = true;
    dragStartY = e.clientY;
    dragStartTime = performance.now();
    dragDelta = 0;
    sheet.style.transition = 'none';
    if (e.currentTarget.setPointerCapture) {
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    }
  };
  const moveDrag = (e) => {
    if (!dragging) return;
    dragDelta = Math.max(0, e.clientY - dragStartY);
    sheet.style.transform = `translateY(${dragDelta}px)`;
  };
  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    sheet.style.transition = '';
    const dt = Math.max(1, performance.now() - dragStartTime);
    const velocity = dragDelta / dt;
    if (dragDelta > 120 || velocity > 0.55) {
      sheet.style.transform = '';
      close(false);
    } else {
      sheet.style.transform = '';
    }
  };

  for (const target of [grabberZone, header]) {
    target.addEventListener('pointerdown', startDrag);
    target.addEventListener('pointermove', moveDrag);
    target.addEventListener('pointerup', endDrag);
    target.addEventListener('pointercancel', endDrag);
  }

  const handle = {
    el: sheet,
    bodyEl,
    close,
    setPrimaryEnabled(enabled) {
      primaryBtn.disabled = !enabled;
    },
    setTitle(t) {
      titleEl.textContent = t;
    },
    setPrimaryLabel(l) {
      primaryBtn.textContent = l;
    },
  };

  if (onRenderBody) {
    onRenderBody(bodyEl, handle);
  }

  // Trigger open transition synchronously on next frame so focus() calls inside onRenderBody still work
  requestAnimationFrame(() => layer.classList.add('is-open'));

  return handle;
}

export function openAlert({ title, message = '', buttons = [{ label: 'OK', role: 'cancel' }], topMost = false }) {
  const root = topMost ? document.getElementById('app-shell') : getModalRoot();
  const layer = document.createElement('div');
  layer.className = 'modal-layer modal-layer-alert';
  layer.style.zIndex = String(topMost ? 550 : 100 + modalStack.length * 10);

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';

  const dialog = document.createElement('div');
  dialog.className = 'ios-alert';
  dialog.setAttribute('role', 'alertdialog');
  dialog.setAttribute('aria-modal', 'true');

  const content = document.createElement('div');
  content.className = 'ios-alert-content';
  content.innerHTML = `
    <div class="ios-alert-title">${escapeHTML(title)}</div>
    ${message ? `<div class="ios-alert-message">${escapeHTML(message)}</div>` : ''}
  `;

  const btnBar = document.createElement('div');
  btnBar.className = buttons.length === 2 ? 'ios-alert-actions is-row' : 'ios-alert-actions is-col';

  const entry = { layer, close: null };
  modalStack.push(entry);

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    const idx = modalStack.indexOf(entry);
    if (idx !== -1) modalStack.splice(idx, 1);
    layer.classList.remove('is-open');
    setTimeout(() => {
      if (layer.parentNode) layer.parentNode.removeChild(layer);
    }, 220);
  };
  entry.close = close;

  for (const b of buttons) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `ios-alert-btn ${b.role === 'destructive' ? 'is-destructive' : ''} ${b.role === 'cancel' ? 'is-cancel' : ''}`;
    btn.textContent = b.label;
    btn.addEventListener('click', () => {
      close();
      if (b.onClick) b.onClick();
    });
    btnBar.appendChild(btn);
  }

  dialog.append(content, btnBar);
  layer.append(backdrop, dialog);
  root.appendChild(layer);
  requestAnimationFrame(() => layer.classList.add('is-open'));
  return { close };
}

export function openActionSheet({ title = '', message = '', actions = [], cancelLabel = 'Cancel' }) {
  const root = getModalRoot();
  const layer = document.createElement('div');
  layer.className = 'modal-layer modal-layer-actionsheet';
  layer.style.zIndex = String(100 + modalStack.length * 10);

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';

  const container = document.createElement('div');
  container.className = 'action-sheet';
  container.setAttribute('role', 'dialog');
  container.setAttribute('aria-modal', 'true');

  const group = document.createElement('div');
  group.className = 'action-sheet-group';

  if (title || message) {
    const hdr = document.createElement('div');
    hdr.className = 'action-sheet-header';
    hdr.innerHTML = `
      ${title ? `<div class="action-sheet-title">${escapeHTML(title)}</div>` : ''}
      ${message ? `<div class="action-sheet-message">${escapeHTML(message)}</div>` : ''}
    `;
    group.appendChild(hdr);
  }

  const entry = { layer, close: null };
  modalStack.push(entry);

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    const idx = modalStack.indexOf(entry);
    if (idx !== -1) modalStack.splice(idx, 1);
    layer.classList.remove('is-open');
    setTimeout(() => {
      if (layer.parentNode) layer.parentNode.removeChild(layer);
    }, 280);
  };
  entry.close = close;

  for (const act of actions) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `action-sheet-btn ${act.role === 'destructive' ? 'is-destructive' : ''}`;
    btn.textContent = act.label;
    btn.addEventListener('click', () => {
      close();
      if (act.onClick) act.onClick();
    });
    group.appendChild(btn);
  }

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'action-sheet-cancel';
  cancelBtn.textContent = cancelLabel;
  cancelBtn.addEventListener('click', close);
  backdrop.addEventListener('click', close);

  container.append(group, cancelBtn);
  layer.append(backdrop, container);
  root.appendChild(layer);
  requestAnimationFrame(() => layer.classList.add('is-open'));
  return { close };
}

// --- Push Navigation (for Settings sub-pages) ---

export class PushNavigator {
  constructor(panelEl) {
    this.panelEl = panelEl;
    this.stack = [];
  }

  push({ title, backTitle = 'Settings', rightButton = null, onMount, onUpdate }) {
    const page = document.createElement('div');
    page.className = 'push-page';

    const nav = document.createElement('header');
    nav.className = 'nav-bar is-scrolled push-nav';
    nav.innerHTML = `
      <div class="nav-bar-inner">
        <button type="button" class="nav-back-btn" data-push-back>
          ${ICONS.chevronLeft}<span>${escapeHTML(backTitle)}</span>
        </button>
        <div class="nav-inline-title">${escapeHTML(title)}</div>
        <div class="nav-right"></div>
      </div>
    `;

    const rightSlot = nav.querySelector('.nav-right');
    if (rightButton) {
      rightSlot.appendChild(rightButton);
    }

    const scroll = document.createElement('div');
    scroll.className = 'tab-scroll push-scroll';

    page.append(nav, scroll);
    this.panelEl.appendChild(page);

    const entry = { page, scroll, onUpdate };
    this.stack.push(entry);

    nav.querySelector('[data-push-back]').addEventListener('click', () => this.pop());

    if (onMount) onMount(scroll, this);

    requestAnimationFrame(() => page.classList.add('is-open'));
    return entry;
  }

  pop() {
    const top = this.stack.pop();
    if (!top) return;
    top.page.classList.remove('is-open');
    setTimeout(() => {
      if (top.page.parentNode) top.page.parentNode.removeChild(top.page);
    }, 350);
  }

  popAll() {
    while (this.stack.length > 0) {
      const top = this.stack.pop();
      if (top.page.parentNode) top.page.parentNode.removeChild(top.page);
    }
  }

  updateAll(state) {
    for (const entry of this.stack) {
      if (entry.onUpdate) entry.onUpdate(state);
    }
  }
}

// --- Swipe-to-delete rows (Pointer Events) ---

export function attachSwipeRows(containerEl, { onDelete }) {
  let activeRow = null;
  let openRow = null;
  let startX = 0;
  let startY = 0;
  let baseOffset = 0;
  let currentOffset = 0;
  let lockedAxis = null; // 'x' | 'y' | null
  let moved = false;
  let suppressClickUntil = 0;

  const REVEAL_W = 88;

  const closeOpenRow = (except = null) => {
    if (openRow && openRow !== except) {
      const content = openRow.querySelector('.swipe-content');
      if (content) {
        content.style.transition = 'transform 0.25s cubic-bezier(.32,.72,0,1)';
        content.style.transform = 'translateX(0px)';
      }
      openRow.classList.remove('is-swiped-open');
      openRow = null;
    }
  };

  containerEl.addEventListener('pointerdown', (e) => {
    // Allow clicking the red delete button directly
    if (e.target.closest('.swipe-delete-btn')) return;

    const row = e.target.closest('.swipe-row');
    if (!row) {
      closeOpenRow();
      return;
    }
    closeOpenRow(row);

    activeRow = row;
    startX = e.clientX;
    startY = e.clientY;
    baseOffset = row.classList.contains('is-swiped-open') ? -REVEAL_W : 0;
    currentOffset = baseOffset;
    lockedAxis = null;
    moved = false;
  });

  containerEl.addEventListener('pointermove', (e) => {
    if (!activeRow) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    if (!lockedAxis) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        lockedAxis = 'x';
      } else {
        lockedAxis = 'y';
        activeRow = null;
        return;
      }
    }

    if (lockedAxis === 'x') {
      if (Math.abs(dx) > 8) moved = true;
      const content = activeRow.querySelector('.swipe-content');
      if (!content) return;
      activeRow.classList.add('is-swiping');
      const maxLeft = -activeRow.offsetWidth;
      currentOffset = Math.max(maxLeft, Math.min(0, baseOffset + dx));
      content.style.transition = 'none';
      content.style.transform = `translateX(${currentOffset}px)`;
    }
  });

  const finishSwipe = () => {
    if (!activeRow) return;
    const row = activeRow;
    activeRow = null;
    row.classList.remove('is-swiping');

    if (moved) {
      suppressClickUntil = performance.now() + 300;
    }

    if (lockedAxis !== 'x') return;

    const content = row.querySelector('.swipe-content');
    if (!content) return;
    const width = row.offsetWidth || 320;
    content.style.transition = 'transform 0.25s cubic-bezier(.32,.72,0,1)';

    if (-currentOffset > width * 0.6) {
      content.style.transform = `translateX(${-width}px)`;
      const id = row.dataset.txId;
      openRow = null;
      setTimeout(() => {
        if (onDelete && id) onDelete(id);
      }, 180);
    } else if (-currentOffset > 44) {
      content.style.transform = `translateX(${-REVEAL_W}px)`;
      row.classList.add('is-swiped-open');
      openRow = row;
    } else {
      content.style.transform = 'translateX(0px)';
      row.classList.remove('is-swiped-open');
      if (openRow === row) openRow = null;
    }
  };

  containerEl.addEventListener('pointerup', finishSwipe);
  containerEl.addEventListener('pointercancel', finishSwipe);

  containerEl.addEventListener('click', (e) => {
    const delBtn = e.target.closest('.swipe-delete-btn');
    if (delBtn) {
      e.stopPropagation();
      const row = delBtn.closest('.swipe-row');
      const id = row?.dataset.txId;
      openRow = null;
      if (onDelete && id) onDelete(id);
      return;
    }
    if (performance.now() < suppressClickUntil) {
      e.stopPropagation();
      e.preventDefault();
    }
  }, true);

  document.addEventListener('pointerdown', (e) => {
    if (openRow && !e.target.closest('.swipe-row')) {
      closeOpenRow();
    }
  });
}

/**
 * Share or download a file cleanly (uses Web Share API on iOS when available, else <a download>).
 */
export async function exportFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  try {
    const file = new File([blob], filename, { type: mimeType });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: filename });
      return true;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return false;
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
