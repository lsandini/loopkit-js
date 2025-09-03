/**
 * @fileoverview LoopKit-JS - JavaScript implementation of the Loop automated insulin delivery algorithm
 * @version 1.0.0
 * @author Lorenzo Sandini <lorenzo@sandini.org>
 * @license MIT
 */

'use strict';

// Core modules
const InsulinMath = require('./lib/insulin-math');
const CarbMath = require('./lib/carb-math');
const MomentumMath = require('./lib/momentum-math');
const RetrospectiveCorrection = require('./lib/retrospective-correction');
const PredictionMath = require('./lib/prediction-math');
const DoseMath = require('./lib/dose-math');

// Utility modules
const TimingUtils = require('./lib/timing-utils');

// Algorithm configuration
const DefaultSettings = require('./lib/default-settings');

/**
 * Main LoopKit class providing the Loop algorithm interface
 */
class LoopKit {
  /**
   * Create a LoopKit instance
   * @param {Object} settings - Algorithm configuration settings
   */
  constructor(settings = {}) {
    this.settings = { ...DefaultSettings, ...settings };
    
    // Initialize insulin model with settings
    InsulinMath.initializeInsulinModel(this.settings);
  }

  /**
   * Generate glucose predictions based on current data
   * @param {Object} data - Input data containing glucose, treatments, and profile
   * @returns {Array} Array of glucose predictions
   */
  predict(data) {
    return PredictionMath.generateGlucosePrediction(data, this.settings);
  }

  /**
   * Calculate insulin on board (IOB)
   * @param {Array} treatments - Treatment history
   * @param {Object} profile - User profile with basal rates and ISF
   * @param {number} currentTime - Current timestamp
   * @returns {number} Units of insulin still active
   */
  calculateIOB(treatments, profile, currentTime) {
    return InsulinMath.calculateIOB(treatments, profile, currentTime);
  }

  /**
   * Calculate carbohydrates on board (COB)
   * @param {Array} treatments - Treatment history including carb entries
   * @param {Object} profile - User profile with carb ratios
   * @param {number} currentTime - Current timestamp
   * @returns {number} Grams of carbs still absorbing
   */
  calculateCOB(treatments, profile, currentTime) {
    return CarbMath.calculateCOB(treatments, profile, currentTime);
  }

  /**
   * Generate dosing recommendations (main Loop algorithm)
   * @param {Object} data - Complete dataset with glucose, treatments, profile
   * @returns {Object} Dosing recommendations including temp basal and bolus advice
   */
  recommend(data) {
    return DoseMath.generateDosingRecommendations(data, this.settings);
  }

  /**
   * Update algorithm settings
   * @param {Object} newSettings - Updated settings to merge
   */
  updateSettings(newSettings) {
    this.settings = { ...this.settings, ...newSettings };
    InsulinMath.initializeInsulinModel(this.settings);
  }

  /**
   * Get current algorithm settings
   * @returns {Object} Current settings
   */
  getSettings() {
    return { ...this.settings };
  }
}

// Static methods for direct access to individual components
LoopKit.InsulinMath = InsulinMath;
LoopKit.CarbMath = CarbMath;
LoopKit.MomentumMath = MomentumMath;
LoopKit.RetrospectiveCorrection = RetrospectiveCorrection;
LoopKit.PredictionMath = PredictionMath;
LoopKit.DoseMath = DoseMath;
LoopKit.TimingUtils = TimingUtils;
LoopKit.DefaultSettings = DefaultSettings;

// Export both the class and individual components
module.exports = LoopKit;
module.exports.LoopKit = LoopKit;
module.exports.InsulinMath = InsulinMath;
module.exports.CarbMath = CarbMath;
module.exports.MomentumMath = MomentumMath;
module.exports.RetrospectiveCorrection = RetrospectiveCorrection;
module.exports.PredictionMath = PredictionMath;
module.exports.DoseMath = DoseMath;
module.exports.TimingUtils = TimingUtils;
module.exports.DefaultSettings = DefaultSettings;