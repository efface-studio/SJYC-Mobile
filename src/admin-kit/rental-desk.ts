import type { RentalItem, RentalRecord } from '@/domain/rental';

export type DeskView = 'current' | 'history' | 'inventory';
export type Stock = Omit<RentalItem, 'id' | 'available'>;
export type Handover = 'issue' | 'return';

export function handoverAction(loan: RentalRecord, now = Date.now()): Handover | null {
  if (loan.status === 'active') return 'return';
  if (loan.status === 'pending' && loan.expiresAt && Date.parse(loan.expiresAt) > now) return 'issue';
  return null;
}

export function loanText(loan: RentalRecord) {
  return loan.lines.map((line) => `${line.name} ${line.quantity}개`).join(', ');
}

const normalize = (s: string) => s.normalize('NFC').toLowerCase().replace(/\s/g, '');

export function deskLoans(records: RentalRecord[], view: DeskView, keyword: string) {
  if (view === 'inventory') return [];
  const term = normalize(keyword);
  return records.filter((row) => {
    const current = row.status === 'pending' || row.status === 'active';
    if ((view === 'current') !== current) return false;
    return (
      !term ||
      normalize(row.id.slice(-8)).includes(term) ||
      row.lines.some((line) => normalize(line.name).includes(term))
    );
  });
}

export function deskItems(items: RentalItem[], keyword: string) {
  const term = normalize(keyword);
  return term
    ? items.filter((i) => normalize(i.name).includes(term) || normalize(i.category).includes(term))
    : items;
}

export const stockNumbers = [
  ['stock', '전체 수량', 0, 999],
  ['maxQuantity', '1인 최대 수량', 1, 99],
  ['durationMinutes', '대여 시간(분)', 1, 1440],
  ['pickupMinutes', '수령 기한(분)', 1, 1440],
] as const;
export const stockText = [
  ['name', '물품명', 100],
  ['category', '분류', 60],
  ['description', '설명', 1200],
  ['pickup', '수령 장소', 100],
  ['returnPlace', '반납 장소', 100],
] as const;
type NumberKey = (typeof stockNumbers)[number][0];
export type ItemForm = Omit<Stock, NumberKey> & Record<NumberKey, string>;

export function itemForm(item?: RentalItem): ItemForm {
  return {
    name: item?.name ?? '',
    category: item?.category ?? '',
    description: item?.description ?? '',
    pickup: item?.pickup ?? '',
    returnPlace: item?.returnPlace ?? '',
    stock: String(item?.stock ?? 1),
    maxQuantity: String(item?.maxQuantity ?? 1),
    durationMinutes: String(item?.durationMinutes ?? 60),
    pickupMinutes: String(item?.pickupMinutes ?? 15),
    linkedIds: item?.linkedIds ?? [],
    published: item?.published ?? true,
    membersOnly: item?.membersOnly ?? false,
    selfService: item?.selfService ?? false,
  };
}

export function stockInput(form: ItemForm, id?: string): { value: Stock } | { error: string } {
  for (const [key, label, max] of stockText) {
    if (key !== 'description' && !form[key].trim()) return { error: `${label} 항목을 입력해 주세요.` };
    if (form[key].trim().length > max) return { error: `${label} 항목은 ${max}자 이내로 입력해 주세요.` };
  }
  for (const [key, label, min, max] of stockNumbers) {
    const text = form[key];
    if (!/^\d+$/.test(text) || Number(text) < min || Number(text) > max)
      return { error: `${label} 항목은 ${min}~${max} 사이의 정수로 입력해 주세요.` };
  }
  const links = new Set(form.linkedIds);
  if (links.size > 30 || links.size !== form.linkedIds.length || (id && links.has(id))) {
    return { error: '다른 물품을 최대 30개까지 중복 없이 선택해 주세요.' };
  }
  return {
    value: {
      name: form.name.trim(),
      category: form.category.trim(),
      description: form.description.trim(),
      pickup: form.pickup.trim(),
      returnPlace: form.returnPlace.trim(),
      stock: Number(form.stock),
      maxQuantity: Number(form.maxQuantity),
      durationMinutes: Number(form.durationMinutes),
      pickupMinutes: Number(form.pickupMinutes),
      linkedIds: [...links],
      published: form.published,
      membersOnly: form.membersOnly,
      selfService: form.selfService,
    },
  };
}
