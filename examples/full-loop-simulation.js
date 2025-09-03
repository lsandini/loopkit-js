/**
 * @fileoverview Complete Loop algorithm simulation example
 */

const LoopKit = require('../index');

// Sample complete dataset
const sampleData = {
  // Recent glucose readings
  glucose: [
    { timestamp: Date.now() - (15 * 60 * 1000), sgv: 145, direction: "FortyFiveUp" },
    { timestamp: Date.now() - (10 * 60 * 1000), sgv: 150, direction: "FortyFiveUp" },
    { timestamp: Date.now() - (5 * 60 * 1000), sgv: 155, direction: "Flat" },
    { timestamp: Date.now(), sgv: 160, direction: "Flat" }
  ],

  // Treatment history
  treatments: [
    // Recent meal bolus
    {
      eventType: "Bolus",
      insulin: 3.5,
      timestamp: Date.now() - (90 * 60 * 1000) // 1.5 hours ago
    },
    // Carb entry
    {
      eventType: "Carbs",
      carbs: 45,
      timestamp: Date.now() - (85 * 60 * 1000), // 1h 25min ago
      absorptionTime: 180 // 3 hours
    },
    // Previous temp basal
    {
      eventType: "Temp Basal",
      rate: 1.2,
      duration: 30,
      timestamp: Date.now() - (45 * 60 * 1000) // 45 minutes ago
    }
  ],

  // User profile
  profile: {
    defaultProfile: "Default",
    store: {
      "Default": {
        basal: [
          { time: "00:00", value: 0.8 },
          { time: "06:00", value: 1.0 },
          { time: "12:00", value: 0.9 },
          { time: "18:00", value: 0.8 }
        ],
        sens: [{ time: "00:00", value: 45 }], // ISF: 45 mg/dL per unit
        carbratio: [{ time: "00:00", value: 12 }] // 12g carbs per unit
      }
    }
  }
};

// Algorithm settings
const settings = {
  dosing: {
    strategy: 'AUTOMATIC_BOLUS', // Use automatic bolus mode
    maxBasalRate: 3.0,
    maxBolus: 8.0,
    maxAutomaticBolus: 1.0,
    partialApplicationFactor: 0.4,
    tempBasalDuration: 30,
    retrospectiveCorrection: 'standard'
  },
  targets: {
    correctionLow: 100,
    correctionHigh: 120,
    suspendThreshold: 70
  },
  insulin: {
    actionDuration: 360, // 6 hours
    peakTime: 55 // Fiasp
  }
};

console.log('=== LoopKit-JS Complete Algorithm Example ===\n');

// Create LoopKit instance
const loop = new LoopKit(settings);

// Generate complete recommendations
console.log('Running complete Loop algorithm...\n');
const recommendations = loop.recommend(sampleData);

// Display results
console.log('=== CURRENT STATUS ===');
console.log(`Current Glucose: ${recommendations.inputs.currentGlucose.sgv} mg/dL`);
console.log(`IOB: ${recommendations.inputs.iob.toFixed(2)} U`);
console.log(`COB: ${recommendations.inputs.cob.toFixed(1)} g`);
console.log(`Eventual Glucose: ${recommendations.inputs.eventualGlucose.toFixed(0)} mg/dL`);
console.log('');

console.log('=== PREDICTIONS ===');
console.log('Time\t\tGlucose\tInsulin\tCarbs\tMomentum\tRetro');
recommendations.predictions.slice(0, 12).forEach((pred, i) => {
  const time = new Date(pred.timestamp);
  const timeStr = `+${(i * 5).toString().padStart(2, '0')}min`;
  console.log(`${timeStr}\t\t${pred.glucose.toFixed(0)}\t${pred.insulinEffect.toFixed(1)}\t${pred.carbEffect.toFixed(1)}\t${pred.momentumEffect.toFixed(1)}\t\t${pred.retrospectiveEffect.toFixed(1)}`);
});
console.log('');

console.log('=== RECOMMENDATIONS ===');

// Manual bolus recommendation
console.log(`Manual Bolus: ${recommendations.manualBolus.amount.toFixed(2)} U`);
if (recommendations.manualBolus.notice) {
  console.log(`  ${recommendations.manualBolus.notice}`);
}
console.log('');

// Temp basal recommendation
if (recommendations.tempBasal) {
  if (recommendations.tempBasal.cancel) {
    console.log('Temp Basal: Cancel current temp basal');
  } else {
    console.log(`Temp Basal: ${recommendations.tempBasal.rate.toFixed(2)} U/hr for ${recommendations.tempBasal.duration} minutes`);
    console.log(`  (Scheduled: ${recommendations.tempBasal.scheduledRate?.toFixed(2)} U/hr)`);
  }
} else {
  console.log('Temp Basal: No adjustment needed');
}
console.log('');

// Automatic dose recommendation
if (recommendations.automaticDose) {
  console.log(`Automatic Dose (${recommendations.automaticDose.strategy}):`);
  
  if (recommendations.automaticDose.basalAdjustment) {
    if (recommendations.automaticDose.basalAdjustment.cancel) {
      console.log('  Basal: Cancel current temp');
    } else {
      console.log(`  Basal: ${recommendations.automaticDose.basalAdjustment.rate.toFixed(2)} U/hr for ${recommendations.automaticDose.basalAdjustment.duration} min`);
    }
  }
  
  if (recommendations.automaticDose.bolusUnits > 0) {
    console.log(`  Micro-bolus: ${recommendations.automaticDose.bolusUnits.toFixed(2)} U`);
  }
} else {
  console.log('Automatic Dose: No adjustment needed');
}

console.log('');
console.log('=== ALGORITHM NOTES ===');
console.log('- Glucose is trending upward from recent meal');
console.log('- IOB from previous bolus is still active');
console.log('- COB indicates ongoing carb absorption'); 
console.log('- Algorithm recommends correction to bring glucose to target');
console.log('');
console.log('This example demonstrates:');
console.log('• Complete 4-effect prediction (insulin + carbs + momentum + retrospective)');
console.log('• IOB headroom limiting for safe automatic boluses');
console.log('• Hybrid dosing strategy with temp basals and micro-boluses');
console.log('• Real-time glucose trend analysis');