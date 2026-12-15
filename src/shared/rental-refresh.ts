import type { RentalItem } from '@/domain/rental';

/** 기본 갱신 주기는 유지하되, 실제로 보고 있는 목록만 최신으로 유지한다. */
export function rentalReaders(tab: 'items' | 'mine', focused: boolean, signedIn: boolean) {
  return { catalog: focused && tab === 'items', mine: focused && tab === 'mine' && signedIn };
}

export function rentalInterval(errorCode?: string) {
  if (!errorCode) return 15_000;
  if (['UNAUTHENTICATED', 'FORBIDDEN', 'NOT_FOUND', 'NOT_CONFIGURED'].includes(errorCode)) return false;
  return errorCode === 'RATE_LIMITED' ? 60_000 : 15_000;
}

/** 신청 도중 갱신된 재고, 대여 한도, 연계 가능 여부를 최종 확인 화면에도 적용한다. */
export function rentalAvailability(rows: RentalItem[], id: string, qty: number, linkedId: string) {
  const current = rows.find((row) => row.id === id);
  const limit = current ? Math.min(current.available, current.maxQuantity) : 0;
  const linked = linkedId ? rows.find((row) => row.id === linkedId) : undefined;
  let reason = '';
  if (!current) reason = '대여할 수 없는 물품입니다. 목록에서 다른 물품을 선택해 주세요.';
  else if (qty > limit || qty < 1) reason = `지금 대여 가능한 수량은 ${limit}개입니다.`;
  else if (linkedId && (!linked || linked.available < 1 || !current.linkedIds.includes(linkedId)))
    reason = '연계 물품을 대여할 수 없습니다. 선택을 변경해 주세요.';
  return { current, linked, limit, reason };
}
