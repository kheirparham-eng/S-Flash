import { readWords, writeWords } from './db.js';
import { sm2 } from './sm2.js';
import { escapeHtml, formatDate, showToast } from './ui.js';

const els = {
  reviewView: document.getElementById('view-review'),
  reviewCardWrapper: document.getElementById('review-card-wrapper'),
  reviewCard: document.getElementById('review-card'),
  reviewWord: document.getElementById('review-word'),
  reviewPronunciation: document.getElementById('review-pronunciation'),
  reviewPos: document.getElementById('review-pos'),
  reviewMeaning: document.getElementById('review-meaning'),
  reviewExample: document.getElementById('review-example'),
  reviewHint: document.getElementById('review-hint'),
  reviewCounter: document.getElementById('review-counter'),
  ratingRow: document.getElementById('rating-row'),
  btnAgain: document.getElementById('btn-again'),
  btnHard: document.getElementById('btn-hard'),
  btnGood: document.getElementById('btn-good'),
  btnEasy: document.getElementById('btn-easy'),
  progressFill: document.getElementById('progress-fill'),
  progressStatDue: document.getElementById('progress-stat-due'),
  progressStatReviewed: document.getElementById('progress-stat-reviewed'),
  progressStatMastered: document.getElementById('progress-stat-mastered'),
  reviewComplete: document.getElementById('review-complete'),
};

let allWords = [];
let dueCards = [];
let currentIndex = 0;
let reviewedToday = 0;
let isFlipped = false;
let currentCard = null;

async function refresh() {
  allWords = await readWords();
  recomputeMastery(allWords);
  dueCards = allWords.filter(sm2.isDue).sort((a, b) => new Date(a.nextReview || 0) - new Date(b.nextReview || 0));
  currentIndex = 0;
  reviewedToday = allWords.filter((w) => w.lastReviewed && isSameDay(w.lastReviewed, new Date())).length;
  renderProgress();
  showCard();
}

function recomputeMastery(list) { list.forEach((w) => { w.mastered = sm2.isMastered(w); }); }
function isSameDay(d1, d2) { const a = new Date(d1); a.setHours(0,0,0,0); const b = new Date(d2); b.setHours(0,0,0,0); return a.getTime() === b.getTime(); }

function showCard() {
  if (dueCards.length === 0 || currentIndex >= dueCards.length) { showComplete(); return; }
  currentCard = dueCards[currentIndex];
  isFlipped = false;
  els.reviewCard.classList.remove('flipped');
  els.reviewWord.textContent = currentCard.english;
  els.reviewWord.dir = detectDir(currentCard.english) ? 'rtl' : 'ltr';
  els.reviewPronunciation.textContent = currentCard.pronunciation ? '[' + currentCard.pronunciation + ']' : '';
  els.reviewPronunciation.style.display = currentCard.pronunciation ? 'block' : 'none';
  els.reviewPos.textContent = currentCard.pos ? currentCard.pos.toUpperCase() : '';
  els.reviewPos.style.display = currentCard.pos ? 'block' : 'none';
  els.reviewMeaning.textContent = currentCard.persian;
  els.reviewMeaning.dir = detectDir(currentCard.persian) ? 'rtl' : 'ltr';
  els.reviewExample.textContent = currentCard.example ? '"' + currentCard.example + '"' : '';
  els.reviewExample.style.display = currentCard.example ? 'block' : 'none';
  els.reviewHint.textContent = 'Space to flip  \u2022  1-4 to rate';
  updateCounter();
  updateRatingButtonsState();
}

function updateCounter() {
  const remaining = dueCards.length - currentIndex;
  const totalDue = dueCards.length;
  if (els.reviewCounter) els.reviewCounter.textContent = remaining > 0 ? remaining + ' of ' + totalDue + ' due' : 'All reviewed';
}

function updateRatingButtonsState() {
  if (isFlipped) els.ratingRow.classList.add('active'); else els.ratingRow.classList.remove('active');
}

function showComplete() {
  els.reviewCardWrapper.style.display = 'none';
  els.ratingRow.style.display = 'none';
  els.reviewComplete.classList.remove('hidden');
  renderProgress();
}

function flipCard() {
  if (dueCards.length === 0 || currentIndex >= dueCards.length) return;
  isFlipped = !isFlipped;
  if (isFlipped) els.reviewCard.classList.add('flipped'); else els.reviewCard.classList.remove('flipped');
  updateRatingButtonsState();
}

async function handleRating(rating) {
  if (!currentCard) return;
  const schedule = sm2.schedule(currentCard, rating);
  const masterIdx = allWords.findIndex((w) => w.id === currentCard.id);
  if (masterIdx >= 0) {
    allWords[masterIdx].interval = schedule.interval;
    allWords[masterIdx].repetitions = schedule.repetitions;
    allWords[masterIdx].ef = schedule.ef;
    allWords[masterIdx].nextReview = schedule.nextReview;
    allWords[masterIdx].lastReviewed = new Date().toISOString();
    allWords[masterIdx].reviewsCount = (allWords[masterIdx].reviewsCount || 0) + 1;
    allWords[masterIdx].mastered = schedule.mastered;
  }
  const result = await writeWords(allWords);
  if (!result.ok) { showToast('Failed to save review: ' + (result.error || 'unknown error'), 'error'); return; }
  reviewedToday++;
  currentIndex++;
  renderProgress();
  showCard();
}

function renderProgress() {
  const totalDue = dueCards.length;
  const reviewed = reviewedToday;
  const mastered = allWords.filter((w) => w.mastered).length;
  let pct = totalDue > 0 ? Math.round((reviewed / totalDue) * 100) : 0;
  if (els.progressFill) els.progressFill.style.width = pct + '%';
  if (els.progressStatDue) els.progressStatDue.textContent = totalDue;
  if (els.progressStatReviewed) els.progressStatReviewed.textContent = reviewed;
  if (els.progressStatMastered) els.progressStatMastered.textContent = mastered;
}

function detectDir(text) {
  if (!text) return false;
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
}

function setupKeyboard() {
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
    if (!els.reviewView || !els.reviewView.classList.contains('active')) return;
    if (dueCards.length === 0 || currentIndex >= dueCards.length) return;
    if (e.code === 'Space') { e.preventDefault(); flipCard(); }
    if (e.key === '1') { e.preventDefault(); handleRating(1); }
    if (e.key === '2') { e.preventDefault(); handleRating(2); }
    if (e.key === '3') { e.preventDefault(); handleRating(3); }
    if (e.key === '4') { e.preventDefault(); handleRating(4); }
  });
  els.reviewCard.addEventListener('click', () => flipCard());
}

function setupRatingButtons() {
  els.btnAgain.addEventListener('click', () => handleRating(1));
  els.btnHard.addEventListener('click', () => handleRating(2));
  els.btnGood.addEventListener('click', () => handleRating(3));
  els.btnEasy.addEventListener('click', () => handleRating(4));
}

const reviewApp = {
  refresh,
  setup: () => { setupKeyboard(); setupRatingButtons(); }
};
window.reviewApp = reviewApp;
export default reviewApp;
