import { httpRequest } from '@/api/http';
import type { RentalApi } from '@/domain/rental';
export const rentalApi: RentalApi = {
  catalog: () => httpRequest('GET', '/rentals/items'),
  mine: () => httpRequest('GET', '/me/rentals'),
  apply: (body) => httpRequest('POST', '/me/rentals', { body }),
  cancel: (id) => httpRequest('POST', '/me/rentals/' + encodeURIComponent(id) + '/cancel'),
};
