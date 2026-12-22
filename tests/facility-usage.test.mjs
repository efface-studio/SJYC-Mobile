import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildSlots,
  clockKst,
  firstReservableDate,
  reservationWindowError,
  reservationPhase,
} from '../src/core/domain/space.ts';

test('한국 시각으로 당일 남은 시간과 토요일 마감 이후 다음 영업일을 선택한다', () => {
  const saturday = '2026-12-19';
  assert.equal(clockKst(new Date('2026-12-19T07:59:00Z')), '16:59');
  assert.equal(firstReservableDate(saturday, '16:59'), saturday);
  assert.equal(firstReservableDate(saturday, '17:00'), '2026-12-21');
  assert.equal(firstReservableDate('2026-12-20', '08:00'), '2026-12-21');
});

test('시설별 이용 상한과 부분 차단 구간을 적용하며 끝나는 시각의 다음 예약은 허용한다', () => {
  const day = '2026-12-21';
  const check = (start, end, max) => reservationWindowError(day, start, end, day, max, '10:05');
  assert.notEqual(check('10:00', '11:00', 3), null);
  assert.notEqual(check('11:00', '13:00', 1), null);
  assert.equal(check('11:00', '13:00', 2), null);
  const slots = buildSlots(day, [{ startTime: '11:30', endTime: '13:00' }]);
  assert.deepEqual(slots.filter((slot) => !slot.available).map((slot) => slot.start), ['11:00', '12:00']);
  assert.equal(slots.find((slot) => slot.start === '13:00').available, true);
});

test('예약 시작 10분, 입실, 종료 경계에서 목록과 상세가 같은 이용 상태를 사용한다', () => {
  const r = { status: 'approved', date: '2026-12-21', startTime: '23:00', endTime: '24:00' };
  const at = Date.parse('2026-12-21T23:10:00+09:00');
  assert.equal(reservationPhase(r, at - 1), 'reserved');
  assert.equal(reservationPhase(r, at), 'unclaimed');
  const released = { ...r, status: 'cancelled', noShowAt: new Date(at).toISOString() };
  assert.equal(reservationPhase(released, at), 'unclaimed');
  assert.equal(reservationPhase({ ...released, noShowAt: null }, at), 'cancelled');
  const current = { ...r, checkedInAt: new Date(at - 1).toISOString() };
  assert.equal(reservationPhase(current, at), 'inUse');
  assert.equal(reservationPhase(current, Date.parse('2026-12-22T00:00:00+09:00')), 'checkedOut');
});
