import assert from 'node:assert/strict';
import test from 'node:test';
import {
  deskItems,
  deskLoans,
  handoverAction,
  itemForm,
  loanText,
  stockInput,
} from '../src/admin-kit/rental-desk.ts';
import { rentalAvailability, rentalInterval, rentalReaders } from '../src/shared/rental-refresh.ts';
import { rentalChoices } from '../src/core/domain/rental.ts';

const draft = {
  ...itemForm(),
  name: '체스 세트',
  category: '보드게임',
  pickup: '1층 안내',
  returnPlace: '1층 안내',
};
const item = { id: 'chess', ...stockInput(draft).value, available: 1, linkedIds: ['clock'] };
const clock = { ...item, id: 'clock', name: '체스 시계', linkedIds: [] };
const loan = {
  id: 'undisplayed-ABCD9876',
  status: 'pending',
  expiresAt: '2026-12-15T05:20:00.000Z',
  lines: [{ name: item.name, itemId: item.id, quantity: 1, primary: true }],
};
test('신청·현황 중 보이는 탭만 갱신하며 게스트의 개인 내역과 다른 화면은 요청하지 않는다', () => {
  assert.deepEqual(rentalReaders('items', true, true), { catalog: true, mine: false });
  assert.deepEqual(rentalReaders('mine', true, true), { catalog: false, mine: true });
  assert.deepEqual(rentalReaders('mine', true, false), { catalog: false, mine: false });
  for (const tab of ['mine', 'items'])
    assert.deepEqual(rentalReaders(tab, false, true), { catalog: false, mine: false });
  assert.equal(rentalInterval(), 15000);
  assert.equal(rentalInterval('RATE_LIMITED'), 60000);
  for (const code of ['UNAUTHENTICATED', 'FORBIDDEN', 'NOT_FOUND', 'NOT_CONFIGURED'])
    assert.equal(rentalInterval(code), false);
});
test('최종 신청 시 한도, 품절, 비공개 전환, 연계 설정 해제를 다시 확인한다', () => {
  const read = (items, amount = 1) => rentalAvailability(items, item.id, amount, clock.id).reason;
  assert.equal(read([item, clock]), '');
  assert.ok(read([clock]));
  assert.ok(read([item, { ...clock, available: 0 }]));
  assert.ok(read([{ ...item, linkedIds: [] }, clock]));
  assert.ok(read([{ ...item, available: 2 }, clock], 2));
  assert.ok(read([item, clock], 0));
  const reserved = [{ ...item, available: 0 }, clock];
  assert.ok(read(reserved));
  assert.equal(read(rentalChoices(reserved, loan)), '');
  assert.equal(reserved[0].available, 0);
});
test('수령 만료 시각부터 전달을 막고 대여 중인 경우에만 반납할 수 있다', () => {
  const expiry = Date.parse(loan.expiresAt);
  assert.equal(handoverAction(loan, expiry - 1), 'issue');
  assert.equal(handoverAction(loan, expiry), null);
  for (const expiresAt of [null, 'invalid', '']) assert.equal(handoverAction({ ...loan, expiresAt }), null);
  assert.equal(handoverAction({ ...loan, status: 'active' }, expiry), 'return');
  for (const status of ['returned', 'expired', 'cancelled'])
    assert.equal(handoverAction({ ...loan, status }), null);
});
test('기존 통합 응답에서도 처리 이력을 분리하고 접수번호 표시 범위와 물품명만 검색한다', () => {
  const returned = { ...loan, id: 'old', status: 'returned' };
  const data = [loan, returned];
  assert.deepEqual(deskLoans(data, 'current', ' abcd 9876 '), [loan]);
  assert.deepEqual(deskLoans(data, 'current', 'undisplayed'), []);
  assert.deepEqual(deskLoans(data, 'history', '체스세트'.normalize('NFD')), [returned]);
  assert.deepEqual(deskLoans(data, 'inventory', ''), []);
  assert.deepEqual(deskItems([item, clock], '체스 시'), [clock]);
  assert.deepEqual(deskItems([item, clock], '보드게임'), [item, clock]);
  assert.equal(loanText(loan), '체스 세트 1개');
});
test('편집값에서 식별자와 잔여 수량을 빼고 0개·비공개·회원 전용 설정을 보존한다', () => {
  const initial = { ...item, name: '세트', stock: 0, available: 0, published: false, membersOnly: true };
  const result = stockInput(itemForm(initial), initial.id);
  const { id, available, ...expected } = initial;
  assert.deepEqual(result, { value: expected });
  assert.equal(stockInput({ ...draft, name: ' 체스 ' }).value.name, '체스');
});
test('숫자와 필수 항목, 중복·자기 연계는 서버에 보내기 전에 거부한다', () => {
  const invalid = [
    { stock: '' },
    { stock: '1000' },
    { maxQuantity: '1.2' },
    { maxQuantity: '0' },
    { name: '  ' },
    { category: 'a'.repeat(61) },
    { returnPlace: '' },
    { pickupMinutes: '1e2' },
    { durationMinutes: '1441' },
    { linkedIds: ['a', 'a'] },
    { linkedIds: [item.id] },
    { linkedIds: Array.from({ length: 31 }, (_, i) => String(i)) },
  ];
  for (const patch of invalid) assert.ok(stockInput({ ...draft, ...patch }, item.id).error);
});
