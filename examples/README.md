# LoopKit-JS Examples

Comprehensive usage examples demonstrating the LoopKit-JS automated insulin delivery algorithm library.

## About LoopKit-JS

LoopKit-JS is an educational JavaScript implementation of automated insulin delivery algorithms, based on the LoopKit v3.4 framework. This library provides:

- **IOB Calculations**: Track active insulin using established pharmacokinetic models
- **COB Calculations**: Model carbohydrate absorption with configurable profiles
- **Glucose Predictions**: Generate 6-hour forecasts incorporating insulin effects, carbohydrate absorption, and glucose momentum
- **Dosing Recommendations**: Calculate temporary basal rates and correction boluses using proven Loop algorithms

**⚠️ Educational Use Only**: This software is designed for learning and research. It is not intended for actual diabetes management.

## Getting Started

### Installation
```bash
npm install @lsandini/loopkit-js
```

### Local Development
```javascript
// For local development or testing
const LoopKit = require('../index.js'); // Adjust path as needed
```

### Running Examples
Each example can be run directly:
```bash
node basic-example.js
node prediction-example.js
node full-example.js
node standalone-demo.js
```

## Basic Usage Pattern

```javascript
const LoopKit = require('@lsandini/loopkit-js');

// 1. Initialize with algorithm settings
const loopkit = new LoopKit({
  insulinActionDuration: 360,     // Total insulin action (minutes)
  insulinPeakTime: 75,            // Peak insulin activity (minutes)
  maxBolus: 10,                   // Safety limit (units)
  dosingStrategy: 'tempBasalOnly', // Dosing approach
  correctionRange: { low: 100, high: 120 } // Target glucose range
});

// 2. Calculate current states
const iob = loopkit.calculateIOB(treatments, profile, Date.now());
const cob = loopkit.calculateCOB(treatments, profile, Date.now());

// 3. Generate glucose predictions
const predictions = loopkit.predict({
  sgvData: glucoseReadings,
  treatments: treatmentHistory,
  profile: userProfile
});

// 4. Get dosing recommendations
const recommendations = loopkit.recommend({
  sgvData: glucoseReadings,
  treatments: treatmentHistory,
  profile: userProfile
});
```

## Required Data Formats

All data must follow these exact formats for proper algorithm function.

### 1. Algorithm Settings

```javascript
const settings = {
  // Glucose thresholds
  suspendThreshold: 80,              // mg/dL - suspend below this
  correctionRange: {
    low: 100,                        // mg/dL - target low
    high: 110                        // mg/dL - target high  
  },
  
  // Insulin model
  insulinActionDuration: 360,        // minutes (6 hours)
  insulinPeakTime: 75,              // minutes
  
  // Safety limits
  maxBolus: 10,                     // units
  maxBasalRate: 3,                  // U/hr
  
  // Algorithm behavior
  dosingStrategy: 'tempBasalOnly',   // or 'automaticBolus'
  retrospectiveCorrection: 'standard', // or 'integral'
  partialApplicationFactor: 0.3,
  
  // Profile data (alternatively provided in separate profile object)
  basalRates: [...],                // See user profile format below
  insulinSensitivity: [...],        // See user profile format below  
  carbRatio: [...]                  // See user profile format below
};
```

### 2. User Profile (Nightscout Compatible)

```javascript
const profile = {
  defaultProfile: "default",
  store: {
    "default": {
      // Basal rates throughout the day
      basal: [
        { time: "00:00", value: 1.0 },   // 1.0 U/hr from midnight
        { time: "06:00", value: 1.2 },   // 1.2 U/hr from 6am
        { time: "12:00", value: 1.1 },   // 1.1 U/hr from noon
        { time: "18:00", value: 1.0 }    // 1.0 U/hr from 6pm
      ],
      
      // Insulin sensitivity factor (ISF)
      sens: [
        { time: "00:00", value: 50 }     // 50 mg/dL per unit
      ],
      
      // Carb ratio (CR) 
      carbratio: [
        { time: "00:00", value: 10 }     // 10g carbs per unit
      ]
    }
  }
};
```

### 3. Glucose Readings (CGM Data)

```javascript
const glucoseData = [
  {
    sgv: 120,                          // mg/dL
    date: new Date('2025-01-01T12:00:00Z')
  },
  {
    sgv: 118,
    date: new Date('2025-01-01T11:55:00Z') 
  }
  // Additional readings: 6+ hours of history recommended for optimal predictions
];
```

### 4. Treatment History

```javascript
const treatments = [
  // Insulin bolus
  {
    insulin: 2.5,                      // units
    created_at: '2025-01-01T11:30:00Z',
    eventType: 'Correction Bolus'
  },
  
  // Carb entry
  {
    carbs: 30,                         // grams
    created_at: '2025-01-01T11:00:00Z',
    eventType: 'Meal Bolus'
  },
  
  // Temp basal
  {
    rate: 2.0,                         // U/hr
    duration: 30,                      // minutes
    created_at: '2025-01-01T10:45:00Z',
    eventType: 'Temp Basal'
  }
];
```

### 5. Complete Dataset for Algorithm Functions

```javascript
const loopData = {
  sgvData: glucoseData,               // glucose readings array
  treatments: treatments,             // treatment history array
  profile: profile,                   // user profile object
  iob: 1.5,                          // Current IOB (optional - calculated automatically if omitted)
  cob: 25                            // Current COB (optional - calculated automatically if omitted)
};
```

## Example Files Overview

Each example demonstrates different aspects of the algorithm:

| File | Purpose | Complexity | Dependencies |
|------|---------|------------|-------------|
| `sample-data.js` | Realistic sample data and helper functions | - | None |
| `basic-example.js` | IOB/COB calculations with clinical interpretation | Beginner | sample-data.js |
| `prediction-example.js` | Glucose forecasting and trend analysis | Intermediate | sample-data.js |
| `full-example.js` | Complete Loop algorithm workflow | Advanced | sample-data.js |
| `standalone-demo.js` | Self-contained demonstration | Advanced | None (includes own data) |

**Recommended Learning Path**: Start with `basic-example.js`, progress through `prediction-example.js`, then `full-example.js`.

## API Reference

### Core Methods

#### `calculateIOB(treatments, profile, timestamp)`
Calculates Insulin on Board using exponential decay models.
- **Returns**: `number` - Active insulin units
- **treatments**: Array containing insulin boluses and temporary basal rates
- **profile**: User profile containing scheduled basal rates
- **timestamp**: Current time (milliseconds since epoch)

#### `calculateCOB(treatments, profile, timestamp)`
Calculates Carbohydrates on Board using absorption models.
- **Returns**: `number` - Unabsorbed carbohydrate grams
- **treatments**: Array containing carbohydrate entries
- **profile**: User profile containing carbohydrate ratios
- **timestamp**: Current time (milliseconds since epoch)

#### `predict(data)`
Generates glucose predictions for the next 6 hours.
- **Returns**: `Array` - Prediction objects with timestamps, glucose values, and effect breakdowns
- **data**: Complete dataset (glucose readings, treatments, profile, optional IOB/COB)

#### `recommend(data)`
Generates insulin dosing recommendations using the complete Loop algorithm.
- **Returns**: `Object` - Temporary basal rates, automatic doses, and manual bolus suggestions
- **data**: Complete dataset (glucose readings, treatments, profile, optional IOB/COB)

## Algorithm Output Formats

### Glucose Prediction Results
```javascript
[
  {
    timestamp: 1640174400000,         // Unix timestamp
    glucose: 115,                     // Predicted glucose mg/dL
    insulinEffect: -2.5,             // Insulin effect mg/dL
    carbEffect: 3.2,                 // Carb effect mg/dL
    momentumEffect: 0.8,             // Momentum effect mg/dL
    retrospectiveEffect: 0.5,        // Retrospective correction mg/dL
    totalEffect: 1.5,                // Net combined effect mg/dL
    cumulativeEffect: 12.3           // Total cumulative effect from baseline
  }
  // Additional predictions at 5-minute intervals for 6 hours (72 total predictions)
]
```

### Dosing Recommendation Results
```javascript
{
  tempBasal: {
    rate: 2.0,                       // U/hr
    duration: 30,                    // minutes
    // OR
    cancel: true                     // cancel current temp basal
  },
  
  automaticDose: {
    amount: 0.8,                     // Units for automatic delivery (if enabled)
    notice: "High glucose correction" // Explanation for dose
  },
  
  manualBolus: {
    amount: 1.5,                     // units recommended (not auto-delivered)
    notice: "Manual bolus recommendation"
  }
}
```

## Error Handling and Troubleshooting

### Exception Handling
The library provides descriptive error messages for common issues:

```javascript
try {
  const iob = loopkit.calculateIOB(treatments, profile, Date.now());
  const predictions = loopkit.predict(data);
  const recommendations = loopkit.recommend(data);
} catch (error) {
  console.error('Algorithm error:', error.message);
  
  // Check for specific error types
  if (error.message.includes('glucose')) {
    console.log('Verify glucose data format and timestamps');
  } else if (error.message.includes('profile')) {
    console.log('Check profile structure and required fields');
  }
}
```

### Common Issues
- **"No current glucose reading available"** - Ensure recent glucose data is provided
- **"Invalid profile format"** - Verify profile follows Nightscout schema
- **"Missing required settings"** - Check algorithm configuration parameters
- **Unexpected results** - Verify data timestamps and units (mg/dL vs mmol/L)

### Data Validation Tips
- Glucose values should be in mg/dL (70-400 typical range)
- Timestamps must be JavaScript Date objects or ISO strings
- Treatment doses should be in appropriate units (insulin: units, carbs: grams)
- Profile schedules require complete 24-hour coverage

## Understanding the Algorithm

### Mathematical Foundation
The LoopKit-JS algorithm implements established diabetes technology concepts:
- **Walsh insulin curves** for IOB calculations
- **Dynamic carbohydrate absorption** modeling
- **Glucose momentum** based on recent trends
- **Retrospective correction** for prediction accuracy improvement

### Clinical Considerations
While this is educational software, it models real clinical concepts:
- **Insulin sensitivity** varies throughout the day
- **Carbohydrate absorption** depends on meal composition and individual physiology
- **Safety margins** prevent dangerous dosing recommendations
- **Prediction accuracy** improves with consistent data quality

## Contributing to Development

This implementation is based on the LoopKit Swift framework v3.4. Contributions are welcome:

1. **Bug Reports**: Please include sample data and expected vs actual results
2. **Algorithm Improvements**: Reference clinical literature or Loop community discussions
3. **Documentation**: Help improve clarity and add clinical context
4. **Testing**: Additional test cases with varied scenarios

See the main repository for contribution guidelines.

## Medical Disclaimer and License

**⚠️ CRITICAL REMINDER**: This software is for educational purposes only. Never use for actual diabetes management without proper medical supervision.

**License**: MIT License - See LICENSE file for complete terms.