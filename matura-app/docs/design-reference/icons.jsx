// Minimal icon set, all 20×20, stroke-based. One style across the app.
const Icon = {
  list: (p={}) => <svg width="20" height="20" viewBox="0 0 20 20" fill="none" {...p}><path d="M6 5h10M6 10h10M6 15h10M3 5h.01M3 10h.01M3 15h.01" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>,
  camera: (p={}) => <svg width="20" height="20" viewBox="0 0 20 20" fill="none" {...p}><path d="M4 7h2l1.5-2h5L14 7h2a1.5 1.5 0 011.5 1.5v6A1.5 1.5 0 0116 16H4a1.5 1.5 0 01-1.5-1.5v-6A1.5 1.5 0 014 7z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/><circle cx="10" cy="11" r="2.5" stroke="currentColor" strokeWidth="1.6"/></svg>,
  chart: (p={}) => <svg width="20" height="20" viewBox="0 0 20 20" fill="none" {...p}><path d="M3 17V9M8 17V5M13 17v-6M18 17v-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>,
  user: (p={}) => <svg width="20" height="20" viewBox="0 0 20 20" fill="none" {...p}><circle cx="10" cy="7" r="3" stroke="currentColor" strokeWidth="1.6"/><path d="M4 17c1-3 3.5-4.5 6-4.5s5 1.5 6 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>,
  grid: (p={}) => <svg width="20" height="20" viewBox="0 0 20 20" fill="none" {...p}><rect x="3" y="3" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.6"/><rect x="11" y="3" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.6"/><rect x="3" y="11" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.6"/><rect x="11" y="11" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.6"/></svg>,
  search: (p={}) => <svg width="20" height="20" viewBox="0 0 20 20" fill="none" {...p}><circle cx="9" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.6"/><path d="M13.5 13.5L17 17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>,
  filter: (p={}) => <svg width="20" height="20" viewBox="0 0 20 20" fill="none" {...p}><path d="M3 5h14M6 10h8M9 15h2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>,
  check: (p={}) => <svg width="20" height="20" viewBox="0 0 20 20" fill="none" {...p}><path d="M4 10l4 4 8-9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  arrow: (p={}) => <svg width="20" height="20" viewBox="0 0 20 20" fill="none" {...p}><path d="M4 10h12M12 6l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  back: (p={}) => <svg width="20" height="20" viewBox="0 0 20 20" fill="none" {...p}><path d="M16 10H4M8 6l-4 4 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  chevR: (p={}) => <svg width="16" height="16" viewBox="0 0 16 16" fill="none" {...p}><path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  chevD: (p={}) => <svg width="16" height="16" viewBox="0 0 16 16" fill="none" {...p}><path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  close: (p={}) => <svg width="20" height="20" viewBox="0 0 20 20" fill="none" {...p}><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>,
  plus: (p={}) => <svg width="20" height="20" viewBox="0 0 20 20" fill="none" {...p}><path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>,
  sparkle: (p={}) => <svg width="20" height="20" viewBox="0 0 20 20" fill="none" {...p}><path d="M10 3l1.5 4L16 8.5 11.5 10 10 14l-1.5-4L4 8.5 8.5 7z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" fill="currentColor" fillOpacity="0.12"/></svg>,
  fire: (p={}) => <svg width="20" height="20" viewBox="0 0 20 20" fill="none" {...p}><path d="M10 2c1 3 3 4 3 7a3 3 0 11-6 0c0-1 .5-2 1-2.5C7 9 6 11 6 13a4 4 0 008 0c0-4-2.5-7-4-11z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" fill="currentColor" fillOpacity="0.12"/></svg>,
  pdf: (p={}) => <svg width="20" height="20" viewBox="0 0 20 20" fill="none" {...p}><path d="M5 3h7l3 3v11H5V3z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/><path d="M12 3v3h3" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/><path d="M7 11h6M7 14h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>,
  book: (p={}) => <svg width="20" height="20" viewBox="0 0 20 20" fill="none" {...p}><path d="M4 4h5a3 3 0 013 3v9a3 3 0 00-3-3H4V4zM16 4h-5a3 3 0 00-3 3v9a3 3 0 013-3h5V4z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/></svg>,
  spark: (p={}) => <svg width="14" height="14" viewBox="0 0 14 14" fill="none" {...p}><path d="M7 1l1.2 3.5L12 6l-3.8 1.5L7 11 5.8 7.5 2 6l3.8-1.5z" fill="currentColor"/></svg>,
  trend: (p={}) => <svg width="16" height="16" viewBox="0 0 16 16" fill="none" {...p}><path d="M2 12l4-4 3 3 5-6M10 5h3v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>,
  target: (p={}) => <svg width="20" height="20" viewBox="0 0 20 20" fill="none" {...p}><circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.6"/><circle cx="10" cy="10" r="3.5" stroke="currentColor" strokeWidth="1.6"/><circle cx="10" cy="10" r="1" fill="currentColor"/></svg>,
};

window.Icon = Icon;

Object.assign(window, { Icon });
