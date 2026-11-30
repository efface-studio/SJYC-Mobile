const minute = 60_000;
const koreaOffset = 9 * 60 * minute;

export function nextSchedule(now = Date.now()) {
  return new Date((Math.floor(now / (30 * minute)) + 1) * 30 * minute);
}

export function seoulDateTime(date: Date) {
  return new Date(date.getTime() + koreaOffset).toISOString().slice(0, 16);
}

export function withSchedulePart(current: Date, picked: Date, part: 'date' | 'time') {
  const previous = seoulDateTime(current);
  const choice = seoulDateTime(picked);
  const day = (part === 'date' ? choice : previous).slice(0, 10);
  const time = (part === 'time' ? choice : previous).slice(11);
  return new Date(day + 'T' + time + ':00+09:00');
}
