import { IOS_COLORS } from '../model.js?v=10';
import { upsertCategory, deleteCategory } from '../store.js?v=10';
import { openSheet, openAlert, showToast, escapeHTML, glyphHTML } from '../ui.js?v=10';

export function openCategorySheet({ existing = null, kind = 'expense' } = {}) {
  const isEdit = Boolean(existing);
  const effectiveKind = isEdit ? existing.kind : kind;

  const draft = isEdit
    ? {
        name: existing.name,
        emoji: existing.emoji,
        color: existing.color,
      }
    : {
        name: '',
        emoji: effectiveKind === 'income' ? '💵' : '🏷️',
        color: effectiveKind === 'income' ? 'green' : 'blue',
      };

  const initialSnapshot = JSON.stringify(draft);
  const isValid = () => draft.name.trim().length > 0;

  openSheet({
    title: isEdit ? 'Edit Category' : `New ${effectiveKind === 'income' ? 'Income' : 'Expense'} Category`,
    primaryLabel: isEdit ? 'Save' : 'Add',
    primaryDisabled: !isValid(),
    isDirty: () => JSON.stringify(draft) !== initialSnapshot,
    onPrimary(handle) {
      if (!isValid()) return;
      upsertCategory({
        id: isEdit ? existing.id : null,
        name: draft.name.trim(),
        kind: effectiveKind,
        emoji: draft.emoji.trim() || '🏷️',
        color: draft.color,
      });
      handle.close(true);
      showToast(isEdit ? 'Category updated' : 'Category added');
    },
    onRenderBody(bodyEl, handle) {
      bodyEl.innerHTML = `
        <div style="display:flex; justify-content:center; padding:8px 0 16px;" data-cat-preview>
          ${glyphHTML(draft.emoji, draft.color, 64)}
        </div>
        <div class="inset-group">
          <div class="form-row">
            <label class="form-label" for="cat-name">Name</label>
            <input id="cat-name" type="text" class="form-control" placeholder="e.g. Subscriptions" value="${escapeHTML(draft.name)}" maxlength="36" autocomplete="off">
          </div>
          <div class="form-row">
            <label class="form-label" for="cat-emoji">Emoji</label>
            <input id="cat-emoji" type="text" class="form-control" value="${escapeHTML(draft.emoji)}" maxlength="4">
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
        <div class="section-footer" data-cat-footer></div>
      `;

      if (isEdit && !existing.isOther) {
        const delDiv = document.createElement('div');
        delDiv.innerHTML = `
          <div class="spacer-24"></div>
          <div class="inset-group">
            <button type="button" class="list-row list-row-tap no-glyph row-destructive" data-delete-cat>Delete Category</button>
          </div>
        `;
        bodyEl.appendChild(delDiv);

        delDiv.querySelector('[data-delete-cat]').addEventListener('click', () => {
          openAlert({
            title: `Delete "${existing.name}"?`,
            message: 'All transactions and any budget in this category will be reassigned to Other.',
            buttons: [
              { label: 'Cancel', role: 'cancel' },
              {
                label: 'Delete',
                role: 'destructive',
                onClick: () => {
                  const res = deleteCategory(existing.id);
                  if (res.ok) {
                    handle.close(true);
                    showToast('Category deleted');
                  }
                },
              },
            ],
          });
        });
      }

      const previewEl = bodyEl.querySelector('[data-cat-preview]');
      const nameInput = bodyEl.querySelector('#cat-name');
      const emojiInput = bodyEl.querySelector('#cat-emoji');
      const swatchesEl = bodyEl.querySelector('[data-swatches]');
      const footerEl = bodyEl.querySelector('[data-cat-footer]');

      const updatePreview = () => {
        previewEl.innerHTML = glyphHTML(draft.emoji || '🏷️', draft.color, 64);
      };

      const sync = () => {
        const ok = isValid();
        handle.setPrimaryEnabled(ok);
        footerEl.textContent = ok ? '' : 'Enter a category name';
      };

      nameInput.addEventListener('input', () => {
        draft.name = nameInput.value;
        sync();
      });

      emojiInput.addEventListener('input', () => {
        draft.emoji = emojiInput.value;
        updatePreview();
      });

      swatchesEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-color]');
        if (!btn) return;
        draft.color = btn.dataset.color;
        swatchesEl.querySelectorAll('.swatch-btn').forEach((b) => {
          b.classList.toggle('is-selected', b.dataset.color === draft.color);
        });
        updatePreview();
      });

      sync();
      if (!isEdit) nameInput.focus();
    },
  });
}
