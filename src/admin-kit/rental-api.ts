import { httpRequest } from '@/api/http';
import type { RentalItem, RentalRecord } from '@/domain/rental';
import type { DeskView, Handover, Stock } from './rental-desk';

type Desk = { items: RentalItem[]; loans: RentalRecord[] };
const root = '/admin/rentals';
export const rentalDeskApi = {
  read: (view: DeskView) => httpRequest<Desk>('GET', root, { query: { view } }),
  handover: (id: string, action: Handover) =>
    httpRequest('POST', root + '/' + encodeURIComponent(id) + '/handover', { body: { action } }),
  save: (body: Stock, id?: string) =>
    id
      ? httpRequest('PUT', root + '/items/' + encodeURIComponent(id), { body })
      : httpRequest('POST', root + '/items', { body }),
};
