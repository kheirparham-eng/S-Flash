/**
 * sm2.js - Clean implementation of the SuperMemo SM-2 spaced repetition
 * algorithm.
 *
 * Rating scale (1-4):
 *   1 = Again   (forgot completely)      -> quality q = 0
 *   2 = Hard    (struggled to recall)    -> quality q = 2
 *   3 = Good    (recalled with effort)   -> quality q = 3
 *   4 = Easy    (recalled effortlessly)  -> quality q = 5
 *
 * Quality < 3 resets the card to interval 1 day (relearning).
 * Quality >= 3 schedules the next review and increases the easiness factor.
 */

export class SM2 {
  constructor(options = {}) {
    this.defaultEF = options.defaultEF ?? 2.5;
    this.minEF = options.minEF ?? 1.3;
    this.masteryInterval = options.masteryInterval ?? 21; // days
  }

  /**
   * Map the UI rating (1-4) to the SM-2 quality (0-5).
   */
  mapRating(rating) {
    const map = {
      1: 0, // Again
      2: 2, // Hard
      3: 3, // Good
      4: 5  // Easy
    };
    return map[rating] ?? 3;
  }

  /**
   * Compute the next review schedule for a card given a rating.
   *
   * @param {Object} card   - vocabulary entry with interval, repetitions, ef
   * @param {number} rating - 1 (Again) | 2 (Hard) | 3 (Good) | 4 (Easy)
   * @returns {Object} updated SM-2 fields + nextReview date + dueToday flag
   */
  schedule(card, rating) {
    const q = this.mapRating(rating);

    let interval = Number(card.interval) || 0;
    let repetitions = Number(card.repetitions) || 0;
    let ef = Number(card.ef) || this.defaultEF;

    // --- SM-2 core -------------------------------------------------------
    if (q < 3) {
      // Forgot / struggled: restart learning from day 1
      interval = 1;
      repetitions = 0;
    } else {
      if (interval === 0) {
        interval = 1;
      } else if (interval === 1) {
        interval = 6;
      } else {
        interval = Math.round(interval * ef);
      }
      repetitions += 1;
    }

    // Update easiness factor
    ef = ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
    if (ef < this.minEF) {
      ef = this.minEF;
    }

    // Round EF to 2 decimals for cleanliness
    ef = Math.round(ef * 100) / 100;

    // Compute next review date
    const nextReview = new Date();
    nextReview.setDate(nextReview.getDate() + interval);
    nextReview.setHours(0, 0, 0, 0); // normalize to start of day

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    return {
      interval,
      repetitions,
      ef,
      nextReview: nextReview.toISOString(),
      dueToday: nextReview <= now,
      mastered: interval >= this.masteryInterval
    };
  }

  /**
   * Determine if a card is considered "mastered" based on its interval.
   */
  isMastered(card) {
    return (Number(card.interval) || 0) >= this.masteryInterval;
  }

  /**
   * Check whether a card is due for review today (or overdue).
   */
  isDue(card) {
    if (!card.nextReview) return true;
    const next = new Date(card.nextReview);
    next.setHours(0, 0, 0, 0);
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return next <= now;
  }
}

export const sm2 = new SM2();
