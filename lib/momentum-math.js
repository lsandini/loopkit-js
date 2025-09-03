/**
 * @fileoverview Momentum mathematics - glucose trend effects
 * @module MomentumMath
 */

'use strict';

const { alignTo5Minutes, getTimestamp } = require('./timing-utils');
const DefaultSettings = require('./default-settings');

/**
 * Check if glucose samples are continuous (no gaps > 5 minutes)
 * @param {Array} samples - Array of glucose samples
 * @returns {boolean} True if continuous
 */
function isContinuous(samples) {
  if (samples.length < 2) return false;
  
  const intervalMs = 5 * 60 * 1000; // 5 minutes
  
  for (let i = 1; i < samples.length; i++) {
    const time1 = getTimestamp(samples[i-1]);
    const time2 = getTimestamp(samples[i]);
    
    if (!time1 || !time2) return false;
    
    const alignedTime1 = alignTo5Minutes(time1);
    const alignedTime2 = alignTo5Minutes(time2);
    const gap = Math.abs(alignedTime2 - alignedTime1);
    
    if (gap > intervalMs * 1.5) { // Allow 50% tolerance
      return false;
    }
  }
  
  return true;
}

/**
 * Calculate linear regression slope
 * @param {Array} points - Array of {x, y} points
 * @returns {number} Slope
 */
function linearRegression(points) {
  const n = points.length;
  if (n < 2) return 0;
  
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
  
  for (const point of points) {
    sumX += point.x;
    sumY += point.y;
    sumXY += point.x * point.y;
    sumX2 += point.x * point.x;
  }
  
  const denominator = (n * sumX2 - sumX * sumX);
  if (Math.abs(denominator) < 0.0001) return 0;
  
  const slope = (n * sumXY - sumX * sumY) / denominator;
  return isFinite(slope) ? slope : 0;
}

/**
 * Calculate glucose velocity from recent samples
 * @param {Array} samples - Recent glucose samples
 * @param {Object} settings - Algorithm settings
 * @returns {number} Glucose velocity in mg/dL/min
 */
function calculateGlucoseVelocity(samples, settings = {}) {
  const momentumSettings = settings.momentum || DefaultSettings.momentum;
  
  if (samples.length < 3) return 0;
  if (!isContinuous(samples)) return 0;
  
  // Sort by time (oldest first)
  samples.sort((a, b) => getTimestamp(a) - getTimestamp(b));
  
  const firstTime = alignTo5Minutes(getTimestamp(samples[0]));
  
  // Create points for linear regression
  const points = samples.map(sample => {
    const sampleTime = getTimestamp(sample);
    const alignedSampleTime = alignTo5Minutes(sampleTime);
    return {
      x: (alignedSampleTime - firstTime) / 1000, // seconds since first
      y: sample.sgv || sample.glucose // mg/dL
    };
  });
  
  // Calculate slope (mg/dL per second)
  const slope = linearRegression(points);
  
  // Convert to mg/dL per minute and apply velocity limit
  const velocityPerMin = slope * 60;
  const maxVelocity = momentumSettings.velocityMaximum;
  
  return Math.sign(velocityPerMin) * Math.min(Math.abs(velocityPerMin), maxVelocity);
}

/**
 * Calculate momentum effects from glucose trend
 * @param {Array} glucoseData - Array of glucose readings
 * @param {number} startTimestamp - Starting timestamp for effects
 * @param {Object} settings - Algorithm settings
 * @returns {Array} Array of momentum effects over time
 */
function calculateMomentumEffect(glucoseData, startTimestamp, settings = {}) {
  const alignedStartTimestamp = alignTo5Minutes(startTimestamp);
  const momentumSettings = settings.momentum || DefaultSettings.momentum;
  const predictionSettings = settings.prediction || DefaultSettings.prediction;
  
  // Initialize effects array
  const effects = [];
  for (let i = 0; i < predictionSettings.length; i++) {
    effects.push({
      timestamp: alignedStartTimestamp + (i * predictionSettings.delta * 60 * 1000),
      effect: 0
    });
  }
  
  // Get recent glucose readings for momentum calculation
  const dataIntervalMs = momentumSettings.dataInterval * 60 * 1000;
  const recentReadings = glucoseData.filter(reading => {
    const readingTime = getTimestamp(reading);
    if (!readingTime) return false;
    
    const alignedReadingTime = alignTo5Minutes(readingTime);
    return alignedReadingTime >= (alignedStartTimestamp - dataIntervalMs) && 
           alignedReadingTime <= alignedStartTimestamp;
  });
  
  // Calculate glucose velocity
  const velocity = calculateGlucoseVelocity(recentReadings, settings);
  
  if (velocity === 0) return effects;
  
  // Apply momentum effects (linear projection for limited duration)
  const momentumDurationIntervals = Math.ceil(momentumSettings.duration / predictionSettings.delta);
  
  for (let i = 0; i < effects.length && i < momentumDurationIntervals; i++) {
    const minutesFromNow = (i + 1) * predictionSettings.delta;
    const totalEffect = velocity * minutesFromNow;
    
    // Deviation is the change from previous interval
    const previousMinutes = i * predictionSettings.delta;
    const previousEffect = velocity * previousMinutes;
    
    effects[i].effect = totalEffect - previousEffect;
  }
  
  return effects;
}

/**
 * Get recent glucose samples for momentum calculation
 * @param {Array} glucoseData - All glucose data
 * @param {number} currentTime - Current timestamp
 * @param {Object} settings - Algorithm settings
 * @returns {Array} Recent glucose samples
 */
function getRecentGlucoseSamples(glucoseData, currentTime, settings = {}) {
  const momentumSettings = settings.momentum || DefaultSettings.momentum;
  const alignedCurrentTime = alignTo5Minutes(currentTime);
  const dataIntervalMs = momentumSettings.dataInterval * 60 * 1000;
  
  return glucoseData.filter(reading => {
    const readingTime = getTimestamp(reading);
    if (!readingTime) return false;
    
    const alignedReadingTime = alignTo5Minutes(readingTime);
    return alignedReadingTime >= (alignedCurrentTime - dataIntervalMs) && 
           alignedReadingTime <= alignedCurrentTime;
  }).sort((a, b) => getTimestamp(a) - getTimestamp(b));
}

module.exports = {
  isContinuous,
  linearRegression,
  calculateGlucoseVelocity,
  calculateMomentumEffect,
  getRecentGlucoseSamples
};