// SF-Symbols-inspired inline SVG icons

const svg = (body, cls = 'icon', vb = '0 0 24 24', sw = 1.9) =>
  `<svg class="${cls}" viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  chevronRight: svg('<path d="M9 6l6 6-6 6"/>', 'icon icon-chevron', '0 0 24 24', 2.2),
  chevronLeft: svg('<path d="M15 6l-6 6 6 6"/>', 'icon icon-chevron', '0 0 24 24', 2.2),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 'icon', '0 0 24 24', 2.2),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>', 'icon', '0 0 24 24', 2),
  xmark: svg('<path d="M6 6l12 12M18 6L6 18"/>', 'icon', '0 0 24 24', 2.2),
  xmarkCircle: `<svg class="icon" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm2.47-10.47a.75.75 0 010 1.06L11.06 10l1.41 1.41a.75.75 0 11-1.06 1.06L10 11.06l-1.41 1.41a.75.75 0 01-1.06-1.06L8.94 10 7.53 8.59a.75.75 0 011.06-1.06L10 8.94l1.41-1.41a.75.75 0 011.06 0z" clip-rule="evenodd"/></svg>`,
  pie: svg('<path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15.5 3.7A9 9 0 0 1 20.3 8.5L15.5 8.5z"/>', 'icon', '0 0 24 24', 1.8),
  list: svg('<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4.5" cy="6" r="1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="18" r="1" fill="currentColor" stroke="none"/>', 'icon', '0 0 24 24', 1.9),
  gauge: svg('<path d="M12 14l4-4"/><path d="M4.6 17.4a9 9 0 1 1 14.8 0"/><circle cx="12" cy="14" r="1.4" fill="currentColor" stroke="none"/>', 'icon', '0 0 24 24', 1.8),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1z"/>', 'icon', '0 0 24 24', 1.7),
  repeat: svg('<path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>', 'icon icon-sm', '0 0 24 24', 2),
  arrows: svg('<path d="M7 16l-4-4 4-4M3 12h18M17 8l4 4-4 4"/>', 'icon', '0 0 24 24', 1.9),
  arrowDown: svg('<path d="M12 5v14M6 13l6 6 6-6"/>', 'icon icon-sm', '0 0 24 24', 2.2),
  arrowUp: svg('<path d="M12 19V5M6 11l6-6 6 6"/>', 'icon icon-sm', '0 0 24 24', 2.2),
  trash: svg('<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14"/>', 'icon', '0 0 24 24', 1.9),
  checkmark: svg('<path d="M5 13l4 4L19 7"/>', 'icon', '0 0 24 24', 2.4),
  lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', 'icon', '0 0 24 24', 1.9),
  chartBar: svg('<path d="M5 20V12M12 20V6M19 20V10"/>', 'icon', '0 0 24 24', 2.4),
  backspace: svg('<path d="M21 6H9l-6 6 6 6h12a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1z"/><path d="M12 9.5l5 5M17 9.5l-5 5"/>', 'icon', '0 0 24 24', 1.8),
  faceId: svg('<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 9v1.5M15 9v1.5M12 9.5V13h-1M9 15.5c.8 1 1.9 1.5 3 1.5s2.2-.5 3-1.5"/>', 'icon', '0 0 24 24', 1.8),
  minusCircle: `<svg class="icon" viewBox="0 0 22 22" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M11 20a9 9 0 100-18 9 9 0 000 18zM7 10.25a.75.75 0 000 1.5h8a.75.75 0 000-1.5H7z" clip-rule="evenodd"/></svg>`,
};
