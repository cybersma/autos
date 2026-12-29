// Schedule evaluator for CyberSMA Autos (driven every 5 minutes by cybersma-platform Cron).
// Returns an idempotent bucket string so each flow runs at most once per scheduled window.

const WEEKDAY_MAP = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function getLocalParts(nowSec, timezone = 'Asia/Ho_Chi_Minh') {
  const d = new Date(nowSec * 1000);
  let tz = timezone || 'Asia/Ho_Chi_Minh';
  let parts;
  try {
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hourCycle: 'h23',
    }).formatToParts(d);
  } catch {
    tz = 'Asia/Ho_Chi_Minh';
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hourCycle: 'h23',
    }).formatToParts(d);
  }
  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const hour = Number(map.hour === '24' ? 0 : map.hour);
  const minute = Number(map.minute || 0);
  return {
    tz,
    year: map.year,
    month: map.month,
    day: map.day,
    dateKey: `${map.year}-${map.month}-${map.day}`,
    hour,
    minute,
    totalMinutes: hour * 60 + minute,
    dayOfWeek: WEEKDAY_MAP[map.weekday] ?? 0,
    localTime: `${map.year}-${map.month}-${map.day} ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
  };
}

function parseTimeMinutes(timeStr, fallback = 8 * 60) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(timeStr || '').trim());
  if (!m) return fallback;
  const h = Math.min(23, Math.max(0, Number(m[1])));
  const min = Math.min(59, Math.max(0, Number(m[2])));
  return h * 60 + min;
}

export function evaluateScheduleBucket(triggerConfig = {}, nowSec = Math.floor(Date.now() / 1000)) {
  const cfg = triggerConfig && typeof triggerConfig === 'object' ? triggerConfig : {};
  const mode = String(cfg.mode || 'daily_at').toLowerCase();
  const local = getLocalParts(nowSec, cfg.timezone || 'Asia/Ho_Chi_Minh');

  if (mode === 'every_15m') {
    const slot = Math.floor(local.minute / 15) * 15;
    return {
      due: true,
      bucket: `15m:${local.dateKey}:${String(local.hour).padStart(2, '0')}:${String(slot).padStart(2, '0')}`,
      localTime: local.localTime,
    };
  }

  if (mode === 'every_30m') {
    const slot = Math.floor(local.minute / 30) * 30;
    return {
      due: true,
      bucket: `30m:${local.dateKey}:${String(local.hour).padStart(2, '0')}:${String(slot).padStart(2, '0')}`,
      localTime: local.localTime,
    };
  }

  if (mode === 'hourly') {
    return {
      due: true,
      bucket: `1h:${local.dateKey}:${String(local.hour).padStart(2, '0')}`,
      localTime: local.localTime,
    };
  }

  const targetMins = parseTimeMinutes(cfg.time, 8 * 60);
  const windowMatch = local.totalMinutes >= targetMins && local.totalMinutes < targetMins + 15;

  if (mode === 'weekly_at') {
    const targetDay = Math.min(6, Math.max(0, Number(cfg.dayOfWeek ?? 1)));
    const due = local.dayOfWeek === targetDay && windowMatch;
    return {
      due,
      bucket: due ? `weekly:${local.dateKey}:${String(targetMins)}` : '',
      localTime: local.localTime,
    };
  }

  // Default: daily_at
  const due = windowMatch;
  return {
    due,
    bucket: due ? `daily:${local.dateKey}:${String(targetMins)}` : '',
    localTime: local.localTime,
  };
}
