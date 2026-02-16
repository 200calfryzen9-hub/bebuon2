import React from 'react';
import { Settings } from './types';

export const DEFAULT_SETTINGS: Settings = {
  targetEmptyDays: 120,
  targetCalvingInterval: 400,
  firstInseminationDays: 60,
  sync: {
      enabled: false,
      familyId: '',
      firebaseConfigString: ''
  }
};

export const MOCK_BULLS = [
  "桃白鵬", 
  "白隆鵬", 
  "福晴茂", 
  "孔明桜", 
  "美津白鵬", 
  "桃百合"
];

// Helper to calculate Wagyu gestation (approx)
// Rule: Month - 3, Day + 10 (approx 285 days)
export const GESTATION_DAYS = 285;
export const ESTRUS_CYCLE_DAYS = 21;