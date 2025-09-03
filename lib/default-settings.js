/**
 * @fileoverview Default algorithm settings
 * @module DefaultSettings
 */

'use strict';

/**
 * Default Loop algorithm settings
 */
const DEFAULT_SETTINGS = {
  // Dosing strategy
  dosing: {
    strategy: 'TEMP_BASAL_ONLY', // 'TEMP_BASAL_ONLY' | 'AUTOMATIC_BOLUS'
    maxBasalRate: 2.0, // U/hr
    maxBolus: 5.0, // U
    maxAutomaticBolus: 1.0, // U
    partialApplicationFactor: 0.4, // 40% of calculated dose for automatic boluses
    tempBasalDuration: 30, // minutes
    automaticDosingIOBLimitFactor: 2.0, // IOB headroom = maxBolus * this factor
    continuationInterval: 11, // minutes - continue temp if less than this remains
    retrospectiveCorrection: 'standard' // 'standard' | 'integral'
  },

  // Target glucose ranges
  targets: {
    correctionLow: 100, // mg/dL
    correctionHigh: 120, // mg/dL
    suspendThreshold: 65 // mg/dL
  },

  // Insulin model parameters
  insulin: {
    actionDuration: 360, // minutes (6 hours)
    peakTime: 55, // minutes (Fiasp)
    delay: 10 // minutes (fixed)
  },

  // Carb absorption parameters
  carbs: {
    defaultAbsorptionTime: 180, // minutes (3 hours)
    minimumAbsorptionTime: 30, // minutes
    maximumAbsorptionTime: 600, // minutes (10 hours)
    defaultEffectDelay: 10, // minutes
    defaultAbsorptionTimeOverrun: 1.5
  },

  // Retrospective correction parameters
  retrospectiveCorrection: {
    retrospectionInterval: 30, // minutes
    correctionGroupingInterval: 30, // minutes
    correctionEffectDuration: 60, // minutes
    recencyInterval: 15, // minutes
    delta: 5 // minutes
  },

  // Integral retrospective correction parameters (PID controller)
  integralRetrospectiveCorrection: {
    currentDiscrepancyGain: 1.0,
    persistentDiscrepancyGain: 2.0,
    correctionTimeConstant: 60.0, // minutes
    differentialGain: 2.0,
    maximumCorrectionEffectDuration: 180.0, // minutes
    retrospectionInterval: 180.0, // minutes
    recencyInterval: 15.0, // minutes
    minimumDiscrepancyThreshold: 0.1 // mg/dL
  },

  // Momentum effect parameters
  momentum: {
    dataInterval: 15, // minutes
    duration: 15, // minutes
    velocityMaximum: 4.0 // mg/dL/min
  },

  // Prediction parameters
  prediction: {
    length: 72, // predictions (6 hours at 5-minute intervals)
    delta: 5 // minutes
  },

  // Algorithm timing
  timing: {
    fiveMinutesMs: 5 * 60 * 1000
  }
};

module.exports = DEFAULT_SETTINGS;