# LoopKit-JS

A JavaScript implementation of the LoopKit v3.4 automated insulin delivery algorithm, designed for research and educational purposes.

[![npm version](https://badge.fury.io/js/@lsandini/loopkit-js.svg)](https://badge.fury.io/js/@lsandini/loopkit-js)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

## Overview

LoopKit-JS provides a JavaScript implementation of the core mathematical algorithms used in automated insulin delivery systems. This library enables researchers, educators, and developers to:

- Calculate Insulin on Board (IOB) and Carbohydrates on Board (COB)
- Generate glucose predictions based on insulin, carbohydrate, and momentum effects  
- Compute dosing recommendations using established Loop algorithms
- Study and understand automated insulin delivery concepts

**⚠️ IMPORTANT MEDICAL DISCLAIMER**: This is educational software only. It is NOT approved for medical use and must never be used for actual diabetes management. Always consult qualified healthcare professionals for diabetes care decisions.

## Core Capabilities

- **IOB Calculations**: Insulin on Board tracking using exponential decay models based on Walsh curves
- **COB Calculations**: Carbohydrate on Board modeling with configurable absorption profiles
- **Glucose Predictions**: 6-hour glucose forecasting incorporating insulin effects, carbohydrate absorption, and glucose momentum
- **Dosing Recommendations**: Temporary basal rate and bolus calculations following established Loop algorithms
- **Retrospective Correction**: Adaptive learning from prediction accuracy to improve future forecasts
- **Insulin Models**: Support for various insulin action profiles (customizable peak times and durations)
- **Safety Features**: Configurable limits for maximum basal rates, bolus sizes, and suspend thresholds
- **Database Agnostic**: Works with any data source following the documented formats

## Installation

```bash
npm install @lsandini/loopkit-js
```

## Quick Start

```javascript
const LoopKit = require('@lsandini/loopkit-js');

// Initialize with settings
const loop = new LoopKit({
  // Glucose target range
  correctionRange: {
    low: 100,    // mg/dL
    high: 120    // mg/dL
  },
  
  // Insulin model parameters
  insulinActionDuration: 360,  // minutes (6 hours)
  insulinPeakTime: 75,         // minutes
  
  // Safety limits
  maxBasalRate: 3.0,           // U/hr
  maxBolus: 10.0,              // units
  suspendThreshold: 80,        // mg/dL
  
  // Algorithm configuration
  dosingStrategy: 'tempBasalOnly',        // or 'automaticBolus'
  retrospectiveCorrection: 'standard'     // or 'integral'
});

// Generate dosing recommendations
const data = {
  glucose: [...], // CGM readings
  treatments: [...], // Insulin and carb entries
  profile: {...} // User profile with basal rates, ISF, carb ratios
};

const recommendations = loop.recommend(data);
console.log('Temp Basal:', recommendations.tempBasal);
console.log('Bolus Advice:', recommendations.manualBolus);
```

## API Reference

### Main Class

#### `new LoopKit(settings)`

Creates a new LoopKit instance with the specified algorithm configuration.

**Parameters:**
- `settings` (Object, optional): Algorithm configuration object. Uses default values if not provided.

#### `loop.recommend(data)`

Generates insulin dosing recommendations using the complete Loop algorithm.

**Parameters:**
- `data.sgvData` (Array): Glucose readings with timestamps
- `data.treatments` (Array): Treatment history (insulin, carbs, temp basals)
- `data.profile` (Object): User profile containing basal rates, insulin sensitivity, and carb ratios
- `data.iob` (Number, optional): Current IOB. Will be calculated if not provided
- `data.cob` (Number, optional): Current COB. Will be calculated if not provided

**Returns:** Object with `tempBasal`, `automaticDose`, and `manualBolus` recommendations

#### `loop.predict(data)`

Generates glucose predictions for the next 6 hours using insulin effects, carbohydrate absorption, and glucose momentum.

**Parameters:** Same as `recommend()

**Returns:** Array of prediction objects with timestamps, predicted glucose values, and effect breakdowns

#### `loop.calculateIOB(treatments, profile, currentTime)`

Calculates current Insulin on Board using exponential decay curves.

**Parameters:**
- `treatments` (Array): Treatment history containing insulin deliveries and temp basals
- `profile` (Object): User profile with basal schedule
- `currentTime` (Number): Current timestamp in milliseconds

**Returns:** Number representing units of active insulin

#### `loop.calculateCOB(treatments, profile, currentTime)`

Calculates current Carbohydrates on Board using absorption models.

**Parameters:**
- `treatments` (Array): Treatment history containing carbohydrate entries
- `profile` (Object): User profile with carb ratio schedule
- `currentTime` (Number): Current timestamp in milliseconds

**Returns:** Number representing grams of unabsorbed carbohydrates

### Individual Components

Access specific algorithm components independently:

```javascript
const { InsulinMath, CarbMath } = require('@lsandini/loopkit-js');

// Use individual components without creating a LoopKit instance
const iob = InsulinMath.calculateIOB(treatments, profile, Date.now());
const cob = CarbMath.calculateCOB(treatments, profile, Date.now());
```

## Data Formats

### Glucose Readings
```javascript
{
  sgv: 120,                    // Blood glucose in mg/dL
  date: new Date('2025-01-01T12:00:00Z'), // JavaScript Date object
  direction: "Flat"            // Optional: "DoubleUp", "SingleUp", "FortyFiveUp", etc.
}
```

### Treatment Records
```javascript
// Insulin bolus
{
  insulin: 2.5,                              // Units delivered
  created_at: '2025-01-01T12:00:00Z',        // ISO timestamp string
  eventType: 'Correction Bolus'              // Description
}

// Carbohydrate entry
{
  carbs: 45,                                 // Grams consumed
  created_at: '2025-01-01T12:00:00Z',        // ISO timestamp string
  eventType: 'Meal Bolus',                   // Description
  absorptionTime: 180                        // Minutes (optional)
}

// Temporary basal rate
{
  rate: 1.5,                                 // U/hr
  duration: 30,                              // Minutes
  created_at: '2025-01-01T12:00:00Z',        // ISO timestamp string
  eventType: 'Temp Basal'
}
```

### User Profile
```javascript
{
  defaultProfile: "default",
  store: {
    "default": {
      // Basal insulin rates throughout the day
      basal: [
        { time: "00:00", value: 0.8 },         // 0.8 U/hr from midnight
        { time: "06:00", value: 1.2 },         // 1.2 U/hr from 6 AM
        { time: "12:00", value: 1.0 },         // 1.0 U/hr from noon
        { time: "18:00", value: 0.9 }          // 0.9 U/hr from 6 PM
      ],
      
      // Insulin sensitivity factor (ISF) - mg/dL per unit
      sens: [
        { time: "00:00", value: 50 },          // 50 mg/dL drop per unit
        { time: "06:00", value: 45 }           // 45 mg/dL drop per unit (less sensitive morning)
      ],
      
      // Carbohydrate ratio (CR) - grams per unit
      carbratio: [
        { time: "00:00", value: 12 },          // 12g carbs per unit
        { time: "06:00", value: 10 }           // 10g carbs per unit (breakfast)
      ]
    }
  }
}
```

## Algorithm Settings

### Dosing Strategies
- `tempBasalOnly` - Adjusts insulin delivery using temporary basal rates only (safer, slower response)
- `automaticBolus` - Combines temporary basal rates with automated micro-boluses (faster response, requires more safety considerations)

### Retrospective Correction Methods
The algorithm learns from previous prediction accuracy to improve future forecasts:

- `standard` - Applies simple corrections based on recent prediction errors. Suitable for most use cases.
- `integral` - Uses a PID controller approach to learn from persistent prediction biases over time. More sophisticated but requires careful tuning.

Retrospective correction compares previous glucose predictions with actual observed values, then applies learned corrections to improve the accuracy of future predictions.

### Insulin Models
Configure insulin action curves for different insulin types:
- `actionDuration` - Total duration of insulin action (minutes)
- `peakTime` - Time to peak insulin activity (minutes)
- Built-in support for Fiasp (55min peak), Novolog (75min peak)

### Safety Parameters
- `maxBasalRate` - Maximum temporary basal rate allowed (U/hr)
- `maxBolus` - Maximum automatic bolus size (units)  
- `suspendThreshold` - Glucose level below which insulin delivery is suspended (mg/dL)
- `correctionRange` - Target glucose range for algorithm corrections (mg/dL)

## Usage Examples

The `/examples` directory contains comprehensive demonstrations:

- `basic-example.js` - IOB and COB calculations with clinical interpretation
- `prediction-example.js` - Glucose prediction generation and analysis
- `full-example.js` - Complete Loop algorithm workflow
- `standalone-demo.js` - Self-contained demonstration with realistic scenarios
- `sample-data.js` - Example data formats and helper functions

Run any example with: `npm run example:basic`, `npm run example:predict`, `npm run example:full`, or `npm run example:demo`

## Testing

```bash
npm test
npm run test:coverage
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Add tests for new functionality
4. Ensure all tests pass
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Medical Disclaimer

**This software is strictly for educational and research purposes.** It implements mathematical algorithms used in diabetes technology research but:

- **Is NOT a medical device**
- **Has NOT been clinically validated**  
- **Must NEVER be used for actual diabetes management**
- **Should NOT influence real treatment decisions**

Diabetes management requires qualified medical supervision. Always consult certified healthcare professionals for any diabetes-related medical decisions.

## Acknowledgments

This implementation is based on:

- **Loop Community**: The iOS Loop app and its algorithms
- **LoopKit Framework**: Swift implementation and mathematical models
- **Walsh insulin curves**: Established pharmacokinetic models for insulin action

This is an educational JavaScript port of existing algorithms, not original research.