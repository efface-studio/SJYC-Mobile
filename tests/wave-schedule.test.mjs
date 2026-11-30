import assert from 'node:assert/strict';
import test from 'node:test';
import { nextSchedule, seoulDateTime, withSchedulePart } from '../src/admin-kit/app-updates/schedule-time.ts';

test('새 예약은 한국시간 자정과 월 경계를 넘어도 미래의 다음 30분이다', () => {
  assert.equal(seoulDateTime(nextSchedule(Date.parse('2026-11-30T23:58:11+09:00'))), '2026-12-01T00:00');
  assert.equal(seoulDateTime(nextSchedule(Date.parse('2026-12-01T00:00:00+09:00'))), '2026-12-01T00:30');
});
test('선택기에서 변경한 날짜 또는 시간만 한국시간 기준으로 확정한다', () => {
  const old = new Date('2026-12-01T00:30:00+09:00');
  const choice = new Date('2026-12-08T03:45:00Z');
  assert.equal(seoulDateTime(withSchedulePart(old, choice, 'date')), '2026-12-08T00:30');
  assert.equal(seoulDateTime(withSchedulePart(old, choice, 'time')), '2026-12-01T12:45');
});
