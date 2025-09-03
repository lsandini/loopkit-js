#!/usr/bin/env node

/**
 * LoopKit-JS Full Example: Complete Loop Algorithm
 * 
 * This example demonstrates the complete Loop automated insulin delivery
 * algorithm, including IOB/COB calculations, glucose predictions, 
 * and dosing recommendations.
 */

'use strict';

// Import the library (adjust path as needed)
const LoopKit = require('../index.js');

// Import sample data
const { sampleSettings, sampleLoopData } = require('./sample-data.js');

console.log('='.repeat(80));
console.log('LoopKit-JS Full Example: Complete Loop Algorithm');
console.log('='.repeat(80));

try {
  // Create LoopKit instance
  console.log('🚀 Initializing LoopKit Algorithm...');
  const loopkit = new LoopKit(sampleSettings);
  console.log('✅ LoopKit instance created with LoopKit v3.4 algorithm\n');

  // Display current status
  const currentGlucose = sampleLoopData.sgvData[0];
  const currentTime = Date.now();
  
  console.log('📊 Current Status:');
  console.log(`   Glucose: ${currentGlucose.sgv} mg/dL`);
  console.log(`   Time: ${currentGlucose.date.toLocaleString()}`);
  console.log(`   Target Range: ${sampleSettings.correctionRange.low}-${sampleSettings.correctionRange.high} mg/dL\n`);

  // Step 1: Calculate IOB and COB
  console.log('🔄 Step 1: Calculating Active Insulin and Carbohydrates...');
  const iob = loopkit.calculateIOB(sampleLoopData.treatments, sampleLoopData.profile, currentTime);
  const cob = loopkit.calculateCOB(sampleLoopData.treatments, sampleLoopData.profile, currentTime);
  
  console.log(`   IOB (Insulin on Board): ${iob.toFixed(2)} units`);
  console.log(`   COB (Carbs on Board): ${cob.toFixed(1)} grams\n`);

  // Step 2: Generate glucose predictions
  console.log('🔮 Step 2: Generating Glucose Predictions...');
  const predictions = loopkit.predict(sampleLoopData);
  
  console.log(`   Generated ${predictions.length} predictions over 6 hours`);
  
  // Key prediction times
  const now = Math.round(currentGlucose.sgv);
  const min30 = Math.round(predictions[6]?.glucose || 0);
  const hr1 = Math.round(predictions[12]?.glucose || 0);
  const hr2 = Math.round(predictions[24]?.glucose || 0);
  const eventual = Math.round(predictions[predictions.length - 1]?.glucose || 0);
  
  console.log(`   Now: ${now} → 30min: ${min30} → 1hr: ${hr1} → 2hr: ${hr2} → Eventual: ${eventual} mg/dL\n`);

  // Step 3: Generate dosing recommendations
  console.log('💊 Step 3: Generating Dosing Recommendations...');
  const recommendations = loopkit.recommend(sampleLoopData);
  
  console.log('   Analyzing glucose predictions against target range...');
  console.log('   Applying Loop dosing algorithm...\n');

  // Display recommendations
  console.log('🎯 Loop Recommendations:');
  console.log('='.repeat(25));

  // Temp Basal Recommendation
  if (recommendations.tempBasal) {
    if (recommendations.tempBasal.cancel) {
      console.log('🔄 TEMP BASAL: Cancel current temp basal');
      console.log('   Return to scheduled basal rate');
    } else if (recommendations.tempBasal.rate !== undefined) {
      const duration = recommendations.tempBasal.duration || 30;
      console.log(`🔄 TEMP BASAL: ${recommendations.tempBasal.rate.toFixed(2)} U/hr for ${duration} minutes`);
      
      // Get current scheduled rate for comparison
      const scheduledRate = sampleSettings.basalRates.find(b => {
        const now = new Date();
        const currentMinutes = now.getHours() * 60 + now.getMinutes();
        const [hours, mins] = b.time.split(':');
        const basalMinutes = parseInt(hours) * 60 + parseInt(mins || 0);
        return basalMinutes <= currentMinutes;
      })?.value || 1.0;
      
      const rateChange = recommendations.tempBasal.rate - scheduledRate;
      if (rateChange > 0) {
        console.log(`   📈 Increase from scheduled ${scheduledRate} U/hr (+${rateChange.toFixed(2)} U/hr)`);
      } else {
        console.log(`   📉 Decrease from scheduled ${scheduledRate} U/hr (${rateChange.toFixed(2)} U/hr)`);
      }
    }
  } else {
    console.log('🔄 TEMP BASAL: Continue current basal (no change needed)');
  }

  // Automatic Dose (if enabled)
  if (recommendations.automaticDose && recommendations.automaticDose.amount > 0) {
    console.log(`💉 AUTOMATIC BOLUS: ${recommendations.automaticDose.amount.toFixed(2)} units`);
    if (recommendations.automaticDose.notice) {
      console.log(`   📝 ${recommendations.automaticDose.notice}`);
    }
  } else {
    console.log('💉 AUTOMATIC BOLUS: None recommended');
  }

  // Manual Bolus Recommendation
  if (recommendations.manualBolus && recommendations.manualBolus.amount > 0) {
    console.log(`📍 MANUAL BOLUS RECOMMENDATION: ${recommendations.manualBolus.amount.toFixed(2)} units`);
    console.log('   ⚠️  This is a recommendation only - not automatically delivered');
    if (recommendations.manualBolus.notice) {
      console.log(`   📝 ${recommendations.manualBolus.notice}`);
    }
  } else {
    console.log('📍 MANUAL BOLUS RECOMMENDATION: None needed');
  }

  // Clinical safety analysis
  console.log('\n🩺 Safety Analysis:');
  console.log('-'.repeat(18));

  // Check for hypoglycemia risk
  const minGlucose = Math.min(...predictions.map(p => p.glucose || 999));
  if (minGlucose < sampleSettings.suspendThreshold) {
    console.log(`⚠️  SUSPEND ALERT: Predicted glucose ${Math.round(minGlucose)} mg/dL below suspend threshold (${sampleSettings.suspendThreshold})`);
  } else if (minGlucose < 80) {
    console.log(`🟡 LOW ALERT: Predicted minimum glucose ${Math.round(minGlucose)} mg/dL`);
  } else {
    console.log(`✅ SAFE: Predicted minimum glucose ${Math.round(minGlucose)} mg/dL above safety thresholds`);
  }

  // Check eventual glucose vs target
  if (eventual > sampleSettings.correctionRange.high) {
    console.log(`📈 TARGET: Eventual glucose ${eventual} mg/dL above target range - more insulin recommended`);
  } else if (eventual < sampleSettings.correctionRange.low) {
    console.log(`📉 TARGET: Eventual glucose ${eventual} mg/dL below target range - less insulin recommended`);
  } else {
    console.log(`🎯 TARGET: Eventual glucose ${eventual} mg/dL within target range`);
  }

  // IOB safety check
  if (iob > 3) {
    console.log(`⚠️  IOB WARNING: High insulin on board (${iob.toFixed(2)}U) - monitor for hypoglycemia`);
  } else if (iob < -1) {
    console.log(`📊 IOB NOTE: Negative IOB (${iob.toFixed(2)}U) indicates basal insulin deficit`);
  }

  // Algorithm summary
  console.log('\n📋 Algorithm Summary:');
  console.log('-'.repeat(20));
  console.log(`   Current BG: ${now} mg/dL`);
  console.log(`   Predicted BG (30min): ${min30} mg/dL`);
  console.log(`   Eventual BG: ${eventual} mg/dL`);
  console.log(`   IOB: ${iob.toFixed(2)} units`);
  console.log(`   COB: ${cob.toFixed(1)} grams`);
  
  if (recommendations.tempBasal && recommendations.tempBasal.rate !== undefined) {
    console.log(`   Recommended Basal: ${recommendations.tempBasal.rate.toFixed(2)} U/hr`);
  }
  if (recommendations.automaticDose && recommendations.automaticDose.amount > 0) {
    console.log(`   Automatic Bolus: ${recommendations.automaticDose.amount.toFixed(2)} units`);
  }

  // Treatment timeline (what would happen)
  console.log('\n⏱️  Treatment Timeline:');
  console.log('-'.repeat(21));
  console.log('   T+0min: Recommendations generated');
  if (recommendations.tempBasal && recommendations.tempBasal.rate !== undefined) {
    console.log(`   T+1min: Temp basal ${recommendations.tempBasal.rate.toFixed(2)} U/hr activated`);
  }
  if (recommendations.automaticDose && recommendations.automaticDose.amount > 0) {
    console.log(`   T+1min: Automatic bolus ${recommendations.automaticDose.amount.toFixed(2)}U delivered`);
  }
  console.log('   T+5min: Next Loop cycle begins');
  console.log(`   T+30min: Expected glucose ~${min30} mg/dL`);

  // Configuration summary
  console.log('\n⚙️  Configuration:');
  console.log('-'.repeat(15));
  console.log(`   Algorithm: LoopKit v3.4 (JavaScript implementation)`);
  console.log(`   Dosing Strategy: ${sampleSettings.dosingStrategy}`);
  console.log(`   Insulin Duration: ${sampleSettings.insulinActionDuration / 60}hrs`);
  console.log(`   Insulin Peak: ${sampleSettings.insulinPeakTime}min`);
  console.log(`   Max Bolus: ${sampleSettings.maxBolus}U`);
  console.log(`   Max Basal: ${sampleSettings.maxBasalRate} U/hr`);

} catch (error) {
  console.error('\n❌ Error running Loop algorithm:', error.message);
  console.error('📚 Check the README.md for proper data formats');
  if (error.stack) {
    console.error('🔍 Stack trace:');
    console.error(error.stack.split('\n').slice(0, 5).join('\n'));
  }
  process.exit(1);
}

console.log('\n' + '='.repeat(80));
console.log('✨ Full Loop algorithm example completed successfully!');
console.log('🔬 This demonstrates the complete LoopKit v3.4 algorithm implementation');
console.log('📚 See standalone-demo.js for a self-contained demo with your own data');
console.log('='.repeat(80));