import { api } from '@/api';
import type { Program } from '@/domain/types';

/** 서버의 페이지 한도(50건)와 관계없이 해당 월의 모든 일정을 표시한다. */
export function calendarQuery(month: string) {
  return {
    queryKey: ['programs', 'calendar', month] as const,
    queryFn: async () => {
      const programs: Program[] = [];
      for (let page = 1; ; page++) {
        const result = await api.programs.list({ month, page, pageSize: 50 });
        programs.push(...result.items);
        if (!result.items.length || programs.length >= result.total) return programs;
      }
    },
    staleTime: 60_000,
  };
}
