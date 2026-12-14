import {
  parseAmount,
  centsToInput,
  todayISO,
  validateTransaction,
  getCurrencySymbol,
  formatMoney,
  parseTags,
  rateFor,
  formatDatePill,
  REPEAT_OPTIONS,
} from '../model.js?v=10';
import {
  getState,
  getDerived,
  addTransaction,
  updateTransaction,
  deleteTransaction,
  restoreTransaction,
} from '../store.js?v=10';
import { ICONS } from '../icons.js?v=10';
import {
  openSheet,
  openActionSheet,
  createSegmentedControl,
  createSwitch,
  showToast,
  escapeHTML,
  glyphHTML,
} from '../ui.js?v=10';
import { createAmountKeypad } from '../keypad.js?v=10';
import { createInlineCalendar } from '../calendar.js?v=10';

function sanitizeDecimalInput(raw) {
  let cleaned = raw.replace(/[^0-9.]/g, '');
  const dotIdx = cleaned.indexOf('.');
  if (dotIdx !== -1) {
    cleaned = cleaned.slice(0, dotIdx + 1) + cleaned.slice(dotIdx + 1).replace(/\./g, '');
    const parts = cleaned.split('.');
    cleaned = `${parts[0]}.${parts[1].slice(0, 2)}`;
  }
  return cleaned;
}

export function openTransactionSheet(existingTx = null, { preset = null } = {}) {
  const state = getState();
  const isEdit = Boolean(existingTx);
  const defaultAccountId = state.accounts[0]?.id || '';
  const secondAccountId = state.accounts[1]?.id || defaultAccountId;

  const initSplits = isEdit && Array.isArray(existingTx.splits) && existingTx.splits.length >= 2
    ? existingTx.splits.map((s) => ({ categoryId: s.categoryId, amountStr: centsToInput(s.amount) }))
    : null;

  const draft = isEdit
    ? {
        type: existingTx.type,
        amountStr: centsToInput(existingTx.amount),
        categoryId: existingTx.categoryId || null,
        splits: initSplits,
        accountId: existingTx.accountId,
        toAccountId: existingTx.toAccountId || secondAccountId,
        toAmountStr: existingTx.toAmount ? centsToInput(existingTx.toAmount) : '',
        date: existingTx.date,
        title: existingTx.title || '',
        note: existingTx.note || '',
        tagsStr: (existingTx.tags || []).map((t) => `#${t}`).join(' '),
        repeat: existingTx.repeat || 'never',
        autoPost: existingTx.autoPost !== false,
      }
    : {
        type: preset?.type || 'expense',
        amountStr: '',
        categoryId: preset?.categoryId || null,
        splits: null,
        accountId: preset?.accountId || defaultAccountId,
        toAccountId: secondAccountId,
        toAmountStr: '',
        date: preset?.date || todayISO(),
        title: preset?.title || '',
        note: '',
        tagsStr: '',
        repeat: preset?.repeat || 'never',
        autoPost: preset?.autoPost !== undefined ? Boolean(preset.autoPost) : true,
      };

  const initialSnapshot = JSON.stringify(draft);
  let toAmountManuallyEdited = isEdit && Boolean(existingTx.toAmount);
  let keydownHandler = null;

  const getAccountById = (id) => getState().accounts.find((a) => a.id === id);
  const getFromCurrency = () => getAccountById(draft.accountId)?.currency || getState().settings.currency;
  const getToCurrency = () => getAccountById(draft.toAccountId)?.currency || getState().settings.currency;
  const isCrossCurrencyTransfer = () =>
    draft.type === 'transfer' &&
    draft.accountId !== draft.toAccountId &&
    getFromCurrency() !== getToCurrency();

  const isDirty = () => JSON.stringify(draft) !== initialSnapshot;

  const currentValidation = () => {
    const curState = getState();
    const splitsPayload = draft.type !== 'transfer' && Array.isArray(draft.splits)
      ? draft.splits.map((s) => ({ categoryId: s.categoryId, amount: parseAmount(s.amountStr) }))
      : null;

    return validateTransaction(
      {
        type: draft.type,
        amount: draft.amountStr,
        categoryId: draft.type === 'transfer' ? null : (splitsPayload ? splitsPayload[0]?.categoryId : draft.categoryId),
        splits: splitsPayload,
        accountId: draft.accountId,
        toAccountId: draft.type === 'transfer' ? draft.toAccountId : null,
        toAmount: isCrossCurrencyTransfer() ? draft.toAmountStr : null,
        date: draft.date,
      },
      curState
    );
  };

  return openSheet({
    title: isEdit ? 'Edit Transaction' : (preset?.autoPost === false ? 'New Bill' : 'New Transaction'),
    primaryLabel: isEdit ? 'Save' : 'Add',
    primaryDisabled: !currentValidation().valid,
    isDirty,
    onClose() {
      if (keydownHandler) {
        document.removeEventListener('keydown', keydownHandler);
        keydownHandler = null;
      }
    },
    onPrimary(handle) {
      const check = currentValidation();
      if (!check.valid) return;
      const amountCents = parseAmount(draft.amountStr);
      const splitsPayload = draft.type !== 'transfer' && Array.isArray(draft.splits)
        ? draft.splits.map((s) => ({ categoryId: s.categoryId, amount: parseAmount(s.amountStr) }))
        : null;
      const toAmountCents = isCrossCurrencyTransfer() ? parseAmount(draft.toAmountStr) : null;

      const payload = {
        type: draft.type,
        amount: amountCents,
        categoryId: draft.type === 'transfer' ? null : (splitsPayload ? splitsPayload[0].categoryId : draft.categoryId),
        splits: splitsPayload,
        accountId: draft.accountId,
        toAccountId: draft.type === 'transfer' ? draft.toAccountId : null,
        toAmount: toAmountCents,
        date: draft.date,
        title: draft.title,
        note: draft.note,
        tags: parseTags(draft.tagsStr),
        repeat: draft.type === 'transfer' ? 'never' : draft.repeat,
        autoPost: draft.type === 'transfer' || draft.repeat === 'never' ? true : draft.autoPost,
      };
      if (isEdit) {
        updateTransaction(existingTx.id, payload);
        handle.close(true);
        showToast('Transaction updated');
      } else {
        addTransaction(payload);
        handle.close(true);
        showToast(preset?.autoPost === false ? 'Bill added' : 'Transaction added');
      }
    },
    onRenderBody(bodyEl, handle) {
      const segWrap = document.createElement('div');
      segWrap.className = 'sheet-pad';

      const amountStage = document.createElement('div');
      amountStage.className = `amount-stage is-${draft.type}`;
      amountStage.innerHTML = `
        <span class="amount-currency" data-amt-sym>${escapeHTML(getCurrencySymbol(getFromCurrency()))}</span>
        <div class="amount-display ${draft.amountStr ? '' : 'is-placeholder'}" role="textbox" tabindex="0" aria-label="Amount" data-amt-display>${escapeHTML(draft.amountStr || '0.00')}</div>
      `;

      const keypad = createAmountKeypad({
        initialValue: draft.amountStr,
        visible: !isEdit,
        onChange(val) {
          draft.amountStr = val;
          updateAmountDisplay();
          maybePrefillCrossCurrency();
          updateSplitFooter();
          syncValidationUI();
        },
      });

      const catSection = document.createElement('div');
      catSection.innerHTML = `
        <div class="section-header" style="padding-top:6px;">Category</div>
        <div class="inset-group" data-single-cat-box><div class="cat-grid" data-cat-grid></div></div>
        <div data-split-box style="display:none;">
          <div class="inset-group" data-split-rows></div>
          <div class="spacer-8"></div>
          <div class="inset-group">
            <button type="button" class="list-row list-row-tap no-glyph row-primary-link" data-add-split>
              <div class="row-main"><div class="row-title" style="color:var(--ios-blue);">Add Split</div></div>
            </button>
          </div>
          <div class="section-footer" data-split-footer></div>
        </div>
        <div class="spacer-8"></div>
        <div class="inset-group">
          <button type="button" class="list-row list-row-tap no-glyph" data-toggle-split>
            <div class="row-main"><div class="row-title" style="color:var(--ios-blue);" data-toggle-split-label>Split Across Categories</div></div>
          </button>
        </div>
      `;

      const detailsSection = document.createElement('div');
      detailsSection.innerHTML = `
        <div class="section-header">Details</div>
        <div class="inset-group">
          <div class="form-row">
            <label class="form-label" for="tx-title">Title</label>
            <input id="tx-title" type="text" class="form-control" placeholder="Title (optional)" value="${escapeHTML(draft.title)}" maxlength="80">
          </div>
          <div class="form-row">
            <label class="form-label" for="tx-account" data-account-label>${draft.type === 'transfer' ? 'From' : 'Account'}</label>
            <select id="tx-account" class="form-control"></select>
          </div>
          <div class="form-row" data-to-row style="display:${draft.type === 'transfer' ? 'flex' : 'none'}">
            <label class="form-label" for="tx-to-account">To</label>
            <select id="tx-to-account" class="form-control"></select>
          </div>
          <div class="form-row" data-to-amount-row style="display:none;">
            <label class="form-label" for="tx-to-amount" data-to-amount-label>Received</label>
            <input id="tx-to-amount" type="text" inputmode="decimal" class="form-control tabular" placeholder="0.00" value="${escapeHTML(draft.toAmountStr)}">
          </div>
          <div class="form-row cal-trigger-row" data-date-row>
            <span class="form-label">Date</span>
            <div style="flex:1; display:flex; justify-content:flex-end;">
              <button type="button" class="date-pill" data-date-pill aria-expanded="false">${escapeHTML(formatDatePill(draft.date))}</button>
            </div>
          </div>
          <div data-cal-mount></div>
          <div class="form-row" data-repeat-row style="display:${draft.type === 'transfer' ? 'none' : 'flex'}">
            <label class="form-label" for="tx-repeat">Repeat</label>
            <select id="tx-repeat" class="form-control"></select>
          </div>
          <div class="form-row" data-autopost-row style="display:none;">
            <span class="form-label" style="flex:1;">Auto-add on Due Date</span>
            <div data-autopost-mount></div>
          </div>
          <div class="form-row">
            <label class="form-label" for="tx-tags">Tags</label>
            <input id="tx-tags" type="text" class="form-control" placeholder="#work #trip" value="${escapeHTML(draft.tagsStr)}" maxlength="120" autocomplete="off">
          </div>
          <div class="form-row" style="align-items:flex-start;">
            <label class="form-label" for="tx-note" style="padding-top:8px;">Note</label>
            <textarea id="tx-note" class="form-control" rows="2" placeholder="Add a note (optional)" maxlength="400">${escapeHTML(draft.note)}</textarea>
          </div>
        </div>
        <div class="section-footer" data-validation-footer></div>
      `;

      bodyEl.append(segWrap, amountStage, keypad.el, catSection, detailsSection);

      if (isEdit) {
        const delWrap = document.createElement('div');
        delWrap.innerHTML = `
          <div class="spacer-24"></div>
          <div class="inset-group">
            <button type="button" class="list-row list-row-tap no-glyph row-destructive" data-delete-tx>
              Delete Transaction
            </button>
          </div>
        `;
        bodyEl.appendChild(delWrap);

        delWrap.querySelector('[data-delete-tx]').addEventListener('click', () => {
          openActionSheet({
            title: 'Delete this transaction?',
            message: existingTx.repeat !== 'never' && !existingTx.seriesId
              ? 'Past occurrences will stay, and future repeats will stop.'
              : '',
            actions: [
              {
                label: 'Delete Transaction',
                role: 'destructive',
                onClick: () => {
                  const removed = deleteTransaction(existingTx.id);
                  handle.close(true);
                  if (removed) {
                    showToast('Transaction deleted', {
                      actionLabel: 'Undo',
                      onAction: () => restoreTransaction(removed),
                    });
                  }
                },
              },
            ],
            cancelLabel: 'Cancel',
          });
        });
      }

      const amtSymEl = amountStage.querySelector('[data-amt-sym]');
      const amtDisplayEl = amountStage.querySelector('[data-amt-display]');
      const singleCatBox = catSection.querySelector('[data-single-cat-box]');
      const catGrid = catSection.querySelector('[data-cat-grid]');
      const splitBox = catSection.querySelector('[data-split-box]');
      const splitRowsEl = catSection.querySelector('[data-split-rows]');
      const splitFooterEl = catSection.querySelector('[data-split-footer]');
      const addSplitBtn = catSection.querySelector('[data-add-split]');
      const toggleSplitBtn = catSection.querySelector('[data-toggle-split]');
      const toggleSplitLabel = catSection.querySelector('[data-toggle-split-label]');

      const titleInput = detailsSection.querySelector('#tx-title');
      const accountLabel = detailsSection.querySelector('[data-account-label]');
      const accountSelect = detailsSection.querySelector('#tx-account');
      const toRow = detailsSection.querySelector('[data-to-row]');
      const toSelect = detailsSection.querySelector('#tx-to-account');
      const toAmountRow = detailsSection.querySelector('[data-to-amount-row]');
      const toAmountLabel = detailsSection.querySelector('[data-to-amount-label]');
      const toAmountInput = detailsSection.querySelector('#tx-to-amount');
      const dateRow = detailsSection.querySelector('[data-date-row]');
      const datePill = detailsSection.querySelector('[data-date-pill]');
      const calMount = detailsSection.querySelector('[data-cal-mount]');
      const repeatRow = detailsSection.querySelector('[data-repeat-row]');
      const repeatSelect = detailsSection.querySelector('#tx-repeat');
      const autoPostRow = detailsSection.querySelector('[data-autopost-row]');
      const autoPostMount = detailsSection.querySelector('[data-autopost-mount]');
      const tagsInput = detailsSection.querySelector('#tx-tags');
      const noteInput = detailsSection.querySelector('#tx-note');
      const footerEl = detailsSection.querySelector('[data-validation-footer]');

      const autoPostSwitch = createSwitch({
        checked: draft.autoPost,
        ariaLabel: 'Auto-add on Due Date',
        onChange(val) {
          draft.autoPost = val;
        },
      });
      autoPostMount.appendChild(autoPostSwitch.el);

      const updateAmountDisplay = () => {
        amtSymEl.textContent = getCurrencySymbol(getFromCurrency());
        amtDisplayEl.textContent = draft.amountStr || '0.00';
        amtDisplayEl.classList.toggle('is-placeholder', !draft.amountStr);
      };

      const maybePrefillCrossCurrency = () => {
        const cross = isCrossCurrencyTransfer();
        toAmountRow.style.display = cross ? 'flex' : 'none';
        if (!cross) return;
        const fromCur = getFromCurrency();
        const toCur = getToCurrency();
        toAmountLabel.textContent = `Received (${getCurrencySymbol(toCur)})`;
        if (!toAmountManuallyEdited) {
          const fromCents = parseAmount(draft.amountStr);
          if (fromCents) {
            const derived = getDerived();
            const rFromToMain = rateFor(fromCur, { main: state.settings.currency, usdRates: derived.usdRates, manualRates: state.settings.manualRates });
            const rToToMain = rateFor(toCur, { main: state.settings.currency, usdRates: derived.usdRates, manualRates: state.settings.manualRates });
            const converted = rToToMain > 0 ? Math.round(fromCents * (rFromToMain / rToToMain)) : fromCents;
            draft.toAmountStr = centsToInput(converted);
            toAmountInput.value = draft.toAmountStr;
          } else {
            draft.toAmountStr = '';
            toAmountInput.value = '';
          }
        }
      };

      const updateAutoPostVisibility = () => {
        const show = draft.type !== 'transfer' && draft.repeat !== 'never' && !(isEdit && existingTx.seriesId);
        autoPostRow.style.display = show ? 'flex' : 'none';
      };

      // Populate account & repeat selects
      const populateAccountSelect = (sel, selectedId) => {
        sel.innerHTML = state.accounts
          .map((a) => `<option value="${escapeHTML(a.id)}" ${a.id === selectedId ? 'selected' : ''}>${escapeHTML(a.emoji)} ${escapeHTML(a.name)} (${escapeHTML(a.currency)})</option>`)
          .join('');
      };
      populateAccountSelect(accountSelect, draft.accountId);
      populateAccountSelect(toSelect, draft.toAccountId);

      repeatSelect.innerHTML = REPEAT_OPTIONS.map(
        (opt) => `<option value="${opt.value}" ${opt.value === draft.repeat ? 'selected' : ''}>${escapeHTML(opt.label)}</option>`
      ).join('');
      if (isEdit && existingTx.seriesId) {
        repeatSelect.disabled = true;
      }

      const syncValidationUI = () => {
        const res = currentValidation();
        handle.setPrimaryEnabled(res.valid);
        const msgs = Object.values(res.errors);
        if (msgs.length > 0) {
          footerEl.textContent = msgs.join(' · ');
        } else if (isEdit && existingTx.seriesId) {
          footerEl.textContent = 'Part of a recurring series. Editing this entry only affects this occurrence.';
        } else {
          footerEl.textContent = '';
        }
      };

      const updateSplitFooter = () => {
        if (!Array.isArray(draft.splits)) {
          splitFooterEl.textContent = '';
          return;
        }
        const totalCents = parseAmount(draft.amountStr) || 0;
        const allocated = draft.splits.reduce((s, r) => s + (parseAmount(r.amountStr) || 0), 0);
        const diff = totalCents - allocated;
        const cur = getFromCurrency();
        if (totalCents > 0 && diff === 0) {
          splitFooterEl.textContent = 'Fully allocated';
          splitFooterEl.style.color = 'var(--ios-green)';
        } else if (diff > 0) {
          splitFooterEl.textContent = `Remaining ${formatMoney(diff, cur)}`;
          splitFooterEl.style.color = 'var(--ios-red)';
        } else if (diff < 0) {
          splitFooterEl.textContent = `Over by ${formatMoney(Math.abs(diff), cur)}`;
          splitFooterEl.style.color = 'var(--ios-red)';
        } else {
          splitFooterEl.textContent = 'Enter total amount above';
          splitFooterEl.style.color = 'var(--label-2)';
        }
      };

      const renderSplitRows = () => {
        if (!Array.isArray(draft.splits)) return;
        const cats = state.categories.filter((c) => c.kind === draft.type);
        splitRowsEl.innerHTML = '';

        draft.splits.forEach((row, idx) => {
          const div = document.createElement('div');
          div.className = 'form-row split-row';
          div.innerHTML = `
            <select class="form-control form-control-left split-cat-select" aria-label="Split category">
              ${cats.map((c) => `<option value="${escapeHTML(c.id)}" ${c.id === row.categoryId ? 'selected' : ''}>${escapeHTML(c.emoji)} ${escapeHTML(c.name)}</option>`).join('')}
            </select>
            <input type="text" inputmode="decimal" class="form-control split-amt-input tabular" placeholder="0.00" aria-label="Split amount" value="${escapeHTML(row.amountStr)}" autocomplete="off">
            <button type="button" class="split-remove-btn" aria-label="Remove split" ${draft.splits.length <= 2 ? 'disabled' : ''}>${ICONS.minusCircle}</button>
          `;

          const sel = div.querySelector('.split-cat-select');
          const inp = div.querySelector('.split-amt-input');
          const rmBtn = div.querySelector('.split-remove-btn');

          sel.addEventListener('change', () => {
            draft.splits[idx].categoryId = sel.value;
            syncValidationUI();
          });

          inp.addEventListener('input', () => {
            const clean = sanitizeDecimalInput(inp.value);
            if (clean !== inp.value) inp.value = clean;
            draft.splits[idx].amountStr = clean;
            // Never re-render split rows while typing — only update footer + validation!
            updateSplitFooter();
            syncValidationUI();
          });

          rmBtn.addEventListener('click', () => {
            if (draft.splits.length <= 2) return;
            draft.splits.splice(idx, 1);
            renderSplitRows();
            updateSplitFooter();
            syncValidationUI();
          });

          splitRowsEl.appendChild(div);
        });

        updateSplitFooter();
      };

      const renderCategories = () => {
        if (draft.type === 'transfer') {
          catSection.style.display = 'none';
          return;
        }
        catSection.style.display = 'block';
        const isSplit = Array.isArray(draft.splits);
        singleCatBox.style.display = isSplit ? 'none' : 'block';
        splitBox.style.display = isSplit ? 'block' : 'none';
        toggleSplitLabel.textContent = isSplit ? 'Remove Split' : 'Split Across Categories';

        if (isSplit) {
          renderSplitRows();
          return;
        }

        const cats = state.categories.filter((c) => c.kind === draft.type);
        catGrid.innerHTML = cats
          .map((c) => {
            const sel = c.id === draft.categoryId;
            return `
              <button type="button" class="cat-tile ${sel ? 'is-selected' : ''}" data-cat-id="${escapeHTML(c.id)}" style="--cat-ring-color:var(--ios-${escapeHTML(c.color)})" aria-pressed="${sel ? 'true' : 'false'}">
                ${glyphHTML(c.emoji, c.color, 42)}
                <span class="cat-tile-label">${escapeHTML(c.name)}</span>
              </button>
            `;
          })
          .join('');
      };

      toggleSplitBtn.addEventListener('click', () => {
        const cats = state.categories.filter((c) => c.kind === draft.type);
        if (Array.isArray(draft.splits)) {
          draft.categoryId = draft.splits[0]?.categoryId || cats[0]?.id || null;
          draft.splits = null;
        } else {
          const firstCat = cats.find((c) => c.id === draft.categoryId) || cats[0];
          const secondCat = cats.find((c) => c.id !== firstCat?.id) || firstCat;
          draft.splits = [
            { categoryId: firstCat?.id || '', amountStr: draft.amountStr || '' },
            { categoryId: secondCat?.id || '', amountStr: '' },
          ];
          keypad.setVisible(false);
        }
        renderCategories();
        syncValidationUI();
      });

      addSplitBtn.addEventListener('click', () => {
        if (!Array.isArray(draft.splits)) return;
        const cats = state.categories.filter((c) => c.kind === draft.type);
        const used = new Set(draft.splits.map((s) => s.categoryId));
        const nextCat = cats.find((c) => !used.has(c.id)) || cats[0];
        draft.splits.push({ categoryId: nextCat?.id || '', amountStr: '' });
        renderSplitRows();
        syncValidationUI();
      });

      const seg = createSegmentedControl({
        options: [
          { value: 'expense', label: 'Expense' },
          { value: 'income', label: 'Income' },
          { value: 'transfer', label: 'Transfer' },
        ],
        value: draft.type,
        ariaLabel: 'Transaction type',
        onChange(val) {
          draft.type = val;
          amountStage.className = `amount-stage is-${val}`;
          accountLabel.textContent = val === 'transfer' ? 'From' : 'Account';
          toRow.style.display = val === 'transfer' ? 'flex' : 'none';
          repeatRow.style.display = val === 'transfer' ? 'none' : 'flex';
          draft.splits = null;

          if (val === 'transfer') {
            draft.categoryId = null;
            if (draft.toAccountId === draft.accountId && state.accounts.length > 1) {
              const other = state.accounts.find((a) => a.id !== draft.accountId);
              if (other) {
                draft.toAccountId = other.id;
                toSelect.value = other.id;
              }
            }
          } else {
            const curCat = state.categories.find((c) => c.id === draft.categoryId);
            if (!curCat || curCat.kind !== val) {
              draft.categoryId = null;
            }
          }
          toAmountManuallyEdited = false;
          maybePrefillCrossCurrency();
          updateAutoPostVisibility();
          renderCategories();
          syncValidationUI();
        },
      });
      segWrap.appendChild(seg.el);

      const calendar = createInlineCalendar({
        value: draft.date,
        onChange(iso) {
          draft.date = iso;
          datePill.textContent = formatDatePill(iso);
          syncValidationUI();
        },
      });
      calMount.appendChild(calendar.el);

      const toggleCalendar = (show) => {
        const next = show !== undefined ? show : !calendar.isVisible();
        calendar.setVisible(next);
        datePill.classList.toggle('is-open', next);
        datePill.setAttribute('aria-expanded', next ? 'true' : 'false');
        if (next) {
          if (document.activeElement && document.activeElement !== datePill) {
            document.activeElement.blur();
          }
          keypad.setVisible(false);
          setTimeout(() => {
            calendar.el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          }, 120);
        }
      };

      // Amount display toggles keypad on tap
      amtDisplayEl.addEventListener('click', () => {
        if (document.activeElement && document.activeElement !== amtDisplayEl) {
          document.activeElement.blur();
        }
        toggleCalendar(false);
        keypad.setVisible(true);
      });

      // Focusing any input/select/textarea inside sheet collapses the keypad and calendar
      bodyEl.addEventListener('focusin', (e) => {
        const tag = e.target?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
          keypad.setVisible(false);
          toggleCalendar(false);
        }
      });

      // Desktop keyboard support when keypad is visible
      keydownHandler = (e) => {
        if (!keypad.isVisible()) return;
        const tag = e.target?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (keypad.handleKey(e.key)) {
          e.preventDefault();
        }
      };
      document.addEventListener('keydown', keydownHandler);

      catGrid.addEventListener('click', (e) => {
        const tile = e.target.closest('[data-cat-id]');
        if (!tile) return;
        draft.categoryId = tile.dataset.catId;
        renderCategories();
        syncValidationUI();
      });

      titleInput.addEventListener('input', () => {
        draft.title = titleInput.value;
      });

      accountSelect.addEventListener('change', () => {
        draft.accountId = accountSelect.value;
        toAmountManuallyEdited = false;
        updateAmountDisplay();
        maybePrefillCrossCurrency();
        updateSplitFooter();
        syncValidationUI();
      });

      toSelect.addEventListener('change', () => {
        draft.toAccountId = toSelect.value;
        toAmountManuallyEdited = false;
        maybePrefillCrossCurrency();
        syncValidationUI();
      });

      toAmountInput.addEventListener('input', () => {
        const clean = sanitizeDecimalInput(toAmountInput.value);
        if (clean !== toAmountInput.value) toAmountInput.value = clean;
        draft.toAmountStr = clean;
        toAmountManuallyEdited = true;
        syncValidationUI();
      });

      dateRow.addEventListener('click', () => {
        toggleCalendar();
      });

      repeatSelect.addEventListener('change', () => {
        draft.repeat = repeatSelect.value;
        updateAutoPostVisibility();
      });

      tagsInput.addEventListener('input', () => {
        draft.tagsStr = tagsInput.value;
      });

      const autoGrow = () => {
        noteInput.style.height = 'auto';
        noteInput.style.height = `${Math.max(44, noteInput.scrollHeight)}px`;
      };
      noteInput.addEventListener('input', () => {
        draft.note = noteInput.value;
        autoGrow();
      });

      updateAmountDisplay();
      maybePrefillCrossCurrency();
      updateAutoPostVisibility();
      renderCategories();
      syncValidationUI();
    },
  });
}
