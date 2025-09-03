#!/usr/bin/env node

/**
 * LoopKit-JS Prediction Example: Glucose Predictions
 * 
 * This example demonstrates how to generate glucose predictions
 * using the LoopKit-JS algorithm, including insulin, carb, and momentum effects.
 */

'use strict';

// Import the library (adjust path as needed)
const LoopKit = require('../index.js');

// Import sample data
const { sampleSettings, sampleLoopData } = require('./sample-data.js');

console.log('='.repeat(70));
console.log('LoopKit-JS Prediction Example: Glucose Predictions');
console.log('='.repeat(70));

try {
  // Create LoopKit instance
  console.log('🚀 Creating LoopKit instance...');
  const loopkit = new LoopKit(sampleSettings);
  console.log('✅ LoopKit instance created successfully\n');

  // Current glucose info
  const currentGlucose = sampleLoopData.sgvData[0];
  console.log(`📊 Current Glucose: ${currentGlucose.sgv} mg/dL at ${currentGlucose.date.toLocaleTimeString()}\n`);

  // Calculate current IOB and COB
  console.log('🔄 Calculating current IOB and COB...');
  const currentTime = Date.now();
  const iob = loopkit.calculateIOB(sampleLoopData.treatments, sampleLoopData.profile, currentTime);
  const cob = loopkit.calculateCOB(sampleLoopData.treatments, sampleLoopData.profile, currentTime);
  
  console.log(`   IOB: ${iob.toFixed(2)} units`);
  console.log(`   COB: ${cob.toFixed(1)} grams\n`);

  // Generate predictions
  console.log('🔮 Generating glucose predictions...');
  console.log('   Using insulin effects, carb absorption, and momentum...\n');
  
  const predictions = loopkit.predict(sampleLoopData);
  
  if (!predictions || predictions.length === 0) {
    throw new Error('No predictions generated');
  }

  console.log(`📈 Generated ${predictions.length} predictions (next 6 hours)\n`);

  // Display key prediction points
  console.log('⏰ Key Prediction Points:');
  console.log('-'.repeat(25));

  const keyTimes = [0, 6, 12, 18, 24, 36, 48, 60, 72]; // 0, 30min, 1hr, 1.5hr, 2hr, 3hr, 4hr, 5hr, 6hr
  
  keyTimes.forEach(index => {
    if (index < predictions.length && predictions[index]) {
      const pred = predictions[index];
      const time = new Date(pred.timestamp).toLocaleTimeString();
      const minutesAhead = index * 5;
      
      let timeLabel;
      if (minutesAhead === 0) timeLabel = 'Now';
      else if (minutesAhead < 60) timeLabel = `${minutesAhead}min`;
      else timeLabel = `${Math.round(minutesAhead / 60 * 10) / 10}hr`;
      
      console.log(`${timeLabel.padEnd(6)} ${time}: ${Math.round(pred.glucose || 0).toString().padStart(3)} mg/dL`);
    }
  });

  // Find eventual glucose (last prediction)
  const eventualGlucose = predictions[predictions.length - 1]?.glucose || 0;
  console.log(`\n🎯 Eventual Glucose (6hr): ${Math.round(eventualGlucose)} mg/dL`);

  // Analyze trend
  const currentValue = currentGlucose.sgv;
  const thirtyMinValue = predictions[6]?.glucose || currentValue;
  const twoHourValue = predictions[24]?.glucose || currentValue;
  
  console.log('\n📊 Trend Analysis:');
  console.log('-'.repeat(18));
  
  if (thirtyMinValue > currentValue + 20) {
    console.log('⬆️  30min: Rising trend (glucose increasing)');
  } else if (thirtyMinValue < currentValue - 20) {
    console.log('⬇️  30min: Falling trend (glucose decreasing)');
  } else {
    console.log('➡️  30min: Stable trend (minimal change)');
  }

  if (twoHourValue > currentValue + 30) {
    console.log('📈 2hr: Strong upward trend');
  } else if (twoHourValue < currentValue - 30) {
    console.log('📉 2hr: Strong downward trend');
  } else {
    console.log('➡️  2hr: Stabilizing trend');
  }

  // Effect breakdown for first few predictions
  console.log('\n🔬 Effect Breakdown (next 30 minutes):');
  console.log('-'.repeat(42));
  console.log('Time     Glucose  Insulin  Carbs   Momentum');
  
  for (let i = 0; i < Math.min(7, predictions.length); i++) {
    const pred = predictions[i];
    if (pred && pred.glucose !== null) {
      const time = new Date(pred.timestamp).toLocaleTimeString().slice(0, 5);
      const glucose = Math.round(pred.glucose || 0).toString().padStart(3);
      const insulin = (pred.insulinEffect || 0).toFixed(1).padStart(7);
      const carbs = (pred.carbEffect || 0).toFixed(1).padStart(6);
      const momentum = (pred.momentumEffect || 0).toFixed(1).padStart(8);
      
      console.log(`${time}    ${glucose}mg/dL  ${insulin}   ${carbs}   ${momentum}`);
    }
  }

  // Clinical insights
  console.log('\n🩺 Clinical Insights:');
  console.log('-'.repeat(20));
  
  // Check for hypoglycemia risk
  const minPrediction = Math.min(...predictions.map(p => p.glucose || 999));
  if (minPrediction < 70) {
    console.log('⚠️  HYPOGLYCEMIA RISK: Predicted glucose below 70 mg/dL');
  } else if (minPrediction < 80) {
    console.log('🟡 LOW RISK: Predicted glucose approaching low threshold');
  }
  
  // Check for hyperglycemia
  const maxPrediction = Math.max(...predictions.map(p => p.glucose || 0));
  if (maxPrediction > 250) {
    console.log('🔴 HYPERGLYCEMIA: Predicted glucose above 250 mg/dL');
  } else if (maxPrediction > 200) {
    console.log('🟠 HIGH: Predicted glucose above 200 mg/dL');
  }

  // Time in range analysis
  const targetRange = { low: 70, high: 180 };
  const predictionsInRange = predictions.filter(p => 
    p.glucose && p.glucose >= targetRange.low && p.glucose <= targetRange.high
  ).length;
  
  const timeInRange = (predictionsInRange / predictions.length * 100).toFixed(0);
  console.log(`📊 Predicted Time in Range (${targetRange.low}-${targetRange.high}): ${timeInRange}%`);

  // Glucose variability
  const glucoseValues = predictions.map(p => p.glucose || 0).filter(g => g > 0);
  const mean = glucoseValues.reduce((a, b) => a + b, 0) / glucoseValues.length;
  const variance = glucoseValues.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / glucoseValues.length;
  const stdDev = Math.sqrt(variance);
  
  console.log(`📏 Predicted Glucose Variability: ${stdDev.toFixed(1)} mg/dL (std dev)`);
  if (stdDev > 50) {
    console.log('   🌊 High variability - unstable glucose predicted');
  } else if (stdDev < 20) {
    console.log('   🎯 Low variability - stable glucose predicted');
  }

} catch (error) {
  console.error('\n❌ Error:', error.message);
  console.error('📚 Check the README.md for proper data formats');
  if (error.stack) {
    console.error('🔍 Stack trace:', error.stack.split('\n').slice(0, 3).join('\n'));
  }
  process.exit(1);
}

console.log('\n' + '='.repeat(70));
console.log('✨ Prediction example completed successfully!');
console.log('📚 See full-example.js for complete Loop algorithm with recommendations');
console.log('='.repeat(70));