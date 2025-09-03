/**
 * @fileoverview Dose mathematics - main Loop dosing algorithm
 * @module DoseMath
 */

'use strict';

const { alignTo5Minutes, getTimestamp } = require('./timing-utils');
const DefaultSettings = require('./default-settings');
const InsulinMath = require('./insulin-math');
const CarbMath = require('./carb-math');
const PredictionMath = require('./prediction-math');

/**
 * Calculate IOB headroom (available insulin capacity)
 * @param {number} currentIOB - Current insulin on board
 * @param {number} maxBolus - Maximum bolus setting
 * @param {Object} settings - Algorithm settings
 * @returns {number} Available IOB headroom in units
 */
function calculateIOBHeadroom(currentIOB, maxBolus, settings = {}) {
  const dosingSettings = settings.dosing || DefaultSettings.dosing;
  const iobLimit = maxBolus * dosingSettings.automaticDosingIOBLimitFactor;
  return Math.max(0, iobLimit - currentIOB);
}

/**
 * Calculate insulin correction needed based on predictions
 * @param {Array} predictions - Glucose predictions
 * @param {Object} settings - Algorithm settings
 * @returns {Object} Correction details
 */
function calculateInsulinCorrection(predictions, settings = {}) {
  const targetSettings = settings.targets || DefaultSettings.targets;
  const insulinSettings = settings.insulin || DefaultSettings.insulin;
  
  if (!predictions || predictions.length === 0) {
    return { type: 'no_data', units: 0 };
  }
  
  let minGlucose = null;
  let eventualGlucose = null;
  let correctingGlucose = null;
  let minCorrectionUnits = null;
  
  // Check for suspend threshold violations
  for (const prediction of predictions) {
    if (prediction.glucose < targetSettings.suspendThreshold) {
      return {
        type: 'suspend',
        minGlucose: prediction,
        units: 0
      };
    }
    
    if (minGlucose === null || prediction.glucose < minGlucose.glucose) {
      minGlucose = prediction;
    }
  }
  
  eventualGlucose = predictions[predictions.length - 1];
  
  // Determine correction type
  const correctionRangeAverage = (targetSettings.correctionLow + targetSettings.correctionHigh) / 2;
  
  // Check if entirely below range
  const allBelowRange = predictions.every(pred => pred.glucose < targetSettings.correctionLow);
  if (allBelowRange) {
    return {
      type: 'entirely_below_range',
      eventualGlucose: eventualGlucose,
      units: 0
    };
  }
  
  // Check if any prediction is above range
  let maxAboveRange = null;
  for (const prediction of predictions) {
    if (prediction.glucose > targetSettings.correctionHigh) {
      if (maxAboveRange === null || prediction.glucose > maxAboveRange.glucose) {
        maxAboveRange = prediction;
        correctingGlucose = prediction;
      }
    }
  }
  
  if (maxAboveRange) {
    // Calculate correction needed
    const excessGlucose = maxAboveRange.glucose - correctionRangeAverage;
    const correctionUnits = excessGlucose / 45; // Placeholder ISF, should use actual ISF
    
    return {
      type: 'above_range',
      correctingGlucose: correctingGlucose,
      units: Math.max(0, correctionUnits),
      minCorrectionUnits: correctionUnits
    };
  }
  
  // In range
  return {
    type: 'in_range',
    eventualGlucose: eventualGlucose,
    units: 0
  };
}

/**
 * Calculate partial bolus amount
 * @param {number} correctionUnits - Full correction units needed
 * @param {number} partialFactor - Partial application factor (0-1)
 * @param {number} maxBolus - Maximum allowed bolus
 * @returns {number} Partial bolus units
 */
function calculatePartialBolus(correctionUnits, partialFactor, maxBolus) {
  const partialUnits = correctionUnits * partialFactor;
  return Math.min(partialUnits, maxBolus);
}

/**
 * Recommend temp basal rate
 * @param {Array} predictions - Glucose predictions
 * @param {Object} profile - User profile
 * @param {Object} currentTempBasal - Current temp basal if active
 * @param {number} maxBasalRate - Maximum allowed basal rate
 * @param {number} currentIOB - Current insulin on board
 * @param {Object} settings - Algorithm settings
 * @returns {Object|null} Temp basal recommendation
 */
function recommendTempBasal(predictions, profile, currentTempBasal, maxBasalRate, currentIOB, settings = {}) {
  const dosingSettings = settings.dosing || DefaultSettings.dosing;
  const currentTime = Date.now();
  const scheduledBasalRate = InsulinMath.getScheduledBasalRate(profile, currentTime);
  
  // Calculate correction needed
  const correction = calculateInsulinCorrection(predictions, settings);
  
  if (correction.type === 'suspend') {
    return {
      rate: 0,
      duration: dosingSettings.tempBasalDuration,
      reason: 'suspend'
    };
  }
  
  if (correction.type === 'in_range' || correction.units <= 0) {
    // Cancel temp basal if active
    if (currentTempBasal) {
      return { cancel: true };
    }
    return null;
  }
  
  // Calculate required rate
  const correctionRate = (correction.units / (dosingSettings.tempBasalDuration / 60)) + scheduledBasalRate;
  const recommendedRate = Math.min(correctionRate, maxBasalRate);
  
  // Don't set temp basal if very close to scheduled rate
  if (Math.abs(recommendedRate - scheduledBasalRate) < 0.05) {
    if (currentTempBasal) {
      return { cancel: true };
    }
    return null;
  }
  
  return {
    rate: recommendedRate,
    duration: dosingSettings.tempBasalDuration,
    reason: correction.type,
    scheduledRate: scheduledBasalRate
  };
}

/**
 * Recommend manual bolus
 * @param {Array} predictions - Glucose predictions
 * @param {Object} profile - User profile
 * @param {number} pendingInsulin - Pending insulin from active temp basals
 * @param {Object} settings - Algorithm settings
 * @returns {Object} Manual bolus recommendation
 */
function recommendManualBolus(predictions, profile, pendingInsulin, settings = {}) {
  const dosingSettings = settings.dosing || DefaultSettings.dosing;
  
  const correction = calculateInsulinCorrection(predictions, settings);
  
  if (correction.type === 'suspend' || correction.type === 'in_range' || 
      correction.type === 'entirely_below_range') {
    return {
      amount: 0,
      notice: getBolusNotice(correction.type)
    };
  }
  
  // Calculate bolus recommendation
  let bolusAmount = correction.units - pendingInsulin;
  bolusAmount = Math.max(0, Math.min(bolusAmount, dosingSettings.maxBolus));
  
  return {
    amount: bolusAmount,
    reason: correction.type,
    notice: bolusAmount > 0 ? null : 'No bolus needed with current IOB and pending insulin'
  };
}

/**
 * Recommend automated dose (main algorithm)
 * @param {Array} predictions - Glucose predictions
 * @param {Object} profile - User profile
 * @param {Object} currentTempBasal - Current temp basal if active
 * @param {number} maxBasalRate - Maximum allowed basal rate
 * @param {number} currentIOB - Current insulin on board
 * @param {Object} settings - Algorithm settings
 * @returns {Object|null} Automated dose recommendation
 */
function recommendAutomatedDose(predictions, profile, currentTempBasal, maxBasalRate, currentIOB, settings = {}) {
  const dosingSettings = settings.dosing || DefaultSettings.dosing;
  
  if (dosingSettings.strategy === 'TEMP_BASAL_ONLY') {
    // Only temp basal recommendations
    const tempBasal = recommendTempBasal(predictions, profile, currentTempBasal, maxBasalRate, currentIOB, settings);
    
    if (tempBasal) {
      return {
        basalAdjustment: tempBasal,
        bolusUnits: 0,
        strategy: 'TEMP_BASAL_ONLY'
      };
    }
    return null;
  }
  
  if (dosingSettings.strategy === 'AUTOMATIC_BOLUS') {
    // Hybrid approach: temp basal + micro boluses
    const correction = calculateInsulinCorrection(predictions, settings);
    
    if (correction.type === 'suspend') {
      return {
        basalAdjustment: {
          rate: 0,
          duration: dosingSettings.tempBasalDuration,
          reason: 'suspend'
        },
        bolusUnits: 0,
        strategy: 'AUTOMATIC_BOLUS'
      };
    }
    
    if (correction.type === 'in_range' || correction.units <= 0) {
      // Cancel temp basal if active
      if (currentTempBasal) {
        return {
          basalAdjustment: { cancel: true },
          bolusUnits: 0,
          strategy: 'AUTOMATIC_BOLUS'
        };
      }
      return null;
    }
    
    // Check IOB headroom
    const iobHeadroom = calculateIOBHeadroom(currentIOB, dosingSettings.maxBolus, settings);
    
    if (iobHeadroom <= 0.05) {
      // Not enough IOB headroom for bolus, use temp basal
      const tempBasal = recommendTempBasal(predictions, profile, currentTempBasal, maxBasalRate, currentIOB, settings);
      
      if (tempBasal) {
        return {
          basalAdjustment: tempBasal,
          bolusUnits: 0,
          strategy: 'AUTOMATIC_BOLUS'
        };
      }
      return null;
    }
    
    // Calculate partial bolus
    const partialBolus = calculatePartialBolus(
      correction.units, 
      dosingSettings.partialApplicationFactor, 
      Math.min(dosingSettings.maxAutomaticBolus, iobHeadroom)
    );
    
    // Apply remaining correction via temp basal
    const remainingCorrection = correction.units - partialBolus;
    const scheduledBasalRate = InsulinMath.getScheduledBasalRate(profile, Date.now());
    
    let basalAdjustment = null;
    if (remainingCorrection > 0.05) {
      const correctionRate = (remainingCorrection / (dosingSettings.tempBasalDuration / 60)) + scheduledBasalRate;
      const recommendedRate = Math.min(correctionRate, maxBasalRate);
      
      if (Math.abs(recommendedRate - scheduledBasalRate) >= 0.05) {
        basalAdjustment = {
          rate: recommendedRate,
          duration: dosingSettings.tempBasalDuration,
          reason: 'partial_correction',
          scheduledRate: scheduledBasalRate
        };
      }
    }
    
    // Cancel temp basal if no adjustment needed
    if (!basalAdjustment && currentTempBasal) {
      basalAdjustment = { cancel: true };
    }
    
    return {
      basalAdjustment: basalAdjustment,
      bolusUnits: partialBolus,
      strategy: 'AUTOMATIC_BOLUS'
    };
  }
  
  throw new Error(`Unknown dosing strategy: ${dosingSettings.strategy}`);
}

/**
 * Generate comprehensive dosing recommendations
 * @param {Object} data - Input data with glucose, treatments, and profile
 * @param {Object} settings - Algorithm settings
 * @returns {Object} Complete dosing recommendations
 */
function generateDosingRecommendations(data, settings = {}) {
  // Initialize insulin model
  InsulinMath.initializeInsulinModel(settings);
  
  const currentTime = Date.now();
  const alignedCurrentTime = alignTo5Minutes(currentTime);
  
  // Generate predictions
  const predictions = PredictionMath.generateGlucosePrediction(data, settings);
  
  // Calculate current values
  const currentIOB = InsulinMath.calculateIOB(data.treatments || [], data.profile, currentTime);
  const currentCOB = CarbMath.calculateCOB(data.treatments || [], data.profile, currentTime, settings);
  const scheduledBasalRate = InsulinMath.getScheduledBasalRate(data.profile, currentTime);
  
  // Get current temp basal
  const currentTempBasal = getCurrentTempBasal(data.treatments || [], currentTime);
  const pendingInsulin = calculatePendingInsulin(currentTempBasal, scheduledBasalRate, currentTime);
  
  // Calculate safety limits
  const dosingSettings = settings.dosing || DefaultSettings.dosing;
  const maxBasalRate = dosingSettings.maxBasalRate;
  
  // Generate recommendations
  const manualBolus = recommendManualBolus(predictions, data.profile, pendingInsulin, settings);
  const tempBasal = recommendTempBasal(predictions, data.profile, currentTempBasal, maxBasalRate, currentIOB, settings);
  const automaticDose = recommendAutomatedDose(predictions, data.profile, currentTempBasal, maxBasalRate, currentIOB, settings);
  
  return {
    predictions: predictions,
    manualBolus: manualBolus,
    tempBasal: tempBasal,
    automaticDose: automaticDose,
    inputs: {
      currentGlucose: PredictionMath.getCurrentGlucose(data.glucose || data.sgvData || []),
      iob: currentIOB,
      cob: currentCOB,
      scheduledBasalRate: scheduledBasalRate,
      pendingInsulin: pendingInsulin,
      eventualGlucose: PredictionMath.calculateEventualGlucose(predictions),
      minPrediction: PredictionMath.findMinimumPrediction(predictions),
      maxPrediction: PredictionMath.findMaximumPrediction(predictions)
    }
  };
}

/**
 * Get current active temp basal
 * @param {Array} treatments - Treatment history
 * @param {number} currentTime - Current timestamp
 * @returns {Object|null} Current temp basal or null
 */
function getCurrentTempBasal(treatments, currentTime) {
  const alignedCurrentTime = alignTo5Minutes(currentTime);
  
  const tempBasals = treatments
    .filter(t => t.eventType === 'Temp Basal')
    .map(t => ({
      ...t,
      startTime: alignTo5Minutes(getTimestamp(t)),
      endTime: alignTo5Minutes(getTimestamp(t) + ((t.duration || 30) * 60 * 1000))
    }))
    .filter(t => t.startTime <= alignedCurrentTime && t.endTime > alignedCurrentTime)
    .sort((a, b) => b.startTime - a.startTime);
  
  return tempBasals[0] || null;
}

/**
 * Calculate pending insulin from active temp basal
 * @param {Object|null} tempBasal - Current temp basal
 * @param {number} scheduledRate - Scheduled basal rate
 * @param {number} currentTime - Current timestamp
 * @returns {number} Pending insulin units
 */
function calculatePendingInsulin(tempBasal, scheduledRate, currentTime) {
  if (!tempBasal || tempBasal.endTime <= currentTime) {
    return 0;
  }
  
  const remainingMinutes = (tempBasal.endTime - currentTime) / (60 * 1000);
  const rate = tempBasal.rate || scheduledRate;
  const netRate = rate - scheduledRate;
  
  return (netRate * remainingMinutes) / 60; // Convert from U/hr to U
}

/**
 * Get bolus notice message
 * @param {string} correctionType - Type of correction
 * @returns {string} Notice message
 */
function getBolusNotice(correctionType) {
  switch (correctionType) {
    case 'suspend':
      return 'Glucose is predicted to go low. No bolus recommended.';
    case 'entirely_below_range':
      return 'Glucose is below target range. No bolus recommended.';
    case 'in_range':
      return 'Glucose is predicted to stay in range.';
    default:
      return null;
  }
}

module.exports = {
  calculateIOBHeadroom,
  calculateInsulinCorrection,
  calculatePartialBolus,
  recommendTempBasal,
  recommendManualBolus,
  recommendAutomatedDose,
  generateDosingRecommendations,
  getCurrentTempBasal,
  calculatePendingInsulin
};