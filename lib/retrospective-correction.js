/**
 * @fileoverview Retrospective correction mathematics - learning from prediction errors
 * @module RetrospectiveCorrection
 */

'use strict';

const { alignTo5Minutes, getTimestamp } = require('./timing-utils');
const DefaultSettings = require('./default-settings');
const { IntegralRetrospectiveCorrection } = require('./integral-retrospective-correction');

/**
 * Standard retrospective correction implementation
 * Calculates correction based on recent prediction discrepancies
 */
class StandardRetrospectiveCorrection {
  constructor(settings = {}) {
    const rcSettings = settings.retrospectiveCorrection || DefaultSettings.retrospectiveCorrection;
    this.settings = rcSettings;
  }

  /**
   * Calculate retrospective correction effect
   * @param {Array} glucoseData - Historical glucose readings
   * @param {Array} predictions - Previous predictions to compare against
   * @param {number} startTimestamp - Starting timestamp for correction
   * @returns {Array} Array of correction effects
   */
  calculateCorrection(glucoseData, predictions, startTimestamp) {
    const alignedStartTimestamp = alignTo5Minutes(startTimestamp);
    const predictionSettings = DefaultSettings.prediction;
    
    // Initialize effects array
    const effects = [];
    for (let i = 0; i < predictionSettings.length; i++) {
      effects.push({
        timestamp: alignedStartTimestamp + (i * predictionSettings.delta * 60 * 1000),
        effect: 0
      });
    }

    // Calculate recent discrepancies
    const discrepancies = this.calculateDiscrepancies(glucoseData, predictions, startTimestamp);
    
    if (discrepancies.length === 0) return effects;

    // Apply average discrepancy as correction
    const avgDiscrepancy = discrepancies.reduce((sum, d) => sum + d.discrepancy, 0) / discrepancies.length;
    
    // Apply correction for limited duration
    const correctionIntervals = Math.ceil(this.settings.correctionEffectDuration / predictionSettings.delta);
    
    for (let i = 0; i < effects.length && i < correctionIntervals; i++) {
      effects[i].effect = avgDiscrepancy;
    }

    return effects;
  }

  /**
   * Calculate discrepancies between predictions and actual glucose
   * @param {Array} glucoseData - Historical glucose readings
   * @param {Array} predictions - Previous predictions
   * @param {number} referenceTime - Reference timestamp
   * @returns {Array} Array of discrepancy values
   */
  calculateDiscrepancies(glucoseData, predictions, referenceTime) {
    const lookbackMs = this.settings.retrospectionInterval * 60 * 1000;
    const alignedReferenceTime = alignTo5Minutes(referenceTime);
    
    const discrepancies = [];

    // Find glucose readings in lookback period
    const recentGlucose = glucoseData.filter(reading => {
      const readingTime = getTimestamp(reading);
      if (!readingTime) return false;
      
      const alignedReadingTime = alignTo5Minutes(readingTime);
      return alignedReadingTime >= (alignedReferenceTime - lookbackMs) &&
             alignedReadingTime <= alignedReferenceTime;
    });

    // Compare with predictions (simplified - would need actual prediction storage)
    recentGlucose.forEach(reading => {
      const readingTime = alignTo5Minutes(getTimestamp(reading));
      const timeSinceReference = (readingTime - alignedReferenceTime) / (60 * 1000);
      
      // In a real implementation, we'd look up the prediction made for this time
      // For now, we'll use a placeholder calculation
      const predictedValue = this.getPredictionForTime(predictions, readingTime);
      
      if (predictedValue !== null) {
        discrepancies.push({
          timestamp: readingTime,
          actual: reading.sgv || reading.glucose,
          predicted: predictedValue,
          discrepancy: (reading.sgv || reading.glucose) - predictedValue,
          age: Math.abs(timeSinceReference)
        });
      }
    });

    return discrepancies;
  }

  /**
   * Get prediction value for a specific time (placeholder implementation)
   * @param {Array} predictions - Array of predictions
   * @param {number} timestamp - Target timestamp
   * @returns {number|null} Predicted value or null if not found
   */
  getPredictionForTime(predictions, timestamp) {
    // Simplified implementation - in practice would need prediction storage
    if (!predictions || predictions.length === 0) return null;
    
    // Find closest prediction
    let closest = null;
    let minDiff = Infinity;
    
    predictions.forEach(pred => {
      const diff = Math.abs(pred.timestamp - timestamp);
      if (diff < minDiff) {
        minDiff = diff;
        closest = pred;
      }
    });
    
    return closest ? (closest.glucose || closest.sgv) : null;
  }
}

// Note: IntegralRetrospectiveCorrection is now imported from separate module

/**
 * Create retrospective correction calculator based on method
 * @param {string} method - 'standard' or 'integral'
 * @param {Object} settings - Algorithm settings
 * @returns {Object} Retrospective correction calculator
 */
function createRetrospectiveCorrection(method = 'standard', settings = {}) {
  switch (method) {
    case 'integral':
      return new IntegralRetrospectiveCorrection(settings);
    case 'standard':
    default:
      return new StandardRetrospectiveCorrection(settings);
  }
}

/**
 * Calculate retrospective correction effects
 * @param {Array} glucoseData - Historical glucose readings
 * @param {Array} predictions - Previous predictions
 * @param {number} startTimestamp - Starting timestamp for correction
 * @param {Object} settings - Algorithm settings
 * @returns {Array} Array of correction effects
 */
function calculateRetrospectiveCorrection(glucoseData, predictions, startTimestamp, settings = {}) {
  const method = settings.dosing?.retrospectiveCorrection || 'standard';
  const calculator = createRetrospectiveCorrection(method, settings);
  return calculator.calculateCorrection(glucoseData, predictions, startTimestamp);
}

module.exports = {
  StandardRetrospectiveCorrection,
  IntegralRetrospectiveCorrection,
  createRetrospectiveCorrection,
  calculateRetrospectiveCorrection
};