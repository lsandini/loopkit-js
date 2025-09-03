#!/usr/bin/env node

/**
 * Basic LoopKit-JS Example: IOB and COB Calculations
 * 
 * This example demonstrates how to use LoopKit-JS for basic
 * Insulin on Board (IOB) and Carbohydrates on Board (COB) calculations.
 */

'use strict';

// Import the library (adjust path as needed)
const LoopKit = require('../index.js');

// Import sample data
const { sampleSettings, sampleProfile, sampleTreatments } = require('./sample-data.js');

console.log('='.repeat(60));
console.log('LoopKit-JS Basic Example: IOB and COB Calculations');
console.log('='.repeat(60));

try {
  // Create LoopKit instance with settings
  console.log('🚀 Creating LoopKit instance...');
  const loopkit = new LoopKit(sampleSettings);
  console.log('✅ LoopKit instance created successfully\n');

  // Current timestamp for calculations
  const currentTime = Date.now();
  
  console.log(`📅 Current time: ${new Date(currentTime).toLocaleString()}\n`);

  // Display treatment history
  console.log('💉 Treatment History:');
  console.log('--------------------');
  sampleTreatments.forEach((treatment, index) => {
    const time = new Date(treatment.created_at).toLocaleTimeString();
    const minutesAgo = Math.round((currentTime - new Date(treatment.created_at).getTime()) / (60 * 1000));
    
    if (treatment.insulin) {
      console.log(`${index + 1}. ${time} (${minutesAgo}m ago): ${treatment.insulin}U insulin ${treatment.carbs ? `+ ${treatment.carbs}g carbs` : ''}`);
    } else if (treatment.rate !== undefined) {
      console.log(`${index + 1}. ${time} (${minutesAgo}m ago): Temp basal ${treatment.rate} U/hr for ${treatment.duration}min`);
    } else if (treatment.carbs) {
      console.log(`${index + 1}. ${time} (${minutesAgo}m ago): ${treatment.carbs}g carbs only`);
    }
  });

  console.log('\n' + '='.repeat(40));

  // Calculate IOB (Insulin on Board)
  console.log('\n💊 Calculating Insulin on Board (IOB)...');
  const iob = loopkit.calculateIOB(sampleTreatments, sampleProfile, currentTime);
  
  console.log(`📊 Total IOB: ${iob.toFixed(2)} units`);
  
  if (iob > 0) {
    console.log('   ℹ️  Positive IOB indicates active insulin lowering glucose');
  } else if (iob < 0) {
    console.log('   ⚠️  Negative IOB indicates deficit from missed basal insulin');
  } else {
    console.log('   ✅ Zero IOB - no active insulin effect');
  }

  // Calculate COB (Carbohydrates on Board)  
  console.log('\n🍞 Calculating Carbohydrates on Board (COB)...');
  const cob = loopkit.calculateCOB(sampleTreatments, sampleProfile, currentTime);
  
  console.log(`📊 Total COB: ${cob.toFixed(1)} grams`);
  
  if (cob > 0) {
    console.log('   ℹ️  Positive COB indicates carbs still being absorbed');
    if (cob > 20) {
      console.log('   📈 High COB - expect continued glucose rise');
    }
  } else {
    console.log('   ✅ Zero COB - no active carbohydrate absorption');
  }

  // Summary
  console.log('\n' + '='.repeat(40));
  console.log('📋 Summary:');
  console.log(`   IOB: ${iob.toFixed(2)} units`);
  console.log(`   COB: ${cob.toFixed(1)} grams`);
  
  // Clinical interpretation
  console.log('\n🩺 Clinical Interpretation:');
  if (iob > 2) {
    console.log('   ⚠️  High IOB - monitor for hypoglycemia');
  } else if (iob > 1) {
    console.log('   📊 Moderate IOB - expect glucose lowering effect');
  } else if (iob > 0.5) {
    console.log('   📉 Low IOB - minimal insulin effect');
  }
  
  if (cob > 30) {
    console.log('   🍽️  High COB - expect significant glucose rise');
  } else if (cob > 15) {
    console.log('   🥪 Moderate COB - expect continued glucose absorption');
  } else if (cob > 0) {
    console.log('   🍎 Low COB - minimal carb effect remaining');
  }

  // Net effect prediction
  const netEffect = cob * (1 / (sampleProfile.store.default.carbratio[0].value || 10)) - 
                   iob * (sampleProfile.store.default.sens[0].value || 50);
  
  console.log(`\n⚖️  Estimated Net Effect: ${netEffect > 0 ? '+' : ''}${netEffect.toFixed(0)} mg/dL`);
  if (netEffect > 20) {
    console.log('   📈 Net glucose rise expected');
  } else if (netEffect < -20) {
    console.log('   📉 Net glucose drop expected');
  } else {
    console.log('   ➡️  Minimal net glucose change expected');
  }

} catch (error) {
  console.error('\n❌ Error:', error.message);
  console.error('📚 Check the README.md for proper data formats');
  process.exit(1);
}

console.log('\n' + '='.repeat(60));
console.log('✨ Basic example completed successfully!');
console.log('📚 See other examples for predictions and recommendations');
console.log('='.repeat(60));