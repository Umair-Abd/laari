import { ICONS } from './icons.js?v=12';

/**
 * Custom Apple-style 3x4 numeric keypad for fast transaction amount entry.
 * Rules: max 2 decimals, max 11 integer digits, no leading zeros ("0"+"7" -> "7"), "." first -> "0.".
 */
export function createAmountKeypad({ initialValue = '', visible = true, onChange, onCollapse } = {}) {
  let value = initialValue || '';
  let isOpen = Boolean(visible);

  const wrap = document.createElement('div');
  wrap.className = `keypad-wrap ${isOpen ? 'is-open' : ''}`;

  const grid = document.createElement('div');
  grid.className = 'keypad-grid';
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', 'Amount keypad');

  const keys = [
    { key: '1', label: '1' },
    { key: '2', label: '2' },
    { key: '3', label: '3' },
    { key: '4', label: '4' },
    { key: '5', label: '5' },
    { key: '6', label: '6' },
    { key: '7', label: '7' },
    { key: '8', label: '8' },
    { key: '9', label: '9' },
    { key: '.', label: '.' },
    { key: '0', label: '0' },
    { key: 'back', label: ICONS.backspace, isHtml: true, ariaLabel: 'Delete' },
  ];

  grid.innerHTML = keys
    .map((k) => {
      const aria = k.ariaLabel ? `aria-label="${k.ariaLabel}"` : '';
      return `<button type="button" class="keypad-key ${k.key === 'back' ? 'is-aux' : ''}" data-kp="${k.key}" ${aria}>${k.label}</button>`;
    })
    .join('');

  wrap.appendChild(grid);

  function applyInput(key) {
    if (key === 'clear') {
      if (value === '') return;
      value = '';
      if (onChange) onChange(value);
      return;
    }

    if (key === 'back' || key === 'Backspace') {
      if (!value) return;
      value = value.slice(0, -1);
      if (onChange) onChange(value);
      return;
    }

    if (key === '.') {
      if (value.includes('.')) return;
      value = value === '' ? '0.' : `${value}.`;
      if (onChange) onChange(value);
      return;
    }

    if (key >= '0' && key <= '9') {
      if (value.includes('.')) {
        const [, frac] = value.split('.');
        if (frac.length >= 2) return;
        value += key;
      } else {
        if (value === '0') {
          value = key;
        } else {
          if (value.length >= 11) return;
          value += key;
        }
      }
      if (onChange) onChange(value);
    }
  }

  // Long-press backspace (500ms) clears the amount
  let holdTimer = null;
  let heldClear = false;
  const backBtn = grid.querySelector('[data-kp="back"]');

  backBtn.addEventListener('pointerdown', () => {
    heldClear = false;
    holdTimer = setTimeout(() => {
      heldClear = true;
      applyInput('clear');
    }, 500);
  });
  const cancelHold = () => {
    if (holdTimer) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
  };
  backBtn.addEventListener('pointerup', cancelHold);
  backBtn.addEventListener('pointerleave', cancelHold);
  backBtn.addEventListener('pointercancel', cancelHold);

  grid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-kp]');
    if (!btn) return;
    const k = btn.dataset.kp;
    if (k === 'back' && heldClear) {
      heldClear = false;
      return;
    }
    applyInput(k);
  });

  function setVisible(show) {
    isOpen = Boolean(show);
    wrap.classList.toggle('is-open', isOpen);
  }

  return {
    el: wrap,
    getValue: () => value,
    setValue(v) {
      value = v || '';
    },
    isVisible: () => isOpen,
    setVisible,
    handleKey(key) {
      if (!isOpen) return false;
      if (key === 'Enter') {
        setVisible(false);
        if (onCollapse) onCollapse();
        return true;
      }
      if ((key >= '0' && key <= '9') || key === '.' || key === 'Backspace') {
        applyInput(key);
        return true;
      }
      return false;
    },
  };
}
