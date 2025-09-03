/**
 * @fileoverview Prediction mathematics - combining all effects to predict future glucose
 * @module PredictionMath
 * 
 * Enhanced version based on loop-predictions.js with momentum blending and proper first prediction point
 */

'use strict';

const { alignTo5Minutes, getTimestamp } = require('./timing-utils');
const DefaultSettings = require('./default-settings');
const InsulinMath = require('./insulin-math');
const CarbMath = require('./carb-math');
const MomentumMath = require('./momentum-math');
const RetrospectiveCorrection = require('./retrospective-correction');

// Constants
const PREDICTION_LENGTH = 72; // 6 hours at 5-minute intervals
const FIVE_MINUTES_MS = 5 * 60 * 1000;

// MOMENTUM BLENDING CONFIGURATION
// Set to true to enable Swift-style momentum blending
const ENABLE_MOMENTUM_BLENDING = true;

/**
 * Calculate glucose effect from all insulin deliveries
 * @param {Array} treatments - Treatment history
 * @param {Object} profile - User profile
 * @param {number} startTimestamp - Starting timestamp for effects
 * @param {Object} settings - Algorithm settings
 * @returns {Array} Array of insulin effects over time
 */
function calculateInsulinEffect(treatments, profile, startTimestamp, settings = {}) {
  const alignedStartTimestamp = alignTo5Minutes(startTimestamp);
  const predictionSettings = settings.prediction || DefaultSettings.prediction;
  const delta = predictionSettings.delta;
  
  // Initialize effects array
  const effects = [];
  for (let i = 0; i < predictionSettings.length; i++) {
    effects.push({
      timestamp: alignedStartTimestamp + (i * delta * 60 * 1000),
      effect: 0
    });
  }
  
  // Process each treatment
  treatments.forEach(treatment => {
    const treatmentTime = getTimestamp(treatment);
    if (!treatmentTime) return;
    
    const alignedTreatmentTime = alignTo5Minutes(treatmentTime);
    
    // Skip treatments after our prediction start
    if (alignedTreatmentTime > alignedStartTimestamp) return;
    
    const isf = InsulinMath.getISF(profile, alignedTreatmentTime);
    
    // Handle boluses
    if (treatment.insulin && treatment.insulin > 0 && treatment.eventType !== 'Temp Basal') {
      effects.forEach((point, index) => {
        const minutesSinceTreatment = (point.timestamp - alignedTreatmentTime) / (60 * 1000);
        
        if (minutesSinceTreatment >= 0) {
          const remaining = InsulinMath.percentEffectRemaining(minutesSinceTreatment);
          const effectAtStart = InsulinMath.percentEffectRemaining(minutesSinceTreatment - delta);
          const deltaEffect = effectAtStart - remaining;
          
          point.effect += treatment.insulin * (-isf) * deltaEffect;
        }
      });
    }
    
    // Handle temp basals
    if (treatment.eventType === 'Temp Basal' && treatment.rate !== undefined) {
      const duration = treatment.duration || 30;
      const endTime = alignedTreatmentTime + (duration * 60 * 1000);
      const actualEndTime = Math.min(endTime, alignedStartTimestamp);
      const actualDuration = (actualEndTime - alignedTreatmentTime) / (60 * 1000);
      
      if (actualDuration > 0) {
        const scheduledRate = InsulinMath.getScheduledBasalRate(profile, alignedTreatmentTime);
        const netRate = treatment.rate - scheduledRate;
        const netUnits = netRate * (actualDuration / 60);
        
        if (Math.abs(netUnits) > 0.001) {
          effects.forEach((point, index) => {
            const minutesSinceTreatment = (point.timestamp - alignedTreatmentTime) / (60 * 1000);
            
            if (minutesSinceTreatment >= 0) {
              // Use continuous delivery calculation for temp basals
              const dose = {
                startDate: alignedTreatmentTime,
                endDate: actualEndTime,
                netBasalUnits: netUnits
              };
              
              const effect1 = glucoseEffectAtTime(dose, point.timestamp, isf);
              const effect2 = glucoseEffectAtTime(dose, point.timestamp - (delta * 60 * 1000), isf);
              
              point.effect += effect1 - effect2;
            }
          });
        }
      }
    }
  });
  
  return effects;
}

/**
 * Calculate glucose effect at a specific time for a dose (helper function)
 * @param {Object} dose - Dose object
 * @param {number} time - Time to calculate effect at
 * @param {number} isf - Insulin sensitivity factor
 * @returns {number} Glucose effect at this time
 */
function glucoseEffectAtTime(dose, time, isf) {
  const minutesSinceDose = (time - dose.startDate) / (60 * 1000);
  
  if (minutesSinceDose < 0) return 0;
  
  const doseDuration = (dose.endDate - dose.startDate) / (60 * 1000);
  
  if (doseDuration <= 1.05 * 5) { // Treat as momentary if <= ~5 minutes
    return dose.netBasalUnits * -isf * (1.0 - InsulinMath.percentEffectRemaining(minutesSinceDose));
  } else {
    // Use continuous delivery effect calculation
    const effect = InsulinMath.continuousDeliveryGlucoseEffect(minutesSinceDose, doseDuration, 5);
    return dose.netBasalUnits * -isf * effect;
  }
}

/**
 * Generate complete glucose predictions combining all effects
 * Enhanced version with momentum blending and proper first prediction point
 * @param {Object} data - Input data with glucose, treatments, and profile
 * @param {Object} settings - Algorithm settings
 * @param {string} retrospectiveMethod - 'standard' or 'integral'
 * @returns {Array} Array of glucose predictions
 */
function generateGlucosePrediction(data, settings = {}, retrospectiveMethod = 'standard') {
  const { sgvData, glucose, treatments, profile } = data;
  const glucoseData = sgvData || glucose || [];
  
  // Get current glucose and timestamp
  const currentGlucose = getCurrentGlucose(glucoseData);
  if (!currentGlucose) {
    throw new Error('No current glucose reading available');
  }
  
  // TIMING FIX: Start predictions at next 5-minute interval from current time
  // This accounts for the fact that a new SGV has just been computed and uploaded
  const currentTime = Date.now();
  const startTimestamp = alignTo5Minutes(currentTime) + FIVE_MINUTES_MS;
  const currentGlucoseValue = currentGlucose.sgv || currentGlucose.glucose;
  
  console.log(`Starting glucose: ${currentGlucoseValue} mg/dL at ${new Date(currentTime).toLocaleTimeString()}`);
  
  // Initialize insulin model
  InsulinMath.initializeInsulinModel(settings);
  
  // Calculate all effects starting from the aligned timestamp
  const insulinEffects = calculateInsulinEffect(treatments || [], profile, startTimestamp, settings);
  const carbEffects = CarbMath.calculateCarbEffect(treatments || [], profile, startTimestamp, settings);
  const momentumEffects = MomentumMath.calculateMomentumEffect(glucoseData, startTimestamp, settings);
  
  // Calculate retrospective correction effects based on selected method
  let rcEffects;
  
  if (retrospectiveMethod === 'integral') {
    // Use Integral Retrospective Correction
    console.log('Using Integral Retrospective Correction');
    
    // Get parameters needed for Integral RC
    const insulinSensitivity = InsulinMath.getISF(profile, startTimestamp);
    const basalRate = InsulinMath.getScheduledBasalRate(profile, startTimestamp);
    const correctionRange = {
      lower: settings?.targets?.correctionLow ?? 100,
      upper: settings?.targets?.correctionHigh ?? 120
    };
    
    // Calculate discrepancy history for Integral RC
    const discrepancyHistory = calculateDiscrepancyHistory(glucoseData, treatments, profile, startTimestamp, settings);
    
    const { IntegralRetrospectiveCorrection } = require('./integral-retrospective-correction');
    const irc = new IntegralRetrospectiveCorrection(settings);
    
    const integralEffects = irc.calculateCorrection(
      discrepancyHistory,
      startTimestamp,
      insulinSensitivity,
      basalRate, 
      correctionRange,
      currentGlucoseValue,
      60 // standard effect duration
    );
    
    // Convert Integral RC effects to standard format
    rcEffects = [];
    for (let i = 0; i < PREDICTION_LENGTH; i++) {
      const timestamp = startTimestamp + (i * FIVE_MINUTES_MS);
      
      // Find matching integral effect or use 0
      const matchingEffect = integralEffects.find(e => e.timestamp === timestamp);
      const effect = matchingEffect ? matchingEffect.effect : 0;
      
      rcEffects.push({
        timestamp: timestamp,
        effect: effect
      });
    }
  } else {
    // Use Standard Retrospective Correction (default)
    console.log('Using Standard Retrospective Correction');
    rcEffects = RetrospectiveCorrection.calculateRetrospectiveCorrection(
      glucoseData, 
      [], // Previous predictions - simplified for now
      startTimestamp, 
      settings
    );
  }
  
  // Verify all arrays have the same length and timestamps
  if (insulinEffects.length !== PREDICTION_LENGTH ||
      carbEffects.length !== PREDICTION_LENGTH ||
      momentumEffects.length !== PREDICTION_LENGTH ||
      rcEffects.length !== PREDICTION_LENGTH) {
    console.warn(`Effect arrays have inconsistent lengths: I=${insulinEffects.length}, C=${carbEffects.length}, M=${momentumEffects.length}, RC=${rcEffects.length}`);
  }
  
  // Combine all effects and generate prediction with momentum blending
  console.log(`Momentum blending: ${ENABLE_MOMENTUM_BLENDING ? 'ENABLED' : 'DISABLED'}`);
  
  const prediction = [];
  
  // CRITICAL FIX: Initialize cumulative effect to 0
  // The first prediction point should be the current glucose value
  let cumulativeEffect = 0;
  
  // CRITICAL FIX: First prediction point is current glucose with no effects applied
  prediction.push({
    timestamp: startTimestamp,
    glucose: currentGlucoseValue,
    insulinEffect: 0,
    carbEffect: 0,
    momentumEffect: 0,
    retrospectiveEffect: 0,
    totalEffect: 0,
    cumulativeEffect: 0
  });
  
  // Configuration for momentum blending
  const MOMENTUM_BLEND_DURATION = 3; // 3 intervals = 15 minutes
  
  // Now calculate future predictions starting from index 1
  for (let i = 0; i < Math.min(PREDICTION_LENGTH - 1, insulinEffects.length - 1); i++) {
    let totalEffect;
    let effectBreakdown = {
      insulinEffect: insulinEffects[i]?.effect || 0,
      carbEffect: carbEffects[i]?.effect || 0,
      momentumEffect: momentumEffects[i]?.effect || 0,
      retrospectiveEffect: rcEffects[i]?.effect || 0
    };
    
    if (ENABLE_MOMENTUM_BLENDING && i < MOMENTUM_BLEND_DURATION) {
      // MOMENTUM BLENDING: Gradually fade momentum into model effects
      // Blend factor decreases from 1.0 to 0.0 over 15 minutes
      const blendFactor = 1.0 - (i / MOMENTUM_BLEND_DURATION);
      
      // Model effects (everything except momentum)
      const modelEffects = effectBreakdown.insulinEffect +
                          effectBreakdown.carbEffect +
                          effectBreakdown.retrospectiveEffect;
      
      // Blend momentum with model effects
      totalEffect = (effectBreakdown.momentumEffect * blendFactor) + 
                   (modelEffects * (1.0 - blendFactor));
      
      // For display purposes, show the blended momentum effect
      effectBreakdown.momentumEffect *= blendFactor;
      effectBreakdown.blendFactor = blendFactor; // Store for debugging
    } else {
      // STANDARD APPROACH: Simple addition (or after momentum period)
      totalEffect = effectBreakdown.insulinEffect +
                   effectBreakdown.carbEffect +
                   (i < MOMENTUM_BLEND_DURATION ? 0 : 0) + // No momentum after blend period
                   effectBreakdown.retrospectiveEffect;
      
      effectBreakdown.momentumEffect = 0; // No momentum after blend period
    }
    
    // Add to cumulative effect
    cumulativeEffect += totalEffect;
    
    // Calculate predicted glucose
    const predictedGlucose = currentGlucoseValue + cumulativeEffect;
    
    // Store prediction with effect breakdown
    prediction.push({
      timestamp: startTimestamp + (i * FIVE_MINUTES_MS),
      glucose: Math.max(Math.round(predictedGlucose), 20), // Round and floor at minimum
      insulinEffect: effectBreakdown.insulinEffect,
      carbEffect: effectBreakdown.carbEffect,
      momentumEffect: effectBreakdown.momentumEffect,
      retrospectiveEffect: effectBreakdown.retrospectiveEffect,
      totalEffect: totalEffect,
      cumulativeEffect: cumulativeEffect
    });
  }
  
  console.log(`Generated ${prediction.length} predictions`);
  console.log(`Current: ${currentGlucoseValue} mg/dL`);
  if (prediction.length > 6) console.log(`30min: ${prediction[6]?.glucose} mg/dL`);
  if (prediction.length > 12) console.log(`60min: ${prediction[12]?.glucose} mg/dL`);
  
  return prediction;
}

/**
 * Get current glucose reading
 * @param {Array} glucoseData - Array of glucose readings
 * @returns {Object|null} Most recent glucose reading
 */
function getCurrentGlucose(glucoseData) {
  if (!glucoseData || glucoseData.length === 0) return null;
  
  // Sort by timestamp (most recent first)
  const sortedData = glucoseData
    .filter(reading => getTimestamp(reading))
    .sort((a, b) => getTimestamp(b) - getTimestamp(a));
  
  return sortedData[0] || null;
}

/**
 * Calculate eventual glucose (prediction at end of horizon)
 * @param {Array} predictions - Array of glucose predictions
 * @returns {number} Eventual glucose value
 */
function calculateEventualGlucose(predictions) {
  if (!predictions || predictions.length === 0) return 0;
  return predictions[predictions.length - 1].glucose;
}

/**
 * Find minimum predicted glucose
 * @param {Array} predictions - Array of glucose predictions
 * @returns {Object} Minimum prediction with timestamp and glucose
 */
function findMinimumPrediction(predictions) {
  if (!predictions || predictions.length === 0) return null;
  
  return predictions.reduce((min, pred) => 
    pred.glucose < min.glucose ? pred : min
  );
}

/**
 * Find maximum predicted glucose
 * @param {Array} predictions - Array of glucose predictions
 * @returns {Object} Maximum prediction with timestamp and glucose
 */
function findMaximumPrediction(predictions) {
  if (!predictions || predictions.length === 0) return null;
  
  return predictions.reduce((max, pred) => 
    pred.glucose > max.glucose ? pred : max
  );
}

/**
 * Calculate discrepancy history for Integral Retrospective Correction
 * @param {Array} glucoseData - Historical glucose readings
 * @param {Array} treatments - Treatment history
 * @param {Object} profile - User profile
 * @param {number} startTimestamp - Current timestamp
 * @param {Object} settings - Algorithm settings
 * @returns {Array} Array of discrepancy objects with {timestamp, value}
 */
function calculateDiscrepancyHistory(glucoseData, treatments, profile, startTimestamp, settings) {
  // This is a simplified version - in practice would need more sophisticated calculation
  // For now, return empty array to use standard RC behavior
  return [];
}

/**
 * Display prediction results in a formatted table
 * @param {Array} prediction - Array of predicted glucose values
 */
function displayPrediction(prediction) {
  console.log('\n' + '='.repeat(80));
  console.log('GLUCOSE PREDICTION (6 HOURS)');
  console.log('='.repeat(80));
  
  // Header
  console.log('\nTime     | Glucose | Insulin | Carbs | Momentum | RC    | Total | Cumulative');
  console.log('---------|---------|---------|-------|----------|-------|-------|------------');
  
  // Show first 2 hours at 15-minute intervals, then hourly
  const displayIndices = [
    0, 3, 6, 9, 12, 15, 18, 21, 24,  // First 2 hours every 15 min
    36, 48, 60, 72                    // Then hourly
  ].filter(i => i < prediction.length);
  
  displayIndices.forEach(i => {
    const p = prediction[i];
    const time = new Date(p.timestamp).toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
    const glucose = p.glucose.toString().padStart(6);
    const insulin = p.insulinEffect.toFixed(1).padStart(7);
    const carbs = p.carbEffect.toFixed(1).padStart(5);
    const momentum = p.momentumEffect.toFixed(1).padStart(8);
    const rc = p.retrospectiveEffect.toFixed(1).padStart(5);
    const total = p.totalEffect.toFixed(1).padStart(5);
    const cumulative = p.cumulativeEffect.toFixed(0).padStart(10);
    
    console.log(`${time} | ${glucose} | ${insulin} | ${carbs} | ${momentum} | ${rc} | ${total} | ${cumulative}`);
  });
  
  // Summary statistics
  console.log('\n' + '-'.repeat(80));
  
  const minGlucose = Math.min(...prediction.map(p => p.glucose));
  const maxGlucose = Math.max(...prediction.map(p => p.glucose));
  const finalGlucose = prediction[prediction.length - 1].glucose;
  const totalChange = finalGlucose - prediction[0].glucose;
  
  console.log(`\nPREDICTION SUMMARY:`);
  console.log(`Starting glucose: ${prediction[0].glucose} mg/dL`);
  console.log(`Final glucose: ${finalGlucose} mg/dL (${totalChange >= 0 ? '+' : ''}${totalChange} mg/dL)`);
  console.log(`Range: ${minGlucose} - ${maxGlucose} mg/dL`);
  
  console.log('\n' + '='.repeat(80));
}

module.exports = {
  generateGlucosePrediction,
  calculateInsulinEffect,
  getCurrentGlucose,
  calculateEventualGlucose,
  findMinimumPrediction,
  findMaximumPrediction,
  displayPrediction
};