/**
 * @fileoverview Basic IOB calculation example
 */

const LoopKit = require('../index');

// Sample user profile
const profile = {
  defaultProfile: "Default",
  store: {
    "Default": {
      basal: [
        { time: "00:00", value: 0.8 },
        { time: "06:00", value: 1.0 },
        { time: "22:00", value: 0.8 }
      ],
      sens: [{ time: "00:00", value: 45 }], // ISF: 45 mg/dL per unit
      carbratio: [{ time: "00:00", value: 12 }] // 12g carbs per unit
    }
  }
};

// Sample treatments (insulin deliveries)
const treatments = [
  {
    eventType: "Temp Basal",
    rate: 1.2, // U/hr (above 0.8 scheduled)
    duration: 30, // minutes
    timestamp: Date.now() - (45 * 60 * 1000) // 45 minutes ago
  },
  {
    eventType: "Bolus",
    insulin: 2.5, // units
    timestamp: Date.now() - (120 * 60 * 1000) // 2 hours ago
  }
];

// Calculate IOB using the library
const iob = LoopKit.InsulinMath.calculateIOB(treatments, profile, Date.now());

console.log('=== IOB Calculation Example ===');
console.log(`Current IOB: ${iob.toFixed(2)} U`);
console.log('');

// Break down the calculation
console.log('Treatment breakdown:');
treatments.forEach((treatment, index) => {
  const ageMinutes = (Date.now() - treatment.timestamp) / (60 * 1000);
  console.log(`${index + 1}. ${treatment.eventType} - ${ageMinutes.toFixed(0)} minutes ago`);
  
  if (treatment.insulin) {
    const remaining = LoopKit.InsulinMath.percentEffectRemaining(ageMinutes);
    console.log(`   Bolus: ${treatment.insulin} U, ${(remaining * 100).toFixed(1)}% remaining`);
  }
  
  if (treatment.rate) {
    console.log(`   Temp basal: ${treatment.rate} U/hr for ${treatment.duration} min`);
  }
});

console.log('');
console.log('This example shows how IOB includes:');
console.log('- Remaining effect from boluses (exponential decay)');
console.log('- Net effect from temp basals (above/below scheduled rate)');
console.log('- Negative IOB when temp basals are below scheduled rate');