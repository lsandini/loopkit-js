/**
 * @fileoverview Integral Retrospective Correction (PID Controller Implementation)
 * @module IntegralRetrospectiveCorrection
 * 
 * Faithful JavaScript port of Swift's IntegralRetrospectiveCorrection.swift
 * Implements a PID controller for glucose prediction errors with hardcoded parameters
 */

'use strict';

const { alignTo5Minutes } = require('./timing-utils');
const DefaultSettings = require('./default-settings');

/**
 * Integral Retrospective Correction Class
 * Maintains state for PID controller between calculations
 */
class IntegralRetrospectiveCorrection {
  constructor(settings = {}) {
    const ircSettings = settings.integralRetrospectiveCorrection || DefaultSettings.integralRetrospectiveCorrection;
    
    // PID gains and time constants
    this.CURRENT_DISCREPANCY_GAIN = ircSettings.currentDiscrepancyGain;
    this.PERSISTENT_DISCREPANCY_GAIN = ircSettings.persistentDiscrepancyGain;
    this.CORRECTION_TIME_CONSTANT = ircSettings.correctionTimeConstant;
    this.DIFFERENTIAL_GAIN = ircSettings.differentialGain;
    this.DELTA = 5.0; // Fixed 5-minute intervals
    this.MAXIMUM_CORRECTION_EFFECT_DURATION = ircSettings.maximumCorrectionEffectDuration;
    
    // Timing parameters
    this.RETROSPECTION_INTERVAL = ircSettings.retrospectionInterval;
    this.RECENCY_INTERVAL = ircSettings.recencyInterval;
    this.MINIMUM_DISCREPANCY_THRESHOLD = ircSettings.minimumDiscrepancyThreshold;
    
    // Computed parameters
    this.INTEGRAL_FORGET = Math.exp(-this.DELTA / this.CORRECTION_TIME_CONSTANT);
    this.INTEGRAL_GAIN = ((1 - this.INTEGRAL_FORGET) / this.INTEGRAL_FORGET) * 
                         (this.PERSISTENT_DISCREPANCY_GAIN - this.CURRENT_DISCREPANCY_GAIN);
    this.PROPORTIONAL_GAIN = this.CURRENT_DISCREPANCY_GAIN - this.INTEGRAL_GAIN;
    
    // State variables
    this.integralState = 0.0;
    this.lastDiscrepancyValue = null;
    this.recentDiscrepancyValues = [];
  }

  /**
   * Reset IRC state - call when starting new session or after data gaps
   */
  resetIntegralState() {
    this.integralState = 0.0;
    this.lastDiscrepancyValue = null;
    this.recentDiscrepancyValues = [];
  }

  /**
   * Calculate integral retrospective correction effect
   * @param {Array} discrepancyHistory - Array of discrepancy objects with {timestamp, value}
   * @param {number} currentTime - Current timestamp in milliseconds
   * @param {number} insulinSensitivity - ISF in mg/dL/U
   * @param {number} basalRate - Current basal rate in U/hr
   * @param {Object} correctionRange - {lower, upper} in mg/dL
   * @param {number} currentGlucose - Most recent glucose value in mg/dL
   * @param {number} standardEffectDuration - Standard RC effect duration in minutes
   * @returns {Array} Array of {timestamp, effect} glucose effects
   */
  calculateCorrection(
    discrepancyHistory, 
    currentTime, 
    insulinSensitivity, 
    basalRate, 
    correctionRange, 
    currentGlucose,
    standardEffectDuration = 60
  ) {
    
    // Check if we have recent discrepancy data
    if (!discrepancyHistory || discrepancyHistory.length === 0) {
      return [];
    }
    
    const currentDiscrepancy = discrepancyHistory[discrepancyHistory.length - 1];
    const timeSinceDiscrepancy = (currentTime - currentDiscrepancy.timestamp) / (60 * 1000);
    
    if (timeSinceDiscrepancy > this.RECENCY_INTERVAL) {
      return [];
    }
    
    const currentDiscrepancyValue = currentDiscrepancy.value;
    
    // Default to standard RC behavior initially
    let scaledCorrection = currentDiscrepancyValue;
    let integralCorrectionEffectDuration = standardEffectDuration;
    let ircStatus = 'defaulted to standard RC';
    
    // Calculate integral retrospective correction if past discrepancies are available
    if (discrepancyHistory.length > 1) {
      // Get retrospective discrepancies (contiguous same-sign values)
      const retrospectiveDiscrepancies = this.getRetrospectiveDiscrepancies(
        discrepancyHistory, 
        currentTime
      );
      
      if (retrospectiveDiscrepancies.length > 1) {
        // Update integral state with recent discrepancies
        this.updateIntegralState(retrospectiveDiscrepancies);
        
        // Calculate PID terms
        const proportionalTerm = this.PROPORTIONAL_GAIN * currentDiscrepancyValue;
        const integralTerm = this.INTEGRAL_GAIN * this.integralState;
        
        // Calculate differential term
        let differentialTerm = 0;
        if (this.lastDiscrepancyValue !== null && retrospectiveDiscrepancies.length >= 2) {
          const recentDiscrepancy = retrospectiveDiscrepancies[retrospectiveDiscrepancies.length - 2];
          const timeDiff = (currentDiscrepancy.timestamp - recentDiscrepancy.timestamp) / (60 * 1000);
          if (timeDiff > 0) {
            const discrepancyRate = (currentDiscrepancyValue - recentDiscrepancy.value) / timeDiff;
            differentialTerm = this.DIFFERENTIAL_GAIN * discrepancyRate * this.DELTA;
          }
        }
        
        // Combine PID terms
        const totalPIDCorrection = proportionalTerm + integralTerm + differentialTerm;
        
        // Determine effect duration based on discrepancy persistence
        const discrepancyPersistence = this.calculateDiscrepancyPersistence(retrospectiveDiscrepancies);
        integralCorrectionEffectDuration = Math.min(
          discrepancyPersistence * 60, // Convert hours to minutes
          this.MAXIMUM_CORRECTION_EFFECT_DURATION
        );
        
        scaledCorrection = totalPIDCorrection;
        ircStatus = `PID correction (P=${proportionalTerm.toFixed(1)}, I=${integralTerm.toFixed(1)}, D=${differentialTerm.toFixed(1)})`;
      }
    }
    
    // Update last discrepancy for differential calculation
    this.lastDiscrepancyValue = currentDiscrepancyValue;
    
    // Store recent discrepancies for debugging
    this.recentDiscrepancyValues = discrepancyHistory.slice(-10);
    
    // Generate effect timeline
    return this.generateCorrectionEffects(
      scaledCorrection,
      integralCorrectionEffectDuration,
      currentTime
    );
  }

  /**
   * Get contiguous retrospective discrepancies with same sign
   * @param {Array} discrepancyHistory - Full discrepancy history
   * @param {number} currentTime - Current timestamp
   * @returns {Array} Filtered discrepancies
   */
  getRetrospectiveDiscrepancies(discrepancyHistory, currentTime) {
    const lookbackTime = currentTime - (this.RETROSPECTION_INTERVAL * 60 * 1000);
    
    // Filter to retrospection interval
    const recentHistory = discrepancyHistory.filter(d => d.timestamp >= lookbackTime);
    
    if (recentHistory.length === 0) return [];
    
    // Get sign of most recent discrepancy
    const currentSign = Math.sign(recentHistory[recentHistory.length - 1].value);
    
    // Find contiguous same-sign discrepancies (working backwards)
    const contiguous = [];
    for (let i = recentHistory.length - 1; i >= 0; i--) {
      if (Math.sign(recentHistory[i].value) === currentSign && 
          Math.abs(recentHistory[i].value) >= this.MINIMUM_DISCREPANCY_THRESHOLD) {
        contiguous.unshift(recentHistory[i]);
      } else {
        break; // Stop at first different sign or small discrepancy
      }
    }
    
    return contiguous;
  }

  /**
   * Update integral state with new discrepancies
   * @param {Array} discrepancies - Recent discrepancies
   */
  updateIntegralState(discrepancies) {
    // Apply exponential forgetting
    this.integralState *= this.INTEGRAL_FORGET;
    
    // Add recent discrepancy to integral
    if (discrepancies.length > 0) {
      const recentDiscrepancy = discrepancies[discrepancies.length - 1];
      this.integralState += recentDiscrepancy.value * (1 - this.INTEGRAL_FORGET);
    }
    
    // Clamp integral to prevent windup
    const maxIntegral = 50.0; // mg/dL
    this.integralState = Math.max(-maxIntegral, Math.min(maxIntegral, this.integralState));
  }

  /**
   * Calculate discrepancy persistence for effect duration scaling
   * @param {Array} discrepancies - Retrospective discrepancies
   * @returns {number} Persistence factor in hours
   */
  calculateDiscrepancyPersistence(discrepancies) {
    if (discrepancies.length < 2) return 1.0;
    
    const duration = (discrepancies[discrepancies.length - 1].timestamp - discrepancies[0].timestamp) / (60 * 60 * 1000);
    const avgMagnitude = discrepancies.reduce((sum, d) => sum + Math.abs(d.value), 0) / discrepancies.length;
    
    // Scale persistence based on duration and magnitude
    const basePersistence = Math.min(duration / 2, 3.0); // 0.5-3 hours based on duration
    const magnitudeScale = Math.min(avgMagnitude / 20, 2.0); // Scale by discrepancy size
    
    return basePersistence * magnitudeScale;
  }

  /**
   * Generate correction effects over time
   * @param {number} correctionMagnitude - Total correction in mg/dL
   * @param {number} duration - Effect duration in minutes
   * @param {number} currentTime - Current timestamp
   * @returns {Array} Array of correction effects
   */
  generateCorrectionEffects(correctionMagnitude, duration, currentTime) {
    const effects = [];
    const intervals = Math.ceil(duration / this.DELTA);
    
    for (let i = 0; i < intervals; i++) {
      const timestamp = currentTime + (i * this.DELTA * 60 * 1000);
      
      // Exponential decay of correction effect
      const decayFactor = Math.exp(-i * this.DELTA / this.CORRECTION_TIME_CONSTANT);
      const effect = correctionMagnitude * decayFactor;
      
      effects.push({
        timestamp: timestamp,
        effect: effect
      });
    }
    
    return effects;
  }

  /**
   * Get debug information about current state
   * @returns {Object} Debug information
   */
  getDebugInfo() {
    return {
      integralState: this.integralState,
      lastDiscrepancyValue: this.lastDiscrepancyValue,
      recentDiscrepancyCount: this.recentDiscrepancyValues.length,
      gains: {
        proportional: this.PROPORTIONAL_GAIN,
        integral: this.INTEGRAL_GAIN,
        differential: this.DIFFERENTIAL_GAIN
      },
      parameters: {
        timeConstant: this.CORRECTION_TIME_CONSTANT,
        retrospectionInterval: this.RETROSPECTION_INTERVAL,
        maxDuration: this.MAXIMUM_CORRECTION_EFFECT_DURATION
      }
    };
  }
}

/**
 * Create integral retrospective correction instance
 * @param {Object} settings - Algorithm settings
 * @returns {IntegralRetrospectiveCorrection} IRC instance
 */
function createIntegralRetrospectiveCorrection(settings = {}) {
  return new IntegralRetrospectiveCorrection(settings);
}

module.exports = {
  IntegralRetrospectiveCorrection,
  createIntegralRetrospectiveCorrection
};