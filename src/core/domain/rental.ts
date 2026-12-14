export interface RentalItem {
  id: string;
  name: string;
  category: string;
  description: string;
  stock: number;
  available: number;
  maxQuantity: number;
  durationMinutes: number;
  pickupMinutes: number;
  pickup: string;
  returnPlace: string;
  linkedIds: string[];
  membersOnly: boolean;
  selfService: boolean;
  published: boolean;
}
export interface RentalRecord {
  id: string;
  status: 'active' | 'pending' | 'returned' | 'cancelled' | 'expired';
  createdAt: string;
  expiresAt: string | null;
  dueAt: string | null;
  pickup: string;
  returnPlace: string;
  lines: { itemId: string; name: string; quantity: number; primary: boolean }[];
}
export const loanLabels = {
  pending: '수령 대기',
  active: '대여 중',
  returned: '반납 완료',
  cancelled: '신청 취소',
  expired: '수령 기한 만료',
} as const;
export const ages = ['유아', '초등학생', '중학생', '고등학생', '학교밖청소년', '20~24세', '성인'] as const;
export type PartyRow = { age: (typeof ages)[number]; male: number; female: number };
export interface Guest {
  name: string;
  birthDate: string;
  phone: string;
  sex?: '남' | '여';
}
export interface LoanInput {
  requestId: string;
  itemId: string;
  quantity: number;
  linkedId?: string;
  replaceId?: string;
  party: PartyRow[];
}
export interface RentalApi {
  catalog(): Promise<RentalItem[]>;
  mine(): Promise<RentalRecord[]>;
  apply(input: LoanInput): Promise<RentalRecord>;
  cancel(id: string): Promise<unknown>;
}
export function rentalChoices(items: RentalItem[], replacement: RentalRecord | null) {
  if (!replacement) return items;
  return items.map((item) => ({
    ...item,
    available: item.available + (replacement.lines.find((line) => line.itemId === item.id)?.quantity ?? 0),
  }));
}
export const rentalTime = (value: string) =>
  new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
