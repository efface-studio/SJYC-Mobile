import { openScreen } from '~/shared/navigation';
import { SpacePhoto } from '~/user-kit/space-photo';
import { useQuery } from '@tanstack/react-query';

import { useState } from 'react';
import { api } from '@/api';
import { RESERVATION_MAX_DAYS_AHEAD, RESERVATION_MAX_HOURS } from '@/domain/space';
import { SelectField, Divider, Badge, Gutter, ListRow, QueryBoundary, Screen, Txt, space } from '~/ds';
import { Rows } from '~/user-kit';

export default function SpacesScreen() {
  const [branch, setBranch] = useState('');
  const spaces = useQuery({ queryKey: ['spaces'], queryFn: () => api.spaces.list() });
  const branches = [...new Set(spaces.data?.map((s) => s.branch ?? '중구청소년센터'))];
  const selected = branch || branches[0];
  return (
    <Screen onRefresh={() => spaces.refetch()}>
      <ListRow
        title="물품 대여"
        subtitle="대여 물품과 나의 대여 현황"
        onPress={() => openScreen('/rentals')}
      />
      <Divider />
      <Gutter style={{ gap: space.md, paddingVertical: space.lg }}>
        <Txt variant="title2" accessibilityRole="header">
          공간 예약
        </Txt>
        <Txt variant="caption" color="textSecondary">
          오늘부터 {RESERVATION_MAX_DAYS_AHEAD}일 이내 · 1시간 단위 · 즉시 확정
        </Txt>
        {!!branches.length && (
          <SelectField
            label="지점"
            value={selected ?? ''}
            onChange={setBranch}
            options={branches.map((value) => ({ value, label: value }))}
          />
        )}
      </Gutter>
      <QueryBoundary layout="program"
        query={spaces}
        isEmpty={(d) => d.length === 0}
        empty={{ title: '예약할 수 있는 공간이 없습니다' }}
      >
        {(data) => (
          <Rows>
            {data
              .filter((s) => (s.branch ?? '중구청소년센터') === selected)
              .map((s) => (
                <ListRow
                  key={s.id}
                  leading={<SpacePhoto space={s} compact />}
                  meta={`${s.floor} · 권장 ${s.capacity}명 · 최대 ${s.maxHours ?? RESERVATION_MAX_HOURS}시간`}
                  title={s.name}
                  subtitle={s.description}
                  trailing={s.reservable ? undefined : <Badge text="예약 중지" tone="warning" />}
                  onPress={() => openScreen(`/spaces/${s.id}`)}
                />
              ))}
          </Rows>
        )}
      </QueryBoundary>
    </Screen>
  );
}
