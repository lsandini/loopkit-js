/**
 * @fileoverview Carbohydrate mathematics - COB calculations and glucose effects
 * @module CarbMath
 */

'use strict';

const { alignTo5Minutes, getTimestamp } = require('./timing-utils');
const DefaultSettings = require('./default-settings');

/**
 * Get ISF (insulin sensitivity factor) at specific time
 * @param {Object} profile - User profile
 * @param {number} timestamp - Unix timestamp in ms
 * @returns {number} ISF in mg/dL per unit
 */
function getISF(profile, timestamp) {
  const profileName = profile.defaultProfile || Object.keys(profile.store)[0];
  const sensArray = profile.store[profileName].sens;
  
  // Convert to mmol/L if needed (ISF < 10 likely means mmol/L)
  let isf = sensArray[0].value;
  if (isf < 10) {
    isf = isf * 18; // Convert mmol/L to mg/dL
  }
  
  return isf;
}

/**
 * Get carb ratio at specific time
 * @param {Object} profile - User profile
 * @param {number} timestamp - Unix timestamp in ms
 * @returns {number} Carb ratio in grams per unit
 */
function getCarbRatio(profile, timestamp) {
  const profileName = profile.defaultProfile || Object.keys(profile.store)[0];
  const carbRatios = profile.store[profileName].carbratio;
  
  // For simplicity, using first CR value (can be extended for time-based CR)
  return carbRatios[0].value;
}

/**
 * Parabolic absorption model (Scheiner) from "Think Like a Pancreas"
 */
const ParabolicAbsorption = {
  /**
   * Calculate percent absorption at a given percent of time
   * @param {number} percentTime - Time as fraction of total absorption time (0-1)
   * @returns {number} Fraction of carbs absorbed (0-1)
   */
  percentAbsorptionAtPercentTime: function(percentTime) {
    if (percentTime <= 0.0) return 0.0;
    if (percentTime <= 0.5) return 2.0 * Math.pow(percentTime, 2);
    if (percentTime < 1.0) return -1.0 + 2.0 * percentTime * (2.0 - percentTime);
    return 1.0;
  },
  
  /**
   * Calculate absorption rate at a given percent of time (derivative)
   * @param {number} percentTime - Time as fraction of total absorption time (0-1)
   * @returns {number} Normalized absorption rate
   */
  percentRateAtPercentTime: function(percentTime) {
    if (percentTime > 0 && percentTime <= 0.5) return 4.0 * percentTime;
    if (percentTime > 0.5 && percentTime < 1.0) return 4.0 - 4.0 * percentTime;
    return 0.0;
  }
};

/**
 * Piecewise Linear absorption model (Loop's default)
 * Absorption rate increases linearly to max at 15%, stays constant until 50%, then decreases linearly
 */
const PiecewiseLinearAbsorption = {
  percentEndOfRise: 0.15,
  percentStartOfFall: 0.5,
  
  get scale() {
    return 2.0 / (1.0 + this.percentStartOfFall - this.percentEndOfRise);
  },
  
  percentAbsorptionAtPercentTime: function(percentTime) {
    const scale = this.scale;
    const percentEndOfRise = this.percentEndOfRise;
    const percentStartOfFall = this.percentStartOfFall;
    
    if (percentTime <= 0.0) return 0.0;
    if (percentTime < percentEndOfRise) {
      return 0.5 * scale * Math.pow(percentTime, 2.0) / percentEndOfRise;
    }
    if (percentTime >= percentEndOfRise && percentTime < percentStartOfFall) {
      return scale * (percentTime - 0.5 * percentEndOfRise);
    }
    if (percentTime >= percentStartOfFall && percentTime < 1.0) {
      return scale * (percentStartOfFall - 0.5 * percentEndOfRise +
        (percentTime - percentStartOfFall) * 
        (1.0 - 0.5 * (percentTime - percentStartOfFall) / (1.0 - percentStartOfFall)));
    }
    return 1.0;
  },
  
  percentRateAtPercentTime: function(percentTime) {
    const scale = this.scale;
    const percentEndOfRise = this.percentEndOfRise;
    const percentStartOfFall = this.percentStartOfFall;
    
    if (percentTime > 0 && percentTime < percentEndOfRise) {
      return scale * percentTime / percentEndOfRise;
    }
    if (percentTime >= percentEndOfRise && percentTime < percentStartOfFall) {
      return scale;
    }
    if (percentTime >= percentStartOfFall && percentTime < 1.0) {
      return scale * ((1.0 - percentTime) / (1.0 - percentStartOfFall));
    }
    return 0.0;
  }
};

/**
 * Calculate carbs absorbed at a specific time
 * @param {number} totalCarbs - Total carbs in grams
 * @param {number} time - Minutes since eating
 * @param {number} absorptionTime - Total absorption time in minutes
 * @param {number} delay - Delay before absorption starts in minutes
 * @param {Object} absorptionModel - Absorption model to use
 * @returns {number} Grams of carbs absorbed
 */
function absorbedCarbs(totalCarbs, time, absorptionTime, delay, absorptionModel) {
  const effectiveTime = time - delay;
  if (effectiveTime <= 0) return 0;
  
  const percentTime = Math.min(effectiveTime / absorptionTime, 1.0);
  return totalCarbs * absorptionModel.percentAbsorptionAtPercentTime(percentTime);
}

/**
 * Calculate carb absorption rate at a specific time
 * @param {number} totalCarbs - Total carbs in grams
 * @param {number} time - Minutes since eating
 * @param {number} absorptionTime - Total absorption time in minutes
 * @param {number} delay - Delay before absorption starts in minutes
 * @param {Object} absorptionModel - Absorption model to use
 * @returns {number} Carb absorption rate in g/min
 */
function carbAbsorptionRate(totalCarbs, time, absorptionTime, delay, absorptionModel) {
  const effectiveTime = time - delay;
  if (effectiveTime <= 0 || effectiveTime >= absorptionTime) return 0;
  
  const percentTime = effectiveTime / absorptionTime;
  const rate = absorptionModel.percentRateAtPercentTime(percentTime);
  return (totalCarbs / absorptionTime) * rate;
}

/**
 * Calculate glucose effect from carb absorption
 * @param {number} carbsAbsorbed - Grams of carbs absorbed
 * @param {number} carbRatio - Carb ratio (g/U)
 * @param {number} isf - Insulin sensitivity factor (mg/dL/U)
 * @returns {number} Glucose effect in mg/dL
 */
function glucoseEffect(carbsAbsorbed, carbRatio, isf) {
  const units = carbsAbsorbed / carbRatio;
  return units * isf; // Positive effect (raises glucose)
}

/**
 * Calculate Carbohydrates On Board (COB)
 * @param {Array} treatments - Treatment history including carb entries
 * @param {Object} profile - User profile with carb ratios
 * @param {number} currentTime - Current timestamp
 * @param {Object} settings - Algorithm settings
 * @returns {number} Grams of carbs still absorbing
 */
function calculateCOB(treatments, profile, currentTime, settings = {}) {
  const alignedCurrentTime = alignTo5Minutes(currentTime);
  const carbSettings = settings.carbs || DefaultSettings.carbs;
  let totalCOB = 0;
  
  treatments.forEach(treatment => {
    if (!treatment.carbs || treatment.carbs <= 0) return;
    
    const treatmentTime = getTimestamp(treatment);
    if (!treatmentTime) return;
    
    const alignedTreatmentTime = alignTo5Minutes(treatmentTime);
    const minutesSinceTreatment = (alignedCurrentTime - alignedTreatmentTime) / (60 * 1000);
    
    // Skip future treatments
    if (minutesSinceTreatment < 0) return;
    
    // Get absorption parameters
    const absorptionTime = treatment.absorptionTime || carbSettings.defaultAbsorptionTime;
    const delay = carbSettings.defaultEffectDelay;
    const maxAbsorptionTime = absorptionTime * carbSettings.defaultAbsorptionTimeOverrun;
    
    // Skip if absorption is complete
    if (minutesSinceTreatment > maxAbsorptionTime) return;
    
    // Calculate absorbed carbs
    const absorbed = absorbedCarbs(
      treatment.carbs,
      minutesSinceTreatment,
      absorptionTime,
      delay,
      PiecewiseLinearAbsorption
    );
    
    const remaining = treatment.carbs - absorbed;
    totalCOB += Math.max(0, remaining);
  });
  
  return totalCOB;
}

/**
 * Calculate glucose effects from carb absorption over time
 * @param {Array} treatments - Treatment history including carb entries
 * @param {Object} profile - User profile with carb ratios and ISF
 * @param {number} startTimestamp - Starting timestamp for effects
 * @param {Object} settings - Algorithm settings
 * @returns {Array} Array of glucose effects over time
 */
function calculateCarbEffect(treatments, profile, startTimestamp, settings = {}) {
  const alignedStartTimestamp = alignTo5Minutes(startTimestamp);
  const carbSettings = settings.carbs || DefaultSettings.carbs;
  const predictionSettings = settings.prediction || DefaultSettings.prediction;
  const delta = predictionSettings.delta; // 5 minutes
  
  // Initialize effects array
  const effects = [];
  for (let i = 0; i < predictionSettings.length; i++) {
    effects.push({
      timestamp: alignedStartTimestamp + (i * delta * 60 * 1000),
      effect: 0
    });
  }
  
  treatments.forEach(treatment => {
    if (!treatment.carbs || treatment.carbs <= 0) return;
    
    const treatmentTime = getTimestamp(treatment);
    if (!treatmentTime) return;
    
    const alignedTreatmentTime = alignTo5Minutes(treatmentTime);
    
    // Skip treatments that start after our prediction time
    if (alignedTreatmentTime > alignedStartTimestamp) return;
    
    // Get parameters
    const absorptionTime = treatment.absorptionTime || carbSettings.defaultAbsorptionTime;
    const delay = carbSettings.defaultEffectDelay;
    const carbRatio = getCarbRatio(profile, alignedTreatmentTime);
    const isf = getISF(profile, alignedTreatmentTime);
    
    // Calculate effect at each time point
    effects.forEach((point, index) => {
      const minutesSinceTreatment = (point.timestamp - alignedTreatmentTime) / (60 * 1000);
      
      if (minutesSinceTreatment < 0) return;
      
      // Calculate absorption rate at this time
      const rate = carbAbsorptionRate(
        treatment.carbs,
        minutesSinceTreatment,
        absorptionTime,
        delay,
        PiecewiseLinearAbsorption
      );
      
      // Convert to glucose effect (g/min * delta min * effect per gram)
      const carbsAbsorbedInInterval = rate * delta;
      const effect = glucoseEffect(carbsAbsorbedInInterval, carbRatio, isf);
      point.effect += effect;
    });
  });
  
  return effects;
}

module.exports = {
  getISF,
  getCarbRatio,
  ParabolicAbsorption,
  PiecewiseLinearAbsorption,
  absorbedCarbs,
  carbAbsorptionRate,
  glucoseEffect,
  calculateCOB,
  calculateCarbEffect
};