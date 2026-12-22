/**
 * db.js - Data access layer for S-Flash.
 *
 * All calls go through the preload-exposed `window.sflashAPI`, which talks
 * to the Electron main process (secure IPC). The renderer never touches
 * Node.js or the filesystem directly.
 */

const API = window.sflashAPI || {};

/**
 * Shape of a single vocabulary entry.
 * {
 *   id: string,
 *   english: string,
 *   persian: string,
 *   pronunciation?: string,   // IPA or phonetic
 *   pos?: string,             // part of speech (noun, verb, ...)
 *   example?: string,         // example sentence
 *   tags: string[],           // categories / custom tags
 *   createdAt: string,        // ISO timestamp
 *   updatedAt: string,        // ISO timestamp
 *
 *   // SM-2 spaced repetition fields
 *   interval: number,         // days until next review
 *   repetitions: number,      // consecutive successful reviews
 *   ef: number,               // easiness factor (default 2.5)
 *   nextReview: string,       // ISO timestamp of next due date
 *   lastReviewed?: string,    // ISO timestamp of most recent review
 *   reviewsCount: number,     // total times reviewed
 *   mastered: boolean         // derived: interval >= 21 days
 * }
 */

/**
 * Read all vocabulary entries from local storage.
 * @returns {Promise<Array>}
 */
export async function readWords() {
  try {
    const words = await API.readDb();
    return Array.isArray(words) ? words : [];
  } catch (err) {
    console.error('readWords failed', err);
    return [];
  }
}

/**
 * Persist the full vocabulary array to disk.
 * @param {Array} words
 * @returns {Promise<{ok: boolean, error?: string}>}
 */
export async function writeWords(words) {
  try {
    return await API.writeDb(words);
  } catch (err) {
    console.error('writeWords failed', err);
    return { ok: false, error: err.message };
  }
}

/**
 * Export the vocabulary array to a user-chosen JSON file.
 * @param {Array} words
 * @returns {Promise<{ok: boolean, canceled?: boolean, path?: string, error?: string}>}
 */
export async function exportWords(words) {
  try {
    return await API.exportDb(words);
  } catch (err) {
    console.error('exportWords failed', err);
    return { ok: false, error: err.message };
  }
}

/**
 * Open a file picker and return the imported word array.
 * @returns {Promise<{ok: boolean, canceled?: boolean, words?: Array, error?: string}>}
 */
export async function importWords() {
  try {
    return await API.importDb();
  } catch (err) {
    console.error('importWords failed', err);
    return { ok: false, error: err.message };
  }
}

/**
 * Create a brand-new vocabulary entry with default SM-2 values.
 * @param {Object} fields
 * @returns {Object}
 */
export function createWord(fields = {}) {
  const now = new Date().toISOString();
  const id = fields.id || crypto.randomUUID?.() || `${now}-${Math.random().toString(36).slice(2, 9)}`;

  return {
    id,
    english: fields.english || '',
    persian: fields.persian || '',
    pronunciation: fields.pronunciation || '',
    pos: fields.pos || '',
    example: fields.example || '',
    tags: Array.isArray(fields.tags) ? fields.tags : [],
    createdAt: now,
    updatedAt: now,

    interval: 0,
    repetitions: 0,
    ef: 2.5,
    nextReview: now,       // due immediately for first review
    lastReviewed: null,
    reviewsCount: 0,
    mastered: false
  };
}

/**
 * Validate a word object's required fields.
 * @returns {Object} { valid: boolean, errors: string[] }
 */
export function validateWord(word) {
  const errors = [];
  if (!word.english || !word.english.trim()) {
    errors.push('English word is required');
  }
  if (!word.persian || !word.persian.trim()) {
    errors.push('Persian meaning is required');
  }
  return { valid: errors.length === 0, errors };
}
