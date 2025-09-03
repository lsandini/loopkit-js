/**
 * @fileoverview Insulin mathematics - IOB calculations and glucose effects
 * @module InsulinMath
 */

'use strict';

const { alignTo5Minutes, getTimestamp } = require('./timing-utils');
const DefaultSettings = require('./default-settings');

// Insulin Model Parameters - initialized from settings
let INSULIN_ACTION_DURATION = 360; // minutes (6 hours default)
let INSULIN_PEAK_TIME = 55; // minutes (default for Fiasp)
const INSULIN_DELAY = 10; // minutes (matching iOS Loop's Fiasp delay)
let INSULIN_EFFECT_DURATION = INSULIN_ACTION_DURATION + INSULIN_DELAY; // 370 minutes total

// Precomputed terms for the exponential model - recalculated when settings change
let τ, a, S;

/**
 * Initialize insulin model parameters from settings
 * @param {Object} settings - Algorithm settings
 */
function initializeInsulinModel(settings = {}) {
  const insulinSettings = settings.insulin || DefaultSettings.insulin;
  
  INSULIN_ACTION_DURATION = insulinSettings.actionDuration || 360;
  INSULIN_PEAK_TIME = insulinSettings.peakTime || 55;
  INSULIN_EFFECT_DURATION = INSULIN_ACTION_DURATION + INSULIN_DELAY;
  
  // Recalculate exponential model terms
  τ = INSULIN_PEAK_TIME * (1 - INSULIN_PEAK_TIME / INSULIN_ACTION_DURATION) / 
      (1 - 2 * INSULIN_PEAK_TIME / INSULIN_ACTION_DURATION);
  a = 2 * τ / INSULIN_ACTION_DURATION;
  S = 1 / (1 - a + (1 + a) * Math.exp(-INSULIN_ACTION_DURATION / τ));
}

/**
 * Calculate percent of insulin effect remaining (IOB curve)
 * @param {number} time - Minutes since dose
 * @returns {number} Fraction of insulin remaining (0-1)
 */
function percentEffectRemaining(time) {
  const timeAfterDelay = time - INSULIN_DELAY;
  
  if (timeAfterDelay <= 0) return 1.0;
  if (timeAfterDelay >= INSULIN_ACTION_DURATION) return 0.0;
  
  const t = timeAfterDelay;
  return 1 - S * (1 - a) * 
    ((Math.pow(t, 2) / (τ * INSULIN_ACTION_DURATION * (1 - a)) - t / τ - 1) * 
     Math.exp(-t / τ) + 1);
}

/**
 * Calculate insulin activity rate (derivative of IOB curve)
 * @param {number} time - Minutes since dose
 * @param {number} dose - Insulin dose in units
 * @returns {number} Activity rate (U/min)
 */
function insulinActivity(time, dose) {
  const timeAfterDelay = time - INSULIN_DELAY;
  
  if (timeAfterDelay <= 0 || timeAfterDelay >= INSULIN_ACTION_DURATION) return 0;
  
  const t = timeAfterDelay;
  const activityFraction = (S / (τ * τ)) * t * (1 - t / INSULIN_ACTION_DURATION) * 
                          Math.exp(-t / τ);
  
  return activityFraction * dose; // U/min
}

/**
 * Calculate continuous delivery glucose effect at a point in time
 * @param {number} time - Minutes since dose start
 * @param {number} doseDuration - Duration of dose in minutes
 * @param {number} delta - Time interval in minutes
 * @returns {number} Fraction of dose effect at this time (0-1)
 */
function continuousDeliveryGlucoseEffect(time, doseDuration, delta = 5) {
  let value = 0;
  let doseTime = 0;
  
  while (doseTime <= Math.min(Math.floor((time + INSULIN_DELAY) / delta) * delta, doseDuration)) {
    let segment;
    if (doseDuration > 0) {
      segment = Math.max(0, Math.min(doseTime + delta, doseDuration) - doseTime) / doseDuration;
    } else {
      segment = 1;
    }
    
    value += segment * (1.0 - percentEffectRemaining(time - doseTime));
    doseTime += delta;
  }
  
  return value;
}

/**
 * Calculate IOB for continuous delivery (temp basals)
 * @param {Object} dose - Dose object with startDate, endDate, and netBasalUnits
 * @param {number} currentTime - Current timestamp
 * @param {number} delta - Time interval in minutes
 * @returns {number} IOB in units
 */
function continuousDeliveryIOB(dose, currentTime, delta = 5) {
  const time = (currentTime - dose.startDate) / (60 * 1000); // minutes since start
  if (time < 0) return 0;
  
  const doseDuration = (dose.endDate - dose.startDate) / (60 * 1000); // minutes
  let iob = 0;
  let doseTime = 0;
  
  while (doseTime <= Math.min(Math.floor((time + INSULIN_DELAY) / delta) * delta, doseDuration)) {
    const segment = doseDuration > 0 ? 
      Math.max(0, Math.min(doseTime + delta, doseDuration) - doseTime) / doseDuration : 
      1;
    
    iob += segment * percentEffectRemaining(time - doseTime);
    doseTime += delta;
  }
  
  return dose.netBasalUnits * iob;
}

/**
 * Get scheduled basal rate at specific time
 * @param {Object} profile - User profile with basal schedule
 * @param {number} timestamp - Unix timestamp in ms
 * @returns {number} Basal rate in U/hr
 */
function getScheduledBasalRate(profile, timestamp) {
  const date = new Date(timestamp);
  const minutesFromMidnight = date.getHours() * 60 + date.getMinutes();
  
  const profileName = profile.defaultProfile || Object.keys(profile.store)[0];
  const basalRates = profile.store[profileName].basal;
  let scheduledRate = 0;
  
  // Find the applicable basal rate
  for (let i = basalRates.length - 1; i >= 0; i--) {
    const [hours, minutes] = basalRates[i].time.split(':').map(Number);
    const basalMinutes = hours * 60 + minutes;
    
    if (minutesFromMidnight >= basalMinutes) {
      scheduledRate = basalRates[i].value;
      break;
    }
  }
  
  // If no rate found (before first entry), use last rate (wraps around midnight)
  if (scheduledRate === 0 && basalRates.length > 0) {
    scheduledRate = basalRates[basalRates.length - 1].value;
  }
  
  return scheduledRate;
}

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
 * Calculate Insulin on Board (IOB) from treatments
 * @param {Array} treatments - Treatment history
 * @param {Object} profile - User profile with ISF and basal rates
 * @param {number} currentTime - Current timestamp
 * @returns {number} Units of insulin still active (can be negative)
 */
function calculateIOB(treatments, profile, currentTime) {
  const alignedCurrentTime = alignTo5Minutes(currentTime);
  const delta = 5; // minutes
  let totalIOB = 0;
  let bolusIOB = 0;
  let tempBasalIOB = 0;
  let activeDoses = 0;
  
  treatments.forEach(treatment => {
    const treatmentTime = getTimestamp(treatment);
    if (!treatmentTime) return;
    
    const alignedTreatmentTime = alignTo5Minutes(treatmentTime);
    const minutesSinceTreatment = (alignedCurrentTime - alignedTreatmentTime) / (60 * 1000);
    
    // Skip future treatments or those beyond effect duration
    if (minutesSinceTreatment < 0 || minutesSinceTreatment > INSULIN_EFFECT_DURATION) {
      return;
    }
    
    // Handle boluses (including SMB)
    if (treatment.insulin && treatment.insulin > 0 && treatment.eventType !== 'Temp Basal') {
      const remaining = percentEffectRemaining(minutesSinceTreatment);
      const iob = treatment.insulin * remaining;
      bolusIOB += iob;
      totalIOB += iob;
      
      if (iob > 0.01) {
        activeDoses++;
      }
    }
    
    // Handle temp basals
    if (treatment.eventType === 'Temp Basal' && treatment.rate !== undefined) {
      const duration = treatment.duration || 30; // minutes
      
      const endTime = alignedTreatmentTime + (duration * 60 * 1000);
      const alignedEndTime = alignTo5Minutes(endTime);
      
      // Only count the portion that has been delivered
      const actualEndTime = Math.min(alignedEndTime, alignedCurrentTime);
      const actualDuration = (actualEndTime - alignedTreatmentTime) / (60 * 1000); // minutes
      
      if (actualDuration <= 0) return;
      
      // Calculate NET basal units (can be negative!)
      const scheduledRate = getScheduledBasalRate(profile, alignedTreatmentTime);
      const netRate = treatment.rate - scheduledRate; // U/hr
      const netBasalUnits = netRate * (actualDuration / 60); // U
      
      // Create a dose object for IOB calculation
      const dose = {
        startDate: alignedTreatmentTime,
        endDate: actualEndTime,
        netBasalUnits: netBasalUnits
      };
      
      let iob = 0;
      // Use continuous delivery calculation
      if (actualDuration <= 1.05 * delta) {
        // Short duration - treat as momentary
        iob = netBasalUnits * percentEffectRemaining(minutesSinceTreatment);
      } else {
        // Longer duration - use continuous delivery
        iob = continuousDeliveryIOB(dose, alignedCurrentTime, delta);
      }
      
      tempBasalIOB += iob;
      totalIOB += iob;
      
      if (Math.abs(iob) > 0.01) {
        activeDoses++;
      }
    }
  });
  
  return totalIOB; // Can be negative!
}

// Initialize with default settings on module load
initializeInsulinModel();

module.exports = {
  initializeInsulinModel,
  percentEffectRemaining,
  insulinActivity,
  continuousDeliveryGlucoseEffect,
  continuousDeliveryIOB,
  getScheduledBasalRate,
  getISF,
  calculateIOB
};