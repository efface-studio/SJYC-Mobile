import { Platform } from 'react-native';
import { useLiveSearch } from '~/shared/live-search';
import { openScreen } from '~/shared/navigation';
import { useQuery } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { api } from '@/api';
import { RESERVATION_FILTERS, RESERVATION_PHASE } from '@/domain/labels';
import { reservationPhase } from '@/domain/space';
import { todayKst } from '@/lib/format';
import {
  FilterChip,
  HeaderButton,
  NoPermission,
  PagedList,
  StatusBadge,
  searchBar,
  useCan,
} from '~/admin-kit/components';
import { sortOptions, usePaged, useStatusParam, type Sort } from '~/admin-kit/queries';
import { Chips, DateField, Gutter, ListRow, space } from '~/ds';

const SORTS = sortOptions('공간명순');
const DATE_MODES = [
  { value: 'all', label: '전체 날짜' },
  { value: 'pick', label: '날짜 지정' },
] as const;

export default function Reservations() {
  const allowed = useCan()('space.manage');
  const [status, setStatus, statusOpts] = useStatusParam<keyof typeof RESERVATION_FILTERS>(RESERVATION_FILTERS, '');
  const spaces = useQuery({
    queryKey: ['admin', 'spaces'],
    queryFn: () => api.admin.spaces.list(),
    enabled: allowed,
  });
  const spaceOpts = [
    { value: '', label: '전체 공간' },
    ...(spaces.data?.map((s) => ({ value: s.id, label: [s.branch, s.name].filter(Boolean).join(' · ') })) ??
      []),
  ];
  const [spaceId, setSpaceId] = useState('');
  const { day } = useLocalSearchParams<{ day?: string }>();
  const date = day === 'today' ? todayKst() : day && /^\d{4}-\d\d-\d\d$/.test(day) ? day : null;
  const setDate = (value: string | null) => router.setParams({ day: value ?? '' });
  const [q, setQ] = useLiveSearch();
  const [sort, setSort] = useState<Sort>('newest');
  const filters = {
    q: q || undefined,
    status: status || undefined,
    spaceId: spaceId || undefined,
    date: date ?? undefined,
    sort,
  };
  const paged = usePaged(
    ['admin', 'reservations', filters],
    (pageSize) => api.admin.spaces.reservations({ ...filters, pageSize }),
    allowed,
  );

  if (!allowed) {
    return (
      <>
        <Stack.Screen options={{ title: '예약·현장 이용' }} />
        <NoPermission />
      </>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: '예약·현장 이용',
          headerRight: () => <HeaderButton label="실적" onPress={() => openScreen('/usage')} />,
          headerTransparent: Platform.OS !== 'ios',
          headerSearchBarOptions: { hideWhenScrolling: false, placement: 'stacked', ...searchBar('신청자, 공간, 이용 목적', setQ) },
        }}
      />
      <PagedList
        paged={paged}
        chips={<Chips options={statusOpts} value={status} onChange={setStatus} />}
        tools={
          <>
            <FilterChip title="공간" value={spaceId} options={spaceOpts} onChange={setSpaceId} />
            <FilterChip
              title="이용 날짜"
              value={date === null ? 'all' : 'pick'}
              options={[...DATE_MODES]}
              display={date ?? '전체 날짜'}
              onChange={(mode) => setDate(mode === 'all' ? null : (date ?? todayKst()))}
            />
            <FilterChip title="정렬" value={sort} options={SORTS} onChange={setSort} />
          </>
        }
        below={
          date !== null ? (
            <Gutter style={{ paddingBottom: space.md }}>
              <DateField label="이용 날짜" value={date} onChange={setDate} />
            </Gutter>
          ) : undefined
        }
        emptyText="조건에 맞는 예약이 없습니다"
        renderRow={(r) => (
          <ListRow
            meta={`${r.date} · ${r.startTime}~${r.endTime}`}
            title={[r.branch, r.spaceName].filter(Boolean).join(' · ')}
            subtitle={
              r.applicantName +
              ' · ' +
              (r.checkedInAt ? '실제 ' + (r.actualCount ?? r.headcount) : '예약 ' + r.headcount) +
              '명'
            }
            trailing={<StatusBadge {...RESERVATION_PHASE[reservationPhase(r)]} />}
            onPress={() =>
              openScreen({
                pathname: '/reservations/[id]',
                params: { id: r.id, date: r.date, spaceId: r.spaceId },
              })
            }
          />
        )}
      />
    </>
  );
}
