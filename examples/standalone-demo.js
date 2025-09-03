#!/usr/bin/env node

/**
 * LoopKit-JS Standalone Demo: Complete Self-Contained Example
 * 
 * This standalone demo includes everything you need to test the LoopKit-JS
 * library without any external dependencies. It contains its own sample data,
 * settings, and demonstrates all library features in a single file.
 * 
 * Perfect for: 
 * - Testing the library with your own data
 * - Understanding data format requirements
 * - Quick evaluation and prototyping
 */

'use strict';

// Import the library (adjust path as needed for your setup)
const LoopKit = require('../index.js');

console.log('=' .repeat(75));
console.log('LoopKit-JS Standalone Demo: Self-Contained Complete Example');
console.log('='.repeat(75));

// =============================================================================
// SAMPLE DATA DEFINITIONS
// =============================================================================

// Current timestamp for consistent demo
const NOW = Date.now();
const FIVE_MIN_AGO = NOW - (5 * 60 * 1000);
const THIRTY_MIN_AGO = NOW - (30 * 60 * 1000);
const ONE_HOUR_AGO = NOW - (60 * 60 * 1000);
const TWO_HOURS_AGO = NOW - (2 * 60 * 60 * 1000);
const THREE_HOURS_AGO = NOW - (3 * 60 * 60 * 1000);

// LoopKit Settings Configuration
const demoSettings = {
  // Glucose management
  suspendThreshold: 80,
  correctionRange: { low: 100, high: 120 },
  
  // Insulin model (Walsh curve parameters)
  insulinActionDuration: 360,  // 6 hours total
  insulinPeakTime: 75,         // 75 minute peak
  
  // Safety limits  
  maxBolus: 8,
  maxBasalRate: 3.5,
  
  // Algorithm settings
  dosingStrategy: 'tempBasalOnly',
  retrospectiveCorrection: 'standard',
  partialApplicationFactor: 0.3,
  
  // Basal profile
  basalRates: [
    { time: '00:00', value: 0.9 },
    { time: '06:00', value: 1.3 },
    { time: '09:00', value: 1.0 },
    { time: '12:00', value: 1.1 },
    { time: '15:00', value: 1.0 },
    { time: '18:00', value: 0.8 },
    { time: '22:00', value: 0.9 }
  ],
  
  // Insulin sensitivity  
  insulinSensitivity: [
    { time: '00:00', value: 55 },
    { time: '06:00', value: 45 },
    { time: '12:00', value: 50 },
    { time: '18:00', value: 55 }
  ],
  
  // Carb ratios
  carbRatio: [
    { time: '00:00', value: 12 },
    { time: '06:00', value: 9 },
    { time: '12:00', value: 11 },
    { time: '18:00', value: 13 }
  ]
};

// User Profile (Nightscout format)
const demoProfile = {
  defaultProfile: 'default',
  store: {
    default: {
      basal: demoSettings.basalRates,
      sens: demoSettings.insulinSensitivity,
      carbratio: demoSettings.carbRatio
    }
  }
};

// Glucose readings (realistic rising trend scenario)
const demoGlucoseData = [
  // Current and recent (every 5 minutes)
  { sgv: 155, date: new Date(NOW) },
  { sgv: 152, date: new Date(NOW - 5 * 60 * 1000) },
  { sgv: 148, date: new Date(NOW - 10 * 60 * 1000) },
  { sgv: 145, date: new Date(NOW - 15 * 60 * 1000) },
  { sgv: 142, date: new Date(NOW - 20 * 60 * 1000) },
  { sgv: 140, date: new Date(NOW - 25 * 60 * 1000) },
  { sgv: 138, date: new Date(NOW - 30 * 60 * 1000) },
  
  // 1 hour ago
  { sgv: 135, date: new Date(ONE_HOUR_AGO) },
  { sgv: 132, date: new Date(ONE_HOUR_AGO - 15 * 60 * 1000) },
  { sgv: 128, date: new Date(ONE_HOUR_AGO - 30 * 60 * 1000) },
  
  // 2 hours ago
  { sgv: 125, date: new Date(TWO_HOURS_AGO) },
  { sgv: 120, date: new Date(TWO_HOURS_AGO - 15 * 60 * 1000) },
  { sgv: 115, date: new Date(TWO_HOURS_AGO - 30 * 60 * 1000) },
  
  // 3 hours ago  
  { sgv: 110, date: new Date(THREE_HOURS_AGO) },
  { sgv: 108, date: new Date(THREE_HOURS_AGO - 15 * 60 * 1000) },
  { sgv: 105, date: new Date(THREE_HOURS_AGO - 30 * 60 * 1000) }
];

// Treatment history (meals, boluses, temp basals)
const demoTreatments = [
  // Recent correction bolus (30 min ago)
  {
    insulin: 2.0,
    created_at: new Date(THIRTY_MIN_AGO).toISOString(),
    timestamp: THIRTY_MIN_AGO,
    eventType: 'Correction Bolus',
    notes: 'Rising glucose correction'
  },
  
  // Lunch meal (2 hours ago)
  {
    insulin: 5.5,
    carbs: 50,
    created_at: new Date(TWO_HOURS_AGO).toISOString(), 
    timestamp: TWO_HOURS_AGO,
    eventType: 'Meal Bolus',
    notes: 'Lunch: pasta with vegetables'
  },
  
  // High temp basal (1.5 hours ago, 45 min duration)
  {
    rate: 2.2,
    duration: 45,
    created_at: new Date(ONE_HOUR_AGO + 30 * 60 * 1000).toISOString(),
    timestamp: ONE_HOUR_AGO + 30 * 60 * 1000,
    eventType: 'Temp Basal',
    notes: 'High glucose temp basal'
  },
  
  // Breakfast meal (3 hours ago)
  {
    insulin: 4.0,
    carbs: 40,
    created_at: new Date(THREE_HOURS_AGO).toISOString(),
    timestamp: THREE_HOURS_AGO,
    eventType: 'Meal Bolus', 
    notes: 'Breakfast: cereal and banana'
  }
];

// Complete data package for LoopKit
const demoLoopData = {
  sgvData: demoGlucoseData,
  treatments: demoTreatments,
  profile: demoProfile
};

// =============================================================================
// DEMO EXECUTION
// =============================================================================

try {
  console.log('🚀 Initializing LoopKit with demo settings...');
  const loopkit = new LoopKit(demoSettings);
  console.log('✅ LoopKit instance created with LoopKit v3.4 algorithm\n');

  // Current scenario overview
  const currentGlucose = demoGlucoseData[0];
  console.log('📊 Current Demo Scenario:');
  console.log(`   Patient: Rising glucose trend after lunch`);
  console.log(`   Current BG: ${currentGlucose.sgv} mg/dL`); 
  console.log(`   Time: ${currentGlucose.date.toLocaleString()}`);
  console.log(`   Target Range: ${demoSettings.correctionRange.low}-${demoSettings.correctionRange.high} mg/dL\n`);

  // Recent treatments summary
  console.log('💉 Recent Treatment Summary:');
  console.log(`   3hr ago: Breakfast 4U + 40g carbs`);
  console.log(`   2hr ago: Lunch 5.5U + 50g carbs`);
  console.log(`   1.5hr ago: Temp basal 2.2 U/hr × 45min`);
  console.log(`   30min ago: Correction bolus 2U\n`);

  // === IOB and COB Calculations ===
  console.log('🔄 Step 1: Active Insulin and Carbohydrate Analysis');
  console.log('-'.repeat(50));
  
  const currentTime = Date.now();
  const iob = loopkit.calculateIOB(demoTreatments, demoProfile, currentTime);
  const cob = loopkit.calculateCOB(demoTreatments, demoProfile, currentTime);
  
  console.log(`💊 Insulin on Board (IOB): ${iob.toFixed(2)} units`);
  console.log(`🍞 Carbs on Board (COB): ${cob.toFixed(1)} grams`);
  
  // IOB interpretation
  if (iob > 3) {
    console.log('   ⚠️  HIGH IOB - Significant insulin activity, monitor for hypoglycemia');
  } else if (iob > 1.5) {
    console.log('   📊 MODERATE IOB - Active insulin lowering glucose');
  } else if (iob > 0.5) {
    console.log('   📉 LOW IOB - Minimal insulin effect');
  } else {
    console.log('   ✅ MINIMAL IOB - Little active insulin');
  }
  
  // COB interpretation  
  if (cob > 30) {
    console.log('   🍽️  HIGH COB - Major carb absorption ongoing');
  } else if (cob > 15) {
    console.log('   🥪 MODERATE COB - Continued carb absorption');
  } else if (cob > 5) {
    console.log('   🍎 LOW COB - Minimal remaining carbs');
  } else {
    console.log('   ✅ NO COB - Carb absorption complete');
  }

  // === Glucose Predictions ===
  console.log('\n🔮 Step 2: Glucose Predictions (Next 6 Hours)');
  console.log('-'.repeat(48));
  
  const predictions = loopkit.predict(demoLoopData);
  console.log(`📈 Generated ${predictions.length} predictions using momentum, insulin, and carb effects\n`);
  
  // Key prediction timeline
  const now = Math.round(currentGlucose.sgv);
  const min15 = Math.round(predictions[3]?.glucose || 0);
  const min30 = Math.round(predictions[6]?.glucose || 0);
  const hr1 = Math.round(predictions[12]?.glucose || 0);
  const hr2 = Math.round(predictions[24]?.glucose || 0);
  const hr4 = Math.round(predictions[48]?.glucose || 0);
  const eventual = Math.round(predictions[predictions.length - 1]?.glucose || 0);
  
  console.log('⏰ Prediction Timeline:');
  console.log(`   Now:    ${now} mg/dL`);
  console.log(`   +15min: ${min15} mg/dL`);
  console.log(`   +30min: ${min30} mg/dL`);
  console.log(`   +1hr:   ${hr1} mg/dL`);
  console.log(`   +2hr:   ${hr2} mg/dL`);
  console.log(`   +4hr:   ${hr4} mg/dL`);
  console.log(`   Final:  ${eventual} mg/dL\n`);
  
  // Trend analysis
  if (min30 > now + 20) {
    console.log('📈 TREND: Strong upward - glucose rising rapidly');
  } else if (min30 > now + 10) {
    console.log('📊 TREND: Rising - glucose increasing moderately');
  } else if (min30 < now - 20) {
    console.log('📉 TREND: Strong downward - glucose falling rapidly');
  } else if (min30 < now - 10) {
    console.log('📊 TREND: Falling - glucose decreasing moderately'); 
  } else {
    console.log('➡️  TREND: Stable - minimal change expected');
  }

  // === Dosing Recommendations ===
  console.log('\n💊 Step 3: Loop Dosing Recommendations');
  console.log('-'.repeat(40));
  
  const recommendations = loopkit.recommend(demoLoopData);
  console.log('🤖 Analyzing predictions against target range and generating dosing strategy...\n');
  
  console.log('🎯 RECOMMENDATIONS:');
  console.log('='.repeat(20));
  
  // Temp Basal
  if (recommendations.tempBasal) {
    if (recommendations.tempBasal.cancel) {
      console.log('🔄 TEMP BASAL: Cancel current → Return to scheduled basal');
    } else if (recommendations.tempBasal.rate !== undefined) {
      const duration = recommendations.tempBasal.duration || 30;
      console.log(`🔄 TEMP BASAL: ${recommendations.tempBasal.rate.toFixed(2)} U/hr for ${duration} minutes`);
      
      // Compare to scheduled rate
      const now = new Date();
      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      let scheduledRate = 1.0;
      
      for (let i = demoSettings.basalRates.length - 1; i >= 0; i--) {
        const [hours, mins] = demoSettings.basalRates[i].time.split(':');
        const basalMinutes = parseInt(hours) * 60 + parseInt(mins || 0);
        if (basalMinutes <= currentMinutes) {
          scheduledRate = demoSettings.basalRates[i].value;
          break;
        }
      }
      
      const rateChange = recommendations.tempBasal.rate - scheduledRate;
      if (rateChange > 0) {
        console.log(`   📈 +${rateChange.toFixed(2)} U/hr above scheduled ${scheduledRate} U/hr`);
      } else {
        console.log(`   📉 ${rateChange.toFixed(2)} U/hr below scheduled ${scheduledRate} U/hr`);
      }
    }
  } else {
    console.log('🔄 TEMP BASAL: Continue current settings (no change)');
  }
  
  // Automatic Bolus (if enabled)
  if (recommendations.automaticDose && recommendations.automaticDose.amount > 0) {
    console.log(`💉 AUTO BOLUS: ${recommendations.automaticDose.amount.toFixed(2)} units`);
    if (recommendations.automaticDose.notice) {
      console.log(`   📝 ${recommendations.automaticDose.notice}`);
    }
  } else {
    console.log('💉 AUTO BOLUS: None (temp basal strategy)');
  }
  
  // Manual recommendation
  if (recommendations.manualBolus && recommendations.manualBolus.amount > 0) {
    console.log(`📍 MANUAL SUGGESTION: ${recommendations.manualBolus.amount.toFixed(2)} units`);
    console.log('   ⚠️  Manual dosing - not automatically delivered');
  } else {
    console.log('📍 MANUAL SUGGESTION: None needed');
  }

  // === Safety Analysis ===
  console.log('\n🩺 Safety & Clinical Analysis');
  console.log('-'.repeat(30));
  
  const minGlucose = Math.min(...predictions.map(p => p.glucose || 999));
  const maxGlucose = Math.max(...predictions.map(p => p.glucose || 0));
  
  // Hypoglycemia risk
  if (minGlucose < demoSettings.suspendThreshold) {
    console.log(`🚨 CRITICAL: Predicted low ${Math.round(minGlucose)} mg/dL below suspend threshold`);
  } else if (minGlucose < 80) {
    console.log(`⚠️  WARNING: Predicted minimum ${Math.round(minGlucose)} mg/dL approaching low`);
  } else {
    console.log(`✅ SAFE: Predicted minimum ${Math.round(minGlucose)} mg/dL above safety limits`);
  }
  
  // Target range analysis
  if (eventual > demoSettings.correctionRange.high + 20) {
    console.log(`📈 TARGET: Final ${eventual} mg/dL significantly above target - aggressive treatment`);
  } else if (eventual > demoSettings.correctionRange.high) {
    console.log(`🟡 TARGET: Final ${eventual} mg/dL above target - correction needed`);
  } else if (eventual < demoSettings.correctionRange.low) {
    console.log(`🟡 TARGET: Final ${eventual} mg/dL below target - reduce insulin`);
  } else {
    console.log(`🎯 TARGET: Final ${eventual} mg/dL in range - good control`);
  }

  // === Execution Summary ===
  console.log('\n📋 Demo Summary');
  console.log('-'.repeat(15));
  console.log(`   Scenario: Post-meal rising glucose`);
  console.log(`   Current: ${now} → Predicted: ${eventual} mg/dL`);
  console.log(`   IOB: ${iob.toFixed(1)}U  |  COB: ${cob.toFixed(0)}g`);
  
  if (recommendations.tempBasal && recommendations.tempBasal.rate !== undefined) {
    console.log(`   Action: Temp basal ${recommendations.tempBasal.rate.toFixed(1)} U/hr`);
  } else {
    console.log(`   Action: Continue current therapy`);
  }
  
  // Time in range prediction
  const predictionsInRange = predictions.filter(p => 
    p.glucose && p.glucose >= 70 && p.glucose <= 180
  ).length;
  const timeInRange = Math.round(predictionsInRange / predictions.length * 100);
  console.log(`   Predicted TIR (70-180): ${timeInRange}%`);

} catch (error) {
  console.error('\n❌ Demo failed:', error.message);
  
  if (error.message.includes('glucose')) {
    console.error('💡 Check glucose data format: [{sgv: number, date: Date}]');
  } else if (error.message.includes('profile')) {
    console.error('💡 Check profile format: {defaultProfile, store: {default: {basal, sens, carbratio}}}');
  } else if (error.message.includes('treatment')) {
    console.error('💡 Check treatment format: [{insulin?, carbs?, rate?, duration?, created_at}]');
  }
  
  console.error('\n📚 Full documentation: See README.md in examples directory');
  process.exit(1);
}

console.log('\n' + '='.repeat(75));
console.log('✨ Standalone demo completed successfully!');
console.log('');
console.log('🔧 To use with your own data:');
console.log('   1. Replace demo data with your glucose/treatment/profile data');
console.log('   2. Adjust settings for your insulin and sensitivity parameters');
console.log('   3. Run: node standalone-demo.js');
console.log('');
console.log('📚 Documentation: See README.md and other examples/');
console.log('🏥 Algorithm: Based on LoopKit v3.4 automated insulin delivery');
console.log('='.repeat(75));