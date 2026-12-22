import { z } from 'zod';
import { memberNoSchema } from '@/domain/membership';
import { httpRequest } from './http';
import type { SpaceFormInput } from '@/domain/schemas';
import type { Space } from '@/domain/types';
import { IS_MOCK } from '@/config/env';

export interface PendingMember {
  id: string;
  name: string;
  birthDate: string;
  guardianName: string;
  guardianRelation: string;
  guardianConsentAt: string;
  kioskOnly: boolean;
}
export const proofMethods = ['서면 동의서', '방문 확인'] as const;
export type Evidence = (typeof proofMethods)[number];
export interface SpaceBlock {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  reason: string;
}
export type BlockInput = Omit<SpaceBlock, 'id'>;
export const bands = ['유아', '초등', '중등', '고등', '후기', '미확인', '성인'] as const;
export const visitPeople = z
  .array(
    z.object({
      memberNo: memberNoSchema,
      ageGroup: z.enum(bands),
      sex: z.enum(['남', '여']),
      residence: z.enum(['중구', '타지역']),
    }),
  )
  .min(1)
  .max(300)
  .refine((people) => new Set(people.map((p) => p.memberNo)).size === people.length);
export type Person = z.infer<typeof visitPeople>[number];
export type PersonDraft = { [K in keyof Person]: Person[K] | '' };
export const emptyPerson: PersonDraft = { memberNo: '', ageGroup: '', sex: '', residence: '' };
export interface VisitDetail {
  revision: number;
  program: string;
  people: Person[];
}
export interface UsageGroup {
  level: '전체' | '지점' | '카테고리' | '공간';
  branch: string;
  category: string;
  space: string;
  spaceId: string;
  visits: number;
  unique: number;
  total: number;
  local: number;
  other: number;
  counts: number[];
}
export interface UsageRecord {
  id: string;
  date: string;
  checkedInAt: string;
  checkedOutAt: string | null;
  usedBranch: string;
  usedCategory: string;
  usedSpaceName: string;
  usedReportProgram: string;
  count: number;
}
export type Period = { from: string; to: string; branch?: string };
export type ReportFormat = 'csv' | 'daily' | 'integrated';
export function reportName(range: Period, format: ReportFormat) {
  if (format === 'csv') return '시설이용실적_' + range.from + '_' + range.to + '.csv';
  if (format === 'daily') return range.to.slice(0, 7) + ' 전체실적.xlsx';
  return '중구청소년센터_' + range.to + '_통합실적관리.xlsx';
}

export function exportPath(range: Period, format: ReportFormat) {
  const query = new URLSearchParams({ from: range.from, to: range.to, format });
  if (range.branch) query.set('branch', range.branch);
  return '/admin/usage/export?' + query.toString();
}
const enc = encodeURIComponent;
const blocksPath = (id: string) => '/admin/spaces/' + enc(id) + '/blocks';

export const facilityApi = {
  pending: async () => (IS_MOCK ? [] : httpRequest<PendingMember[]>('GET', '/admin/membership/pending')),
  approve: (id: string, method: Evidence) =>
    httpRequest<{ memberNo: string }>('POST', '/admin/membership/' + enc(id) + '/approve', {
      body: { method, verified: true },
    }),
  qr: () => httpRequest<{ code: string; expiresAt: string }>('POST', '/me/membership/qr'),
  create: (body: SpaceFormInput) => httpRequest<Space>('POST', '/admin/spaces', { body }),
  remove: (id: string) => httpRequest<{ removed: boolean }>('DELETE', '/admin/spaces/' + enc(id)),
  reportPrograms: async () =>
    IS_MOCK ? ['시설 이용'] : httpRequest<string[]>('GET', '/admin/spaces/report-programs'),
  blocks: async (id: string, range: Period) =>
    IS_MOCK ? [] : httpRequest<SpaceBlock[]>('GET', blocksPath(id), { query: range }),
  block: (id: string, body: BlockInput) => httpRequest<SpaceBlock>('POST', blocksPath(id), { body }),
  unblock: (id: string, blockId: string) => httpRequest('DELETE', blocksPath(id) + '/' + enc(blockId)),
  usage: (range: Period) =>
    httpRequest<{ templatesAvailable: boolean; groups: UsageGroup[]; records: UsageRecord[] }>(
      'GET',
      '/admin/usage',
      { query: range },
    ),
  detail: (id: string) =>
    httpRequest<VisitDetail & { date: string; branch: string; space: string }>(
      'GET',
      '/admin/usage/' + enc(id),
    ),
  correct: (id: string, body: VisitDetail & { reason: string; void: boolean }) =>
    httpRequest<{ updated: boolean; count: number }>('PATCH', '/admin/usage/' + enc(id), { body }),
};
