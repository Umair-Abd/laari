// Minimalist Material-inspired thin-line inline SVG icons

const svg = (body, cls = 'icon', vb = '0 0 24 24', sw = 1.65) =>
  `<svg class="${cls}" viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  chevronRight: svg('<path d="M9.5 6.5l5.5 5.5-5.5 5.5"/>', 'icon icon-chevron', '0 0 24 24', 1.8),
  chevronLeft: svg('<path d="M14.5 6.5L9 12l5.5 5.5"/>', 'icon icon-chevron', '0 0 24 24', 1.8),
  plus: svg('<path d="M12 5.5v13M5.5 12h13"/>', 'icon', '0 0 24 24', 1.8),
  search: svg('<circle cx="11" cy="11" r="6.5"/><path d="M19.5 19.5L15.8 15.8"/>', 'icon', '0 0 24 24', 1.65),
  xmark: svg('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>', 'icon', '0 0 24 24', 1.8),
  xmarkCircle: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5l5 5M14.5 9.5l-5 5"/>', 'icon', '0 0 24 24', 1.6),
  pie: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5V12h8.5"/>', 'icon', '0 0 24 24', 1.65),
  list: svg('<path d="M4.5 7h15M4.5 12h15M4.5 17h9.5"/>', 'icon', '0 0 24 24', 1.65),
  gauge: svg('<path d="M4.5 16.5a8.5 8.5 0 1 1 15 0"/><path d="M12 14l3.5-4"/>', 'icon', '0 0 24 24', 1.65),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M12 3.5l7.4 4.25v8.5L12 20.5l-7.4-4.25v-8.5z"/>', 'icon', '0 0 24 24', 1.6),
  repeat: svg('<path d="M17 3l3 3-3 3"/><path d="M4 11V9a3 3 0 0 1 3-3h13"/><path d="M7 21l-3-3 3-3"/><path d="M20 13v2a3 3 0 0 1-3 3H4"/>', 'icon icon-sm', '0 0 24 24', 1.7),
  arrows: svg('<path d="M7.5 16.5L4 13l3.5-3.5M4 13h16M16.5 7.5L20 11l-3.5 3.5"/>', 'icon', '0 0 24 24', 1.65),
  arrowDown: svg('<path d="M12 5.5v13M7 13.5l5 5 5-5"/>', 'icon icon-sm', '0 0 24 24', 1.8),
  arrowUp: svg('<path d="M12 18.5v-13M7 10.5l5-5 5 5"/>', 'icon icon-sm', '0 0 24 24', 1.8),
  trash: svg('<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5L17.5 7"/>', 'icon', '0 0 24 24', 1.6),
  checkmark: svg('<path d="M5.5 12.5l4.2 4.2L18.5 7.5"/>', 'icon', '0 0 24 24', 1.9),
  lock: svg('<rect x="5.5" y="11" width="13" height="9.5" rx="2.5"/><path d="M8.5 11V7.5a3.5 3.5 0 0 1 7 0V11"/>', 'icon', '0 0 24 24', 1.65),
  chartBar: svg('<path d="M6 19v-5.5M12 19V5.5M18 19v-9"/>', 'icon', '0 0 24 24', 1.9),
  backspace: svg('<path d="M20.5 6.5h-10L4.5 12l6 5.5h10a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1z"/><path d="M12.5 9.5l4 5M16.5 9.5l-4 5"/>', 'icon', '0 0 24 24', 1.6),
  faceId: svg('<path d="M4.5 8V6a1.5 1.5 0 0 1 1.5-1.5h2M16 4.5h2A1.5 1.5 0 0 1 19.5 6v2M19.5 16v2a1.5 1.5 0 0 1-1.5 1.5h-2M8 19.5H6A1.5 1.5 0 0 1 4.5 18v-2"/><path d="M9.5 9.5v1.5M14.5 9.5v1.5M12 9.5V13h-1M9.5 15.5a3.5 3.5 0 0 0 5 0"/>', 'icon', '0 0 24 24', 1.6),
  minusCircle: svg('<circle cx="12" cy="12" r="9"/><path d="M8.5 12h7"/>', 'icon', '0 0 24 24', 1.6),
};

const g = (body) => svg(body, 'icon', '0 0 24 24', 1.7);

const BANK_ICON = g('<path d="M3.5 9.5L12 4.5l8.5 5H3.5z"/><path d="M6 10v7M10 10v7M14 10v7M18 10v7M4 19.5h16"/>');
const CARD_ICON = g('<rect x="3.5" y="6" width="17" height="12" rx="2.5"/><path d="M3.5 10h17M7 14.5h3"/>');
const RECEIPT_ICON = g('<path d="M6 4h12v16l-2-1.5L14 20l-2-1.5L10 20l-2-1.5L6 20V4z"/><path d="M9 9h6M9 13h4"/>');
const TARGET_ICON = g('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>');
const GIFT_ICON = g('<rect x="4.5" y="10" width="15" height="10" rx="1.5"/><path d="M3.5 7.5h17v2.5h-17zM12 7.5V20M12 7.5c-1.5-2.5-4-2.5-4-.5s2.5 1 4 .5M12 7.5c1.5-2.5 4-2.5 4-.5s-2.5 1-4 .5"/>');

// Maps built-in category, account, loan, and settings emojis to monochrome Material-style SVGs
export const GLYPH_ICONS = {
  // Navigation & Settings
  '☁️': g('<path d="M7.5 18h9.5a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 11a3.5 3.5 0 0 0 .5 7z"/>'),
  '💱': g('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M14.5 9.5c0-1-1.1-1.5-2.5-1.5s-2.5.6-2.5 1.7 1.1 1.6 2.5 1.8 2.5.7 2.5 1.8-1.1 1.7-2.5 1.7-2.5-.6-2.5-1.5"/>'),
  '🌗': g('<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 0 0 17V3.5z" fill="currentColor" stroke="none"/>'),
  '📅': g('<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v3M15.5 3.5v3"/>'),
  '🌐': g('<circle cx="12" cy="12" r="8.5"/><path d="M3.8 12h16.4M12 3.5a12.5 12.5 0 0 1 0 17M12 3.5a12.5 12.5 0 0 0 0 17"/>'),
  '🔒': ICONS.lock,
  '🏦': BANK_ICON,
  '🏛️': BANK_ICON,
  '🏷️': g('<path d="M4 12.5V5.5A1.5 1.5 0 0 1 5.5 4h7l7.5 7.5a1.5 1.5 0 0 1 0 2.1l-6.4 6.4a1.5 1.5 0 0 1-2.1 0L4 12.5z"/><circle cx="8.5" cy="8.5" r="1" fill="currentColor" stroke="none"/>'),
  '🧾': RECEIPT_ICON,
  '🎯': TARGET_ICON,
  '◎': TARGET_ICON,
  '✂️': g('<circle cx="6.5" cy="17.5" r="2.2"/><circle cx="6.5" cy="6.5" r="2.2"/><path d="M8.2 8.2L19 17M8.2 15.8L19 7"/>'),
  '⇄': ICONS.arrows,
  '🔁': ICONS.repeat,
  '💵': g('<rect x="3.5" y="6.5" width="17" height="11" rx="2"/><circle cx="12" cy="12" r="2.2"/><path d="M6.5 9.5h.01M17.5 14.5h.01"/>'),
  '💳': CARD_ICON,
  '📊': ICONS.chartBar,

  // Expense Categories
  '🍔': g('<path d="M7 4v7a2.5 2.5 0 0 0 2.5 2.5h0A2.5 2.5 0 0 0 12 11V4M9.5 4v16M16.5 4v16M16.5 4c2 0 3 1.8 3 4.5s-1 4-3 4"/>'),
  '🛒': g('<path d="M4 5h2.2l2.1 9.5h9.2l2-6.5H7.2"/><circle cx="9.5" cy="18.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="16.5" cy="18.5" r="1.2" fill="currentColor" stroke="none"/>'),
  '🚗': g('<path d="M5 14l1.5-5a2 2 0 0 1 1.9-1.5h7.2a2 2 0 0 1 1.9 1.5L19 14v4h-2v-1.5H7V18H5v-4z"/><circle cx="7.5" cy="13.5" r=".8" fill="currentColor" stroke="none"/><circle cx="16.5" cy="13.5" r=".8" fill="currentColor" stroke="none"/>'),
  '🛍️': g('<path d="M6 8h12l1 11.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5L6 8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>'),
  '💡': g('<path d="M9 17.5h6M10 20h4M8.5 14.5c-1.5-1.1-2.5-2.8-2.5-4.8a6 6 0 1 1 12 0c0 2-1 3.7-2.5 4.8-.6.5-1 1.2-1 2h-5c0-.8-.4-1.5-1-2z"/>'),
  '🏠': g('<path d="M4 11l8-6.5L20 11v8.5a1 1 0 0 1-1 1h-4.5v-5.5h-5v5.5H5a1 1 0 0 1-1-1V11z"/>'),
  '💊': g('<path d="M12 19.5s-7-4.4-7-9.6A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 7 2.9c0 5.2-7 9.6-7 9.6z"/>'),
  '🎬': g('<rect x="4" y="6" width="16" height="12" rx="2"/><path d="M10.2 9.5l4.6 2.5-4.6 2.5V9.5z" fill="currentColor" stroke="none"/>'),
  '✈️': g('<path d="M20 4L10.5 13.5M20 4l-6 16-3.5-6.5L4 10l16-6z"/>'),
  '📚': g('<path d="M4.5 5.5h5.5a2 2 0 0 1 2 2v11.5a1.5 1.5 0 0 0-1.5-1.5h-6v-12zM19.5 5.5H14a2 2 0 0 0-2 2v11.5a1.5 1.5 0 0 1 1.5-1.5h6v-12z"/>'),
  '🧴': g('<path d="M12 4.5l1.6 4.4 4.4 1.6-4.4 1.6L12 16.5l-1.6-4.4L6 10.5l4.4-1.6L12 4.5z"/>'),
  '🎁': GIFT_ICON,
  '📦': g('<path d="M12 3.5l7.5 4.2v8.6L12 20.5l-7.5-4.2V7.7L12 3.5z"/><path d="M4.5 7.7L12 12l7.5-4.3M12 12v8.5"/>'),

  // Income Categories
  '💼': g('<rect x="4" y="8" width="16" height="11" rx="2"/><path d="M9 8V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v2M4 12.5h16"/>'),
  '🏪': g('<path d="M4 9l1.5-4.5h13L20 9v1.5a2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0 2 2 0 0 1-4 0V9z"/><path d="M5.5 12v7.5h13V12"/>'),
  '💻': g('<rect x="4.5" y="5.5" width="15" height="10" rx="1.5"/><path d="M3 18.5h18"/>'),
  '📈': g('<path d="M4 17l5.5-5.5 4 4L20 9"/><path d="M15 9h5v5"/>'),
  '↩️': g('<path d="M9 10L5 14l4 4"/><path d="M5 14h9.5a4.5 4.5 0 0 0 0-9H12"/>'),
  '💰': g('<rect x="4" y="6.5" width="16" height="12" rx="2.5"/><path d="M15 12.5h5M16.5 12.5h.01"/>'),
};
