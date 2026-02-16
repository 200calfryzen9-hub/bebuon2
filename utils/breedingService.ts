import { Cow, BreedingEvent, EventType, BreedingStatus, DashboardAlert, Settings } from '../types';
import { GESTATION_DAYS, ESTRUS_CYCLE_DAYS } from '../constants';

// Simple date helpers
export const parseDate = (dateStr: string) => new Date(dateStr);
export const formatDate = (date: Date) => date.toISOString().split('T')[0]; // Returns YYYY-MM-DD for internal storage

// Japanese Date Formatter
export const formatDateJP = (dateInput: string | Date, style: 'long' | 'short' | 'year_only' = 'long') => {
  if (!dateInput) return '---';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  
  // Intl.DateTimeFormat is reliable for Era (Reiwa, etc.)
  try {
    if (style === 'year_only') {
        // e.g., 令和5年
        return new Intl.DateTimeFormat('ja-JP-u-ca-japanese', { year: 'numeric', era: 'long' }).format(date);
    }
    
    if (style === 'short') {
       // e.g., R7.2.26
       // Custom formatting because Intl short often gives H/R but format varies by browser
       // Let's rely on calculation for simple R/H/S format or just use the long format with simplified string
       const eraDate = new Intl.DateTimeFormat('ja-JP-u-ca-japanese', { year: 'numeric', month: 'numeric', day: 'numeric' }).format(date);
       // Simplify "令和7年2月26日" to "R7.2.26" manually if needed, or just return the standard Japanese format
       return eraDate;
    }

    // Default 'long': 令和7年2月26日
    return new Intl.DateTimeFormat('ja-JP-u-ca-japanese', { dateStyle: 'long' }).format(date);
  } catch (e) {
    // Fallback
    return date.toLocaleDateString('ja-JP');
  }
};

export const addDays = (date: Date, days: number) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};
export const daysBetween = (d1: Date, d2: Date) => {
  const oneDay = 24 * 60 * 60 * 1000;
  return Math.round((d1.getTime() - d2.getTime()) / oneDay);
};

// Calculate expected calving date based on "Month-3, Day+10" rule (roughly +285 days)
export const calculateExpectedCalvingDate = (inseminationDate: string): string => {
  const date = parseDate(inseminationDate);
  return formatDate(addDays(date, GESTATION_DAYS));
};

// Logic to generate alerts based on cow status and events
export const generateAlerts = (cows: Cow[], settings: Settings): DashboardAlert[] => {
  const alerts: DashboardAlert[] = [];
  const today = new Date();

  // 0. System Alert: Sync Config Missing
  if (!settings.sync || !settings.sync.enabled) {
      alerts.push({
          id: 'system-sync-warning',
          cowId: 'system', // Dummy ID
          cowName: 'システム通知',
          type: 'URGENT',
          message: 'データ共有設定が未完了です。「設定」タブから同期設定を行ってください。',
          date: formatDate(today),
          daysDiff: 0
      });
  }

  cows.forEach(cow => {
    // 1. Calving Alerts (14, 7, 0 days before)
    if (cow.expectedCalvingDate && (cow.status === BreedingStatus.PREGNANT || cow.status === BreedingStatus.CALVING_SOON)) {
      const due = parseDate(cow.expectedCalvingDate);
      const diff = daysBetween(due, today);

      if (diff >= 0 && diff <= 14) {
        alerts.push({
          id: `calving-${cow.id}`,
          cowId: cow.id,
          cowName: cow.name,
          type: diff <= 3 ? 'URGENT' : 'WARNING',
          message: `分娩予定まであと${diff}日`,
          date: cow.expectedCalvingDate,
          daysDiff: diff
        });
      } else if (diff < 0) {
        alerts.push({
          id: `calving-overdue-${cow.id}`,
          cowId: cow.id,
          cowName: cow.name,
          type: 'URGENT',
          message: `分娩予定日を超過しています (${Math.abs(diff)}日)`,
          date: cow.expectedCalvingDate,
          daysDiff: diff
        });
      }
    }

    // 2. Estrus Return Alerts (21 days, 42 days check)
    if (cow.status === BreedingStatus.INSEMINATED && cow.lastInseminationDate) {
      const insDate = parseDate(cow.lastInseminationDate);
      const daysSince = daysBetween(today, insDate);
      
      // Check around 21 days (+/- 2 days)
      if (Math.abs(daysSince - 21) <= 2) {
        alerts.push({
          id: `estrus-21-${cow.id}`,
          cowId: cow.id,
          cowName: cow.name,
          type: 'INFO',
          message: `再発情確認 (21日目目安)`,
          date: formatDate(today),
          daysDiff: 0
        });
      }
      // Check around 42 days (+/- 2 days)
      if (Math.abs(daysSince - 42) <= 2) {
        alerts.push({
          id: `estrus-42-${cow.id}`,
          cowId: cow.id,
          cowName: cow.name,
          type: 'INFO',
          message: `再発情確認 (42日目目安)`,
          date: formatDate(today),
          daysDiff: 0
        });
      }
    }

    // 3. Empty/Open Cow Alerts (Needs insemination)
    if ((cow.status === BreedingStatus.EMPTY || cow.status === BreedingStatus.RECOVERY) && cow.lastCalvingDate) {
      const lastCalve = parseDate(cow.lastCalvingDate);
      const daysOpen = daysBetween(today, lastCalve);

      if (daysOpen >= settings.firstInseminationDays && !cow.lastInseminationDate) {
        alerts.push({
          id: `empty-${cow.id}`,
          cowId: cow.id,
          cowName: cow.name,
          type: 'WARNING',
          message: `分娩後${daysOpen}日経過。種付け推奨時期です。`,
          date: formatDate(today),
          daysDiff: daysOpen
        });
      } else if (daysOpen >= settings.firstInseminationDays && cow.lastInseminationDate) {
         // Check if last insemination was a long time ago but no pregnancy check?
         // Logic omitted for brevity, but this is where it would go.
      }
    }
  });

  return alerts.sort((a, b) => (a.type === 'URGENT' ? -1 : 1));
};

export const calculateKPIs = (cows: Cow[]) => {
    // Simplified KPI logic
    let totalEmptyDays = 0;
    let count = 0;
    
    cows.forEach(c => {
        if(c.lastCalvingDate && c.lastInseminationDate) {
             const days = daysBetween(parseDate(c.lastInseminationDate), parseDate(c.lastCalvingDate));
             if(days > 0) {
                 totalEmptyDays += days;
                 count++;
             }
        }
    });

    return {
        avgEmptyDays: count ? Math.round(totalEmptyDays / count) : 0,
    };
};

export interface CalendarEvent {
    date: string;
    type: 'CALVING' | 'ESTRUS_CHECK' | 'CIDR_REMOVAL' | 'CIDR_ESTRUS' | 'PG_INJECTION' | 'PG_ESTRUS' | 'GENERAL';
    title: string;
    cowId?: string;
    color: string;
}

export const getCalendarEvents = (cows: Cow[]): CalendarEvent[] => {
    const events: CalendarEvent[] = [];
    
    cows.forEach(cow => {
      // 1. Expected Calving
      if (cow.expectedCalvingDate) {
          events.push({ 
              date: cow.expectedCalvingDate, 
              type: 'CALVING', 
              title: `分娩: ${cow.name}`, 
              cowId: cow.id,
              color: 'bg-red-500'
          });
      }

      // 2. Estrus Check (21 & 42 days)
      if (cow.lastInseminationDate && (cow.status === BreedingStatus.INSEMINATED)) {
          const insDate = parseDate(cow.lastInseminationDate);
          
          events.push({ 
              date: formatDate(addDays(insDate, 21)), 
              type: 'ESTRUS_CHECK', 
              title: `再発情(21日): ${cow.name}`, 
              cowId: cow.id,
              color: 'bg-blue-400'
          });
          
          events.push({ 
              date: formatDate(addDays(insDate, 42)), 
              type: 'ESTRUS_CHECK', 
              title: `再発情(42日): ${cow.name}`, 
              cowId: cow.id,
              color: 'bg-blue-300'
          });
      }

      // 3. CIDR Events (Tombo)
      // Find latest CIDR insertion
      const cidrEvents = cow.events.filter(e => e.type === EventType.CIDR_INSERTION);
      if (cidrEvents.length > 0) {
          // Sort by date desc
          cidrEvents.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
          const latestCidr = cidrEvents[0];
          
          // Only if we have a planned removal date
          if (latestCidr.metadata?.plannedRemovalDate) {
               events.push({
                   date: latestCidr.metadata.plannedRemovalDate, 
                   type: 'CIDR_REMOVAL',
                   title: `トンボ抜: ${cow.name}`,
                   cowId: cow.id,
                   color: 'bg-purple-500'
               });
               
               // Expected Estrus 2.5 days after removal (Round to 3 days for calendar visual)
               const removalDate = parseDate(latestCidr.metadata.plannedRemovalDate);
               events.push({
                   date: formatDate(addDays(removalDate, 3)),
                   type: 'CIDR_ESTRUS',
                   title: `トンボ後発情: ${cow.name}`,
                   cowId: cow.id,
                   color: 'bg-pink-500'
               });
          }
      }

      // 4. PG Events
      const pgEvents = cow.events.filter(e => e.type === EventType.PG_INJECTION);
      if (pgEvents.length > 0) {
          pgEvents.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
          const latestPg = pgEvents[0];
          
          // PG Induced Estrus ~3 days later
          const pgDate = parseDate(latestPg.date);
          events.push({
              date: formatDate(addDays(pgDate, 3)),
              type: 'PG_ESTRUS',
              title: `PG後発情: ${cow.name}`,
              cowId: cow.id,
              color: 'bg-pink-500'
          });
      }
    });

    return events;
};