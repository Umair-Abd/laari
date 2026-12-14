// Minimalist thin-line inline SVG icons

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
