/**
 * Sample data for LoopKit-JS examples
 * Contains realistic values for testing and development
 */

'use strict';

// Current timestamp for consistent examples
const now = Date.now();
const fiveMinutesAgo = now - (5 * 60 * 1000);
const oneHourAgo = now - (60 * 60 * 1000);
const twoHoursAgo = now - (2 * 60 * 60 * 1000);
const threeHoursAgo = now - (3 * 60 * 60 * 1000);

/**
 * Sample LoopKit settings configuration
 */
const sampleSettings = {
  // Glucose thresholds
  suspendThreshold: 80,              // mg/dL - suspend insulin delivery below this
  correctionRange: {
    low: 100,                        // mg/dL - target range low
    high: 110                        // mg/dL - target range high  
  },
  
  // Insulin model parameters
  insulinActionDuration: 360,        // minutes (6 hours total duration)
  insulinPeakTime: 75,              // minutes (peak activity time)
  
  // Safety limits
  maxBolus: 10,                     // maximum bolus units
  maxBasalRate: 3,                  // maximum basal rate U/hr
  
  // Algorithm behavior
  dosingStrategy: 'tempBasalOnly',   // 'tempBasalOnly' or 'automaticBolus'
  retrospectiveCorrection: 'standard', // 'standard' or 'integral'
  partialApplicationFactor: 0.3,
  
  // Profile data (can also be passed via separate profile object)
  basalRates: [
    { time: '00:00', value: 0.8 },   // Overnight basal
    { time: '06:00', value: 1.2 },   // Dawn phenomenon
    { time: '09:00', value: 1.0 },   // Morning
    { time: '12:00', value: 1.1 },   // Lunch
    { time: '15:00', value: 1.0 },   // Afternoon
    { time: '18:00', value: 0.9 },   // Evening
    { time: '22:00', value: 0.8 }    // Night
  ],
  
  insulinSensitivity: [
    { time: '00:00', value: 50 },    // 50 mg/dL per unit overnight
    { time: '06:00', value: 45 },    // Less sensitive in morning
    { time: '12:00', value: 50 },    // Normal during day
    { time: '18:00', value: 55 }     // More sensitive evening
  ],
  
  carbRatio: [
    { time: '00:00', value: 12 },    // 12g carbs per unit overnight
    { time: '06:00', value: 10 },    // 10g carbs per unit breakfast
    { time: '12:00', value: 12 },    // 12g carbs per unit lunch
    { time: '18:00', value: 14 }     // 14g carbs per unit dinner
  ]
};

/**
 * Sample user profile in Nightscout format
 */
const sampleProfile = {
  defaultProfile: 'default',
  store: {
    default: {
      basal: [
        { time: '00:00', value: 0.8 },
        { time: '06:00', value: 1.2 },
        { time: '09:00', value: 1.0 },
        { time: '12:00', value: 1.1 },
        { time: '15:00', value: 1.0 },
        { time: '18:00', value: 0.9 },
        { time: '22:00', value: 0.8 }
      ],
      
      sens: [
        { time: '00:00', value: 50 },
        { time: '06:00', value: 45 },
        { time: '12:00', value: 50 },
        { time: '18:00', value: 55 }
      ],
      
      carbratio: [
        { time: '00:00', value: 12 },
        { time: '06:00', value: 10 },
        { time: '12:00', value: 12 },
        { time: '18:00', value: 14 }
      ]
    }
  }
};

/**
 * Sample glucose data (SGV readings)
 * Represents realistic glucose trend over time
 */
const sampleGlucoseData = [
  // Current reading
  { sgv: 145, date: new Date(now) },
  
  // Recent history (every 5 minutes)
  { sgv: 142, date: new Date(now - 5 * 60 * 1000) },
  { sgv: 140, date: new Date(now - 10 * 60 * 1000) },
  { sgv: 138, date: new Date(now - 15 * 60 * 1000) },
  { sgv: 135, date: new Date(now - 20 * 60 * 1000) },
  { sgv: 133, date: new Date(now - 25 * 60 * 1000) },
  { sgv: 130, date: new Date(now - 30 * 60 * 1000) },
  
  // 1 hour ago
  { sgv: 125, date: new Date(oneHourAgo) },
  { sgv: 122, date: new Date(oneHourAgo - 5 * 60 * 1000) },
  { sgv: 120, date: new Date(oneHourAgo - 10 * 60 * 1000) },
  { sgv: 118, date: new Date(oneHourAgo - 15 * 60 * 1000) },
  
  // 2 hours ago  
  { sgv: 115, date: new Date(twoHoursAgo) },
  { sgv: 112, date: new Date(twoHoursAgo - 15 * 60 * 1000) },
  { sgv: 110, date: new Date(twoHoursAgo - 30 * 60 * 1000) },
  
  // 3 hours ago
  { sgv: 108, date: new Date(threeHoursAgo) },
  { sgv: 105, date: new Date(threeHoursAgo - 15 * 60 * 1000) },
  { sgv: 102, date: new Date(threeHoursAgo - 30 * 60 * 1000) }
];

/**
 * Sample treatment data
 * Includes insulin boluses, carb entries, and temp basals
 */
const sampleTreatments = [
  // Recent correction bolus
  {
    insulin: 1.5,
    created_at: new Date(now - 15 * 60 * 1000).toISOString(),
    timestamp: now - 15 * 60 * 1000,
    eventType: 'Correction Bolus',
    notes: 'High glucose correction'
  },
  
  // Lunch bolus and carbs (2 hours ago)
  {
    insulin: 4.2,
    carbs: 42,
    created_at: new Date(twoHoursAgo).toISOString(),
    timestamp: twoHoursAgo,
    eventType: 'Meal Bolus',
    notes: 'Lunch: sandwich and apple'
  },
  
  // Temp basal from 1 hour ago (30 min duration)
  {
    rate: 1.8,
    duration: 30,
    created_at: new Date(oneHourAgo).toISOString(),
    timestamp: oneHourAgo,
    eventType: 'Temp Basal',
    notes: 'High glucose temp basal'
  },
  
  // Breakfast bolus and carbs (3 hours ago)
  {
    insulin: 3.5,
    carbs: 35,
    created_at: new Date(threeHoursAgo).toISOString(),
    timestamp: threeHoursAgo,
    eventType: 'Meal Bolus',
    notes: 'Breakfast: oatmeal with fruit'
  },
  
  // Previous temp basal (ended)
  {
    rate: 0.5,
    duration: 60,
    created_at: new Date(threeHoursAgo - 30 * 60 * 1000).toISOString(),
    timestamp: threeHoursAgo - 30 * 60 * 1000,
    eventType: 'Temp Basal',
    notes: 'Low basal for exercise'
  }
];

/**
 * Complete data object ready for predict() and recommend() methods
 */
const sampleLoopData = {
  sgvData: sampleGlucoseData,
  treatments: sampleTreatments,
  profile: sampleProfile,
  // IOB and COB will be calculated automatically if not provided
  // iob: 2.3,
  // cob: 15
};

/**
 * Alternative minimal dataset for basic testing
 */
const minimalData = {
  settings: {
    insulinActionDuration: 360,
    insulinPeakTime: 75,
    maxBolus: 10,
    dosingStrategy: 'tempBasalOnly',
    basalRates: [{ time: '00:00', value: 1.0 }],
    insulinSensitivity: [{ time: '00:00', value: 50 }],
    carbRatio: [{ time: '00:00', value: 10 }]
  },
  
  profile: {
    defaultProfile: 'default',
    store: {
      default: {
        basal: [{ time: '00:00', value: 1.0 }],
        sens: [{ time: '00:00', value: 50 }],
        carbratio: [{ time: '00:00', value: 10 }]
      }
    }
  },
  
  glucose: [
    { sgv: 120, date: new Date() },
    { sgv: 115, date: new Date(Date.now() - 5 * 60 * 1000) }
  ],
  
  treatments: [
    {
      insulin: 2.0,
      created_at: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      eventType: 'Correction Bolus'
    }
  ]
};

// Export all sample data
module.exports = {
  sampleSettings,
  sampleProfile,
  sampleGlucoseData,
  sampleTreatments,
  sampleLoopData,
  minimalData,
  
  // Helper functions for generating test data
  generateGlucoseReading: (value, minutesAgo = 0) => ({
    sgv: value,
    date: new Date(Date.now() - minutesAgo * 60 * 1000)
  }),
  
  generateBolus: (insulin, minutesAgo = 0, carbs = 0) => ({
    insulin,
    carbs: carbs || undefined,
    created_at: new Date(Date.now() - minutesAgo * 60 * 1000).toISOString(),
    eventType: carbs ? 'Meal Bolus' : 'Correction Bolus'
  }),
  
  generateTempBasal: (rate, duration, minutesAgo = 0) => ({
    rate,
    duration,
    created_at: new Date(Date.now() - minutesAgo * 60 * 1000).toISOString(),
    eventType: 'Temp Basal'
  })
};