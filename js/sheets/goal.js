import {
  IOS_COLORS,
  parseAmount,
  centsToInput,
  formatMoney,
  formatShortDate,
  formatMonthYearShort,
  goalProgress,
  todayISO,
  compareISO,
  getCurrencySymbol,
} from '../model.js?v=11';
import {
  getState,
  upsertGoal,
  deleteGoal,
  addContribution,
  deleteContribution,
} from '../store.js?v=11';
import { renderActivityRing } from '../charts.js?v=11';
import {
  openSheet,
  openAlert,
  openActionSheet,
  createSwitch,
  createSegmentedControl,
  showToast,
  escapeHTML,
  glyphHTML,
} from '../ui.js?v=11';

function sanitizeDecimal(raw) {
  let cleaned = raw.replace(/[^0-9.]/g, '');
  const dotIdx = cleaned.indexOf('.');
  if (dotIdx !== -1) {
    cleaned = cleaned.slice(0, dotIdx + 1) + cleaned.slice(dotIdx + 1).replace(/\./g, '');
    const parts = cleaned.split('.');
    cleaned = `${parts[0]}.${parts[1].slice(0, 2)}`;
  }
  return cleaned;
}

export function openGoalEditSheet(existingGoal = null, { onSaved, onDeleted } = {}) {
  const state = getState();
  const isEdit = Boolean(existingGoal);
  const symbol = getCurrencySymbol(state.settings.currency);

  const draft = isEdit
    ? {
        name: existingGoal.name,
        emoji: existingGoal.emoji,
        color: existingGoal.color,
        targetStr: centsToInput(existingGoal.target),
        hasDeadline: Boolean(existingGoal.deadline),
        deadline: existingGoal.deadline || todayISO(),
      }
    : {
        name: '',
        emoji: '🎯',
        color: 'green',
        targetStr: '',
        hasDeadline: false,
        deadline: todayISO(),
      };

  const initialSnapshot = JSON.stringify(draft);

  const validate = () => {
    const errs = [];
    if (!draft.name.trim()) errs.push('Enter a goal name');
    if (!parseAmount(draft.targetStr)) errs.push('Enter a target amount');
    return errs;
  };

  openSheet({
    title: isEdit ? 'Edit Goal' : 'New Goal',
    primaryLabel: isEdit ? 'Save' : 'Add',
    primaryDisabled: validate().length > 0,
    isDirty: () => JSON.stringify(draft) !== initialSnapshot,
    onPrimary(handle) {
      if (validate().length > 0) return;
      upsertGoal({
        id: isEdit ? existingGoal.id : null,
        name: draft.name.trim(),
        emoji: draft.emoji.trim() || '🎯',
        color: draft.color,
        target: parseAmount(draft.targetStr),
        deadline: draft.hasDeadline ? draft.deadline : null,
      });
      handle.close(true);
      showToast(isEdit ? 'Goal updated' : 'Goal created');
      if (onSaved) onSaved();
    },
    onRenderBody(bodyEl, handle) {
      bodyEl.innerHTML = `
        <div style="display:flex; justify-content:center; padding:8px 0 16px;" data-goal-preview>
          ${glyphHTML(draft.emoji, draft.color, 64)}
        </div>
        <div class="inset-group">
          <div class="form-row">
            <label class="form-label" for="goal-name">Name</label>
            <input id="goal-name" type="text" class="form-control" placeholder="e.g. Emergency Fund" value="${escapeHTML(draft.name)}" maxlength="40" autocomplete="off">
          </div>
          <div class="form-row">
            <label class="form-label" for="goal-target">Target (${escapeHTML(symbol)})</label>
            <input id="goal-target" type="text" inputmode="decimal" class="form-control tabular" placeholder="0.00" value="${escapeHTML(draft.targetStr)}" autocomplete="off">
          </div>
          <div class="form-row">
            <label class="form-label" for="goal-emoji">Emoji</label>
            <input id="goal-emoji" type="text" class="form-control" value="${escapeHTML(draft.emoji)}" maxlength="4">
          </div>
          <div class="form-row">
            <span class="form-label" style="flex:1;">Target Deadline</span>
            <div data-deadline-switch></div>
          </div>
          <div class="form-row" data-deadline-row style="display:${draft.hasDeadline ? 'flex' : 'none'}">
            <label class="form-label" for="goal-deadline">Date</label>
            <input id="goal-deadline" type="date" class="form-control" value="${escapeHTML(draft.deadline)}">
          </div>
        </div>
        <div class="section-header">Color</div>
        <div class="inset-group">
          <div class="swatch-grid" data-swatches>
            ${IOS_COLORS.map(
              (c) => `<button type="button" class="swatch-btn ${c === draft.color ? 'is-selected' : ''}" data-color="${c}" style="background:var(--ios-${c}); --swatch-color:var(--ios-${c});" aria-label="${c}"></button>`
            ).join('')}
          </div>
        </div>
        <div class="section-footer" data-goal-footer></div>
      `;

      if (isEdit) {
        const delDiv = document.createElement('div');
        delDiv.innerHTML = `
          <div class="spacer-24"></div>
          <div class="inset-group">
            <button type="button" class="list-row list-row-tap no-glyph row-destructive" data-delete-goal>Delete Goal</button>
          </div>
        `;
        bodyEl.appendChild(delDiv);

        delDiv.querySelector('[data-delete-goal]').addEventListener('click', () => {
          openAlert({
            title: `Delete "${existingGoal.name}"?`,
            message: 'This will remove the goal and its contribution history.',
            buttons: [
              { label: 'Cancel', role: 'cancel' },
              {
                label: 'Delete',
                role: 'destructive',
                onClick: () => {
                  deleteGoal(existingGoal.id);
                  handle.close(true);
                  showToast('Goal deleted');
                  if (onDeleted) onDeleted();
                },
              },
            ],
          });
        });
      }

      const previewEl = bodyEl.querySelector('[data-goal-preview]');
      const nameInput = bodyEl.querySelector('#goal-name');
      const targetInput = bodyEl.querySelector('#goal-target');
      const emojiInput = bodyEl.querySelector('#goal-emoji');
      const deadlineRow = bodyEl.querySelector('[data-deadline-row]');
      const deadlineInput = bodyEl.querySelector('#goal-deadline');
      const swatchesEl = bodyEl.querySelector('[data-swatches]');
      const footerEl = bodyEl.querySelector('[data-goal-footer]');

      const sw = createSwitch({
        checked: draft.hasDeadline,
        ariaLabel: 'Target deadline',
        onChange(val) {
          draft.hasDeadline = val;
          deadlineRow.style.display = val ? 'flex' : 'none';
        },
      });
      bodyEl.querySelector('[data-deadline-switch]').appendChild(sw.el);

      const sync = () => {
        const errs = validate();
        handle.setPrimaryEnabled(errs.length === 0);
        footerEl.textContent = errs.join(' · ');
      };

      nameInput.addEventListener('input', () => {
        draft.name = nameInput.value;
        sync();
      });

      targetInput.addEventListener('input', () => {
        const clean = sanitizeDecimal(targetInput.value);
        if (clean !== targetInput.value) targetInput.value = clean;
        draft.targetStr = clean;
        sync();
      });

      emojiInput.addEventListener('input', () => {
        draft.emoji = emojiInput.value;
        previewEl.innerHTML = glyphHTML(draft.emoji || '🎯', draft.color, 64);
      });

      deadlineInput.addEventListener('change', () => {
        draft.deadline = deadlineInput.value;
      });

      swatchesEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-color]');
        if (!btn) return;
        draft.color = btn.dataset.color;
        swatchesEl.querySelectorAll('.swatch-btn').forEach((b) => {
          b.classList.toggle('is-selected', b.dataset.color === draft.color);
        });
        previewEl.innerHTML = glyphHTML(draft.emoji || '🎯', draft.color, 64);
      });

      sync();
      if (!isEdit) nameInput.focus();
    },
  });
}

export function openGoalContributionSheet(goalId, initialMode = 'add', { onDone } = {}) {
  const state = getState();
  const goal = state.goals.find((g) => g.id === goalId);
  if (!goal) return;

  const currency = state.settings.currency;
  const symbol = getCurrencySymbol(currency);
  const { saved } = goalProgress(goal, todayISO());

  const draft = {
    mode: initialMode === 'withdraw' ? 'withdraw' : 'add',
    amountStr: '',
    date: todayISO(),
    note: '',
  };

  const validate = () => {
    const cents = parseAmount(draft.amountStr);
    if (!cents) return 'Enter an amount';
    if (draft.mode === 'withdraw' && cents > saved) {
      return `Cannot withdraw more than ${formatMoney(saved, currency)}`;
    }
    return '';
  };

  openSheet({
    title: draft.mode === 'withdraw' ? 'Withdraw Money' : 'Add Money',
    primaryLabel: 'Save',
    primaryDisabled: true,
    onPrimary(handle) {
      const err = validate();
      if (err) return;
      const cents = parseAmount(draft.amountStr);
      const signed = draft.mode === 'withdraw' ? -cents : cents;
      addContribution(goalId, { date: draft.date, amount: signed, note: draft.note });
      handle.close(true);
      showToast(draft.mode === 'withdraw' ? 'Withdrawal recorded' : 'Contribution added');
      if (onDone) onDone();
    },
    onRenderBody(bodyEl, handle) {
      const segWrap = document.createElement('div');
      segWrap.className = 'sheet-pad';

      const formDiv = document.createElement('div');
      formDiv.innerHTML = `
        <div class="amount-stage is-${draft.mode === 'withdraw' ? 'expense' : 'income'}" data-contrib-stage>
          <span class="amount-currency">${escapeHTML(symbol)}</span>
          <input type="text" inputmode="decimal" class="amount-input" placeholder="0.00" aria-label="Amount" autocomplete="off">
        </div>
        <div class="inset-group">
          <div class="form-row">
            <label class="form-label" for="contrib-date">Date</label>
            <input id="contrib-date" type="date" class="form-control" value="${escapeHTML(draft.date)}">
          </div>
          <div class="form-row">
            <label class="form-label" for="contrib-note">Note</label>
            <input id="contrib-note" type="text" class="form-control" placeholder="Optional note" maxlength="100">
          </div>
        </div>
        <div class="section-footer" data-contrib-footer></div>
      `;

      bodyEl.append(segWrap, formDiv);

      const stage = formDiv.querySelector('[data-contrib-stage]');
      const amountInput = formDiv.querySelector('.amount-input');
      const dateInput = formDiv.querySelector('#contrib-date');
      const noteInput = formDiv.querySelector('#contrib-note');
      const footer = formDiv.querySelector('[data-contrib-footer]');

      const sync = () => {
        const err = validate();
        handle.setPrimaryEnabled(!err);
        footer.textContent = err || `Currently saved: ${formatMoney(saved, currency)}`;
      };

      const seg = createSegmentedControl({
        options: [
          { value: 'add', label: 'Add' },
          { value: 'withdraw', label: 'Withdraw' },
        ],
        value: draft.mode,
        ariaLabel: 'Contribution type',
        onChange(val) {
          draft.mode = val;
          handle.setTitle(val === 'withdraw' ? 'Withdraw Money' : 'Add Money');
          stage.className = `amount-stage is-${val === 'withdraw' ? 'expense' : 'income'}`;
          sync();
        },
      });
      segWrap.appendChild(seg.el);

      amountInput.addEventListener('input', () => {
        const clean = sanitizeDecimal(amountInput.value);
        if (clean !== amountInput.value) amountInput.value = clean;
        draft.amountStr = clean;
        sync();
      });
      dateInput.addEventListener('change', () => {
        draft.date = dateInput.value;
      });
      noteInput.addEventListener('input', () => {
        draft.note = noteInput.value;
      });

      sync();
      amountInput.focus();
    },
  });
}

export function openGoalDetailSheet(goalId) {
  let detailHandle = null;
  let contentEl = null;

  const renderDetail = () => {
    const state = getState();
    const goal = state.goals.find((g) => g.id === goalId);
    if (!goal) {
      if (detailHandle) detailHandle.close(true);
      return;
    }
    const currency = state.settings.currency;
    const today = todayISO();
    const prog = goalProgress(goal, today);
    detailHandle.setTitle(goal.name);

    const subtitle = prog.reached
      ? '🎉 Goal reached!'
      : goal.deadline && prog.perMonthNeeded
        ? `by ${formatMonthYearShort(goal.deadline)} · ${formatMoney(prog.perMonthNeeded, currency)}/month`
        : `${formatMoney(prog.remaining, currency)} remaining`;

    const history = [...(goal.contributions || [])].sort((a, b) => compareISO(b.date, a.date));

    contentEl.innerHTML = `
      <div class="card" style="display:flex; flex-direction:column; align-items:center; text-align:center; gap:8px;">
        <div style="margin-bottom:2px;">${glyphHTML(goal.emoji, goal.color, 44)}</div>
        ${renderActivityRing(prog.pct, 'ok', { subLabel: 'saved', colorVar: `var(--ios-${goal.color})` })}
        <div class="tabular" style="font-family:var(--font-rounded); font-size:22px; font-weight:700;">
          ${escapeHTML(formatMoney(prog.saved, currency))} <span style="color:var(--label-2); font-weight:500; font-size:16px;">of ${escapeHTML(formatMoney(goal.target, currency))}</span>
        </div>
        <div class="row-sub">${escapeHTML(subtitle)}</div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; width:100%; margin-top:8px;">
          <button type="button" class="btn-primary" style="height:44px; border-radius:11px;" data-goal-act="add">Add Money</button>
          <button type="button" class="btn-secondary" data-goal-act="withdraw" ${prog.saved <= 0 ? 'disabled' : ''}>Withdraw</button>
        </div>
      </div>

      <div class="section-header">History</div>
      <div class="inset-group">
        ${
          history.length === 0
            ? '<div class="list-row no-glyph"><div class="row-main"><div class="row-sub">No contributions yet</div></div></div>'
            : history
                .map((c) => {
                  const isPos = c.amount > 0;
                  return `
                    <button type="button" class="list-row list-row-tap no-glyph" data-del-contrib="${escapeHTML(c.id)}">
                      <div class="row-main">
                        <div class="row-title">${escapeHTML(c.note || (isPos ? 'Contribution' : 'Withdrawal'))}</div>
                        <div class="row-sub">${escapeHTML(formatShortDate(c.date))}</div>
                      </div>
                      <div class="row-trail">
                        <span class="row-amount tabular ${isPos ? 'is-income' : ''}">${escapeHTML(formatMoney(c.amount, currency, { sign: true }))}</span>
                      </div>
                    </button>
                  `;
                })
                .join('')
        }
      </div>

      <div class="spacer-24"></div>
      <div class="inset-group">
        <button type="button" class="list-row list-row-tap no-glyph row-primary-link" data-goal-act="edit">
          <div class="row-main"><div class="row-title" style="color:var(--ios-blue); text-align:center;">Edit Goal</div></div>
        </button>
      </div>
    `;
  };

  detailHandle = openSheet({
    title: 'Goal',
    hidePrimary: true,
    onRenderBody(bodyEl, handle) {
      detailHandle = handle;
      contentEl = bodyEl;
      bodyEl.addEventListener('click', (e) => {
        const actBtn = e.target.closest('[data-goal-act]');
        if (actBtn) {
          const act = actBtn.dataset.goalAct;
          if (act === 'add' || act === 'withdraw') {
            openGoalContributionSheet(goalId, act, { onDone: renderDetail });
          } else if (act === 'edit') {
            const g = getState().goals.find((x) => x.id === goalId);
            if (g) {
              openGoalEditSheet(g, {
                onSaved: renderDetail,
                onDeleted: () => detailHandle.close(true),
              });
            }
          }
          return;
        }

        const cBtn = e.target.closest('[data-del-contrib]');
        if (cBtn) {
          const cid = cBtn.dataset.delContrib;
          openActionSheet({
            title: 'Delete this entry?',
            actions: [
              {
                label: 'Delete Entry',
                role: 'destructive',
                onClick: () => {
                  deleteContribution(goalId, cid);
                  showToast('Entry deleted');
                  renderDetail();
                },
              },
            ],
          });
        }
      });

      renderDetail();
    },
  });
}
