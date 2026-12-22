import { readWords, writeWords, createWord, validateWord, exportWords, importWords } from './db.js';
import { sm2 } from './sm2.js';
import { escapeHtml, formatDate, formatDue, debounce, createTagChip, showToast, setThemeAttr, loadTheme } from './ui.js';

const els = {
  wordList: document.getElementById('word-list'),
  emptyState: document.getElementById('empty-state'),
  searchInput: document.getElementById('search-input'),
  filterTag: document.getElementById('filter-tag'),
  filterMastery: document.getElementById('filter-mastery'),
  filterDue: document.getElementById('filter-due'),
  totalCount: document.getElementById('total-count'),
  dueCount: document.getElementById('due-count'),
  masteredCount: document.getElementById('mastered-count'),
  addEditModal: document.getElementById('add-edit-modal'),
  modalTitle: document.getElementById('modal-title'),
  modalForm: document.getElementById('modal-form'),
  modalCancel: document.getElementById('modal-cancel'),
  modalDelete: document.getElementById('modal-delete'),
  inputEnglish: document.getElementById('input-english'),
  inputPersian: document.getElementById('input-persian'),
  inputPronunciation: document.getElementById('input-pronunciation'),
  inputPos: document.getElementById('input-pos'),
  inputExample: document.getElementById('input-example'),
  inputTags: document.getElementById('input-tags'),
  tagsContainer: document.getElementById('tags-container'),
  btnImport: document.getElementById('btn-import'),
  btnExport: document.getElementById('btn-export'),
  themeToggle: document.getElementById('theme-toggle'),
  navLinks: document.querySelectorAll('.nav-link'),
};

let words = [];
let editingId = null;
let tagChips = [];

async function init() {
  const savedTheme = loadTheme();
  setThemeAttr(savedTheme);
  updateThemeIcon(savedTheme);
  await loadWords();
  setupNavigation();
  setupSearchAndFilters();
  setupModal();
  setupImportExport();
  setupThemeToggle();
  setupGlobalShortcuts();
  render();
}

async function loadWords() {
  words = await readWords();
  recomputeMastery();
  updateStats();
}

function recomputeMastery() {
  words.forEach((w) => {
    w.mastered = sm2.isMastered(w);
  });
}

function updateStats() {
  const total = words.length;
  const due = words.filter(sm2.isDue).length;
  const mastered = words.filter((w) => w.mastered).length;
  if (els.totalCount) els.totalCount.textContent = total;
  if (els.dueCount) els.dueCount.textContent = due;
  if (els.masteredCount) els.masteredCount.textContent = mastered;
}

function render() {
  renderWordList();
}

function renderWordList() {
  if (!els.wordList) return;
  const query = (els.searchInput.value || '').toLowerCase().trim();
  const tagFilter = els.filterTag.value;
  const masteryFilter = els.filterMastery.value;
  const dueFilter = els.filterDue.value;

  const filtered = words.filter((w) => {
    const haystack = [w.english, w.persian, w.pronunciation, w.pos, w.example, ...(w.tags || [])].join(' ').toLowerCase();
    if (query && !haystack.includes(query)) return false;
    if (tagFilter && !(w.tags || []).includes(tagFilter)) return false;
    if (masteryFilter === 'mastered' && !w.mastered) return false;
    if (masteryFilter === 'learning' && w.mastered) return false;
    if (dueFilter === 'due' && !sm2.isDue(w)) return false;
    if (dueFilter === 'notdue' && sm2.isDue(w)) return false;
    return true;
  });

  els.wordList.innerHTML = '';
  if (filtered.length === 0) {
    if (els.emptyState) els.emptyState.classList.remove('hidden');
    els.wordList.classList.add('hidden');
    return;
  }
  if (els.emptyState) els.emptyState.classList.add('hidden');
  els.wordList.classList.remove('hidden');
  populateTagFilter(words);

  filtered.forEach((w) => {
    const card = document.createElement('article');
    card.className = 'word-card';
    card.setAttribute('data-id', w.id);
    card.tabIndex = 0;
    card.role = 'button';
    card.ariaLabel = 'Review ' + escapeHtml(w.english);

    const dueText = w.nextReview ? formatDue(w.nextReview) : 'Due now';
    const dueClass = sm2.isDue(w) ? 'overdue' : '';
    const posHtml = w.pos ? '<span class="word-pos">' + escapeHtml(w.pos) + '</span>' : '';
    const pronHtml = w.pronunciation ? '<span class="word-pronunciation">[' + escapeHtml(w.pronunciation) + ']</span>' : '';
    const tagsHtml = (w.tags || []).map((t) => '<span class="badge badge-tag" style="font-size:0.7rem;padding:2px 8px;margin-top:4px;display:inline-block;">' + escapeHtml(t) + '</span>').join('');

    card.innerHTML =
      '<div class="word-main">' +
      '<div style="display:flex;align-items:center;gap:8px;">' +
      '<span class="word-english" dir="auto">' + escapeHtml(w.english) + '</span>' + pronHtml +
      '</div>' +
      '<div class="word-persian" dir="auto">' + escapeHtml(w.persian) + '</div>' +
      '<div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:6px;">' + tagsHtml + '</div>' +
      '</div>' +
      '<div class="word-meta">' +
      posHtml +
      '<div class="word-due ' + dueClass + '" title="' + formatDate(w.nextReview) + '">' + dueText + '</div>' +
      '</div>' +
      '<div class="word-actions">' +
      '<button class="btn btn-icon btn-ghost" title="Edit" aria-label="Edit ' + escapeHtml(w.english) + '" onclick="app.editWord(\'' + escapeHtml(w.id) + '\')">&#9998;</button>' +
      '<button class="btn btn-icon btn-ghost btn-danger" title="Delete" aria-label="Delete ' + escapeHtml(w.english) + '" onclick="app.deleteWord(\'' + escapeHtml(w.id) + '\', \'' + escapeHtml(w.english) + '\')">&#10006;</button>' +
      '</div>';

    card.addEventListener('click', (e) => {
      if (e.target.closest('.word-actions')) return;
      app.editWord(w.id);
    });
    els.wordList.appendChild(card);
  });
}

function populateTagFilter(allWords) {
  if (!els.filterTag) return;
  const current = els.filterTag.value;
  const tags = new Set();
  allWords.forEach((w) => (w.tags || []).forEach((t) => tags.add(t)));
  const sorted = Array.from(tags).sort();
  const existingValues = Array.from(els.filterTag.options).map((o) => o.value);
  const needed = ['', ...sorted];
  if (JSON.stringify(existingValues) === JSON.stringify(needed)) return;
  els.filterTag.innerHTML = '<option value="">All tags</option>';
  sorted.forEach((t) => {
    const o = document.createElement('option');
    o.value = t;
    o.textContent = t;
    els.filterTag.appendChild(o);
  });
  if (current && sorted.includes(current)) els.filterTag.value = current;
}

function openAddModal() {
  editingId = null;
  els.modalTitle.textContent = 'Add Word';
  els.modalDelete.classList.add('hidden');
  resetForm();
  openModal();
}

function editWord(id) {
  const w = words.find((x) => x.id === id);
  if (!w) return;
  editingId = id;
  els.modalTitle.textContent = 'Edit Word';
  els.modalDelete.classList.remove('hidden');
  els.inputEnglish.value = w.english;
  els.inputPersian.value = w.persian;
  els.inputPronunciation.value = w.pronunciation || '';
  els.inputPos.value = w.pos || '';
  els.inputExample.value = w.example || '';
  tagChips = [...(w.tags || [])];
  renderTagChips();
  openModal();
}

function openModal() {
  els.addEditModal.classList.add('open');
  els.inputEnglish.focus();
}

function closeModal() {
  els.addEditModal.classList.remove('open');
  editingId = null;
  tagChips = [];
  resetForm();
}

function resetForm() {
  els.modalForm.reset();
  els.inputEnglish.value = '';
  els.inputPersian.value = '';
  els.inputPronunciation.value = '';
  els.inputPos.value = '';
  els.inputExample.value = '';
  tagChips = [];
  renderTagChips();
}

function setupModal() {
  els.modalCancel.addEventListener('click', () => closeModal());
  els.addEditModal.addEventListener('click', (e) => {
    if (e.target === els.addEditModal) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && els.addEditModal.classList.contains('open')) closeModal();
  });
  els.inputTags.addEventListener('keydown', (e) => {
    const val = els.inputTags.value.trim();
    if (e.key === 'Enter') {
      e.preventDefault();
      if (val) addTagChip(val);
      els.inputTags.value = '';
    } else if (e.key === ',') {
      e.preventDefault();
      if (val) addTagChip(val);
      els.inputTags.value = '';
    }
  });
  els.modalForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    await saveWord();
  });
  els.modalDelete.addEventListener('click', async () => {
    if (!editingId) return;
    const word = words.find((w) => w.id === editingId);
    const confirmed = await window.sflashAPI.confirm('Delete word', 'Are you sure you want to delete "' + escapeHtml(word.english) + '"?');
    if (!confirmed) return;
    await deleteWordById(editingId, word.english);
    closeModal();
  });
}

function addTagChip(tag) {
  tag = tag.trim().toLowerCase();
  if (!tag || tagChips.includes(tag)) return;
  tagChips.push(tag);
  renderTagChips();
  els.inputTags.value = '';
}

function removeTagChip(tag) {
  tagChips = tagChips.filter((t) => t !== tag);
  renderTagChips();
}

function renderTagChips() {
  els.tagsContainer.innerHTML = '';
  tagChips.forEach((t) => {
    els.tagsContainer.appendChild(createTagChip(t, (removed) => removeTagChip(removed)));
  });
}

async function saveWord() {
  const english = els.inputEnglish.value.trim();
  const persian = els.inputPersian.value.trim();
  const pronunciation = els.inputPronunciation.value.trim();
  const pos = els.inputPos.value.trim();
  const example = els.inputExample.value.trim();
  const candidate = createWord({ id: editingId, english, persian, pronunciation, pos, example, tags: [...tagChips] });
  const validation = validateWord(candidate);
  if (!validation.valid) {
    showToast(validation.errors.join(', '), 'error');
    return;
  }
  candidate.updatedAt = new Date().toISOString();
  if (!editingId) {
    candidate.createdAt = new Date().toISOString();
    words.push(candidate);
  } else {
    const idx = words.findIndex((w) => w.id === editingId);
    if (idx >= 0) {
      candidate.interval = words[idx].interval;
      candidate.repetitions = words[idx].repetitions;
      candidate.ef = words[idx].ef;
      candidate.nextReview = words[idx].nextReview;
      candidate.reviewsCount = words[idx].reviewsCount;
      candidate.mastered = words[idx].mastered;
      words[idx] = candidate;
    }
  }
  const result = await writeWords(words);
  if (result.ok) {
    showToast(editingId ? 'Word saved' : 'Word added', 'success');
    recomputeMastery();
    updateStats();
    render();
    closeModal();
  } else {
    showToast('Failed to save: ' + (result.error || 'unknown error'), 'error');
  }
}

app.deleteWord = async function (id, english) {
  const confirmed = await window.sflashAPI.confirm('Delete word', 'Are you sure you want to delete "' + escapeHtml(english) + '"?');
  if (!confirmed) return;
  await deleteWordById(id, english);
};
app.editWord = function (id) { editWord(id); };

async function deleteWordById(id, english) {
  words = words.filter((w) => w.id !== id);
  const result = await writeWords(words);
  if (result.ok) {
    showToast('Deleted "' + escapeHtml(english) + '"', 'success');
    recomputeMastery();
    updateStats();
    render();
    if (window.reviewApp) window.reviewApp.refresh();
  } else {
    showToast('Failed to delete: ' + (result.error || 'unknown error'), 'error');
  }
}

function setupSearchAndFilters() {
  const debouncedRender = debounce(() => render(), 150);
  els.searchInput.addEventListener('input', debouncedRender);
  els.filterTag.addEventListener('change', debouncedRender);
  els.filterMastery.addEventListener('change', debouncedRender);
  els.filterDue.addEventListener('change', debouncedRender);
}

async function setupImportExport() {
  els.btnExport.addEventListener('click', async () => {
    const result = await exportWords(words);
    if (result.canceled) return;
    if (result.ok) showToast('Exported successfully', 'success');
    else showToast('Export failed: ' + (result.error || 'unknown error'), 'error');
  });
  els.btnImport.addEventListener('click', async () => {
    const result = await importWords();
    if (result.canceled) return;
    if (!result.ok) { showToast('Import failed: ' + (result.error || 'unknown error'), 'error'); return; }
    if (!result.words || !Array.isArray(result.words)) { showToast('Invalid import file', 'error'); return; }
    const confirmed = await window.sflashAPI.confirm('Import words', 'Import ' + result.words.length + ' word(s)? This will replace your current list.');
    if (!confirmed) return;
    words = result.words.map((w, i) => ({
      ...w, id: w.id || (Date.now() + '-' + i),
      tags: Array.isArray(w.tags) ? w.tags : [],
      interval: w.interval ?? 0, repetitions: w.repetitions ?? 0, ef: w.ef ?? 2.5,
      nextReview: w.nextReview || new Date().toISOString(),
      reviewsCount: w.reviewsCount ?? 0, mastered: sm2.isMastered(w)
    }));
    const writeResult = await writeWords(words);
    if (writeResult.ok) {
      showToast('Imported ' + words.length + ' word(s)', 'success');
      recomputeMastery(); updateStats(); render();
      if (window.reviewApp) window.reviewApp.refresh();
    } else {
      showToast('Import failed: ' + (writeResult.error || 'unknown error'), 'error');
    }
  });
}

function setupNavigation() {
  els.navLinks.forEach((link) => {
    link.addEventListener('click', (e) => {
      const target = link.dataset.view;
      if (!target) return;
      e.preventDefault();
      switchView(target);
    });
  });
}

function switchView(viewName) {
  els.navLinks.forEach((l) => l.classList.toggle('active', l.dataset.view === viewName));
  document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  const target = document.getElementById('view-' + viewName);
  if (target) target.classList.add('active');
  if (viewName === 'review') {
    if (window.reviewApp) window.reviewApp.refresh();
  } else if (viewName === 'words') {
    render();
  }
}
window.switchView = switchView;
window.app = {
  addWord: openAddModal,
  editWord: app.editWord,
  deleteWord: app.deleteWord
};

function setupThemeToggle() {
  els.themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    setThemeAttr(next);
    updateThemeIcon(next);
  });
}

function updateThemeIcon(theme) {
  const icon = els.themeToggle.querySelector('.theme-icon');
  if (icon) icon.textContent = theme === 'dark' ? '\u{1F319}' : '\u{2600}';
}

function setupGlobalShortcuts() {
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
    if (e.key === 'n' || e.key === 'N') {
      if (document.getElementById('view-words').classList.contains('active')) openAddModal();
    }
    if (e.key === 'r' || e.key === 'R') switchView('review');
  });
}

init();
