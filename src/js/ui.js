/**
 * ui.js - Small DOM helpers used across the app.
 */

/**
 * Escape HTML to prevent XSS when rendering user-provided text.
 */
export function escapeHtml(text) {
  if (text == null) return '';
  const div = document.createElement('div');
  div.textContent = String(text);
  return div.innerHTML;
}

/**
 * Format an ISO date string into a short human string (e.g. "Jan 12", "Today", "Yesterday").
 */
export function formatDate(isoString) {
  if (!isoString) return '-';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return '-';

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const target = new Date(d);
  target.setHours(0, 0, 0, 0);

  if (target.getTime() === today.getTime()) return 'Today';
  if (target.getTime() === yesterday.getTime()) return 'Yesterday';

  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/**
 * Format a relative due string (e.g. "in 3 days", "overdue 2 days").
 */
export function formatDue(isoString) {
  if (!isoString) return 'Due now';
  const next = new Date(isoString);
  next.setHours(0, 0, 0, 0);
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const diffDays = (next - now) / (1000 * 60 * 60 * 24);

  if (diffDays < 0) return `Overdue ${Math.abs(Math.round(diffDays))} day(s)`;
  if (diffDays === 0) return 'Due today';
  if (diffDays === 1) return 'Due tomorrow';
  return `In ${Math.round(diffDays)} days`;
}

/**
 * Debounce a function.
 */
export function debounce(func, wait) {
  let timeout;
  return function (...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}

/**
 * Render a tag chip element with an optional remove button.
 */
export function createTagChip(tag, onRemove) {
  const chip = document.createElement('span');
  chip.className = 'badge badge-tag';
  chip.textContent = tag;
  if (onRemove) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-icon';
    btn.title = 'Remove tag';
    btn.innerHTML = '&times;';
    btn.style.padding = '0';
    btn.style.fontSize = '0.9rem';
    btn.style.lineHeight = '1';
    btn.onclick = (e) => {
      e.stopPropagation();
      onRemove(tag);
    };
    chip.style.display = 'inline-flex';
    chip.style.alignItems = 'center';
    chip.style.gap = '4px';
    chip.appendChild(btn);
  }
  return chip;
}

/**
 * Show a transient toast notification.
 */
export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container') || createToastContainer();
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  // Animate in
  requestAnimationFrame(() => {
    toast.classList.add('show');
  });

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 220);
  }, 3000);
}

function createToastContainer() {
  const container = document.createElement('div');
  container.id = 'toast-container';
  container.style.position = 'fixed';
  container.style.bottom = '2rem';
  container.style.right = '2rem';
  container.style.zIndex = '200';
  container.style.display = 'flex';
  container.style.flexDirection = 'column';
  container.style.gap = '0.5rem';
  document.body.appendChild(container);
  return container;
}

/**
 * Persist theme preference and apply data-theme attribute.
 */
export function setThemeAttr(value) {
  document.documentElement.setAttribute('data-theme', value);
  localStorage.setItem('sflash-theme', value);
}

/**
 * Load persisted theme preference (default: 'dark').
 */
export function loadTheme() {
  return localStorage.getItem('sflash-theme') || 'dark';
}
