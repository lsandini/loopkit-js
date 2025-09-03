/**
 * @fileoverview Timing utilities for consistent timestamp handling
 * @module TimingUtils
 */

'use strict';

const FIVE_MINUTES_MS = 5 * 60 * 1000;

/**
 * Align timestamp to 5-minute boundary
 * @param {number} timestamp - Unix timestamp in ms
 * @returns {number} Aligned timestamp
 */
function alignTo5Minutes(timestamp) {
  return Math.floor(timestamp / FIVE_MINUTES_MS) * FIVE_MINUTES_MS;
}

/**
 * Get timestamp from various object formats
 * @param {Object} obj - Object with date/mills/timestamp
 * @returns {number|null} Unix timestamp in ms or null if not found
 */
function getTimestamp(obj) {
  return obj.date || obj.mills || obj.timestamp || 
         (obj.created_at ? new Date(obj.created_at).getTime() : null);
}

/**
 * Convert minutes to milliseconds
 * @param {number} minutes - Minutes to convert
 * @returns {number} Milliseconds
 */
function minutesToMs(minutes) {
  return minutes * 60 * 1000;
}

/**
 * Convert milliseconds to minutes
 * @param {number} milliseconds - Milliseconds to convert
 * @returns {number} Minutes
 */
function msToMinutes(milliseconds) {
  return milliseconds / (60 * 1000);
}

/**
 * Check if a timestamp is within a given time window
 * @param {number} timestamp - Timestamp to check
 * @param {number} referenceTime - Reference time
 * @param {number} windowMinutes - Time window in minutes
 * @returns {boolean} True if timestamp is within window
 */
function isWithinTimeWindow(timestamp, referenceTime, windowMinutes) {
  const windowMs = minutesToMs(windowMinutes);
  return Math.abs(timestamp - referenceTime) <= windowMs;
}

module.exports = {
  alignTo5Minutes,
  getTimestamp,
  minutesToMs,
  msToMinutes,
  isWithinTimeWindow,
  FIVE_MINUTES_MS
};