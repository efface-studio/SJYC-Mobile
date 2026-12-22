import { openScreen } from '~/shared/navigation';
import { useQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { api } from '@/api';
import { HeaderButton, NoPermission, Rows, StatusBadge, useCan } from '~/admin-kit/components';
import { ListRow, QueryBoundary, Screen } from '~/ds';

/** 공간 설정 목록 (웹 공간 예약 › 공간 설정) — 행을 누르면 공간별 설정 화면 */
export default function Spaces() {
  const allowed = useCan()('space.manage');
  const spaces = useQuery({
    queryKey: ['admin', 'spaces'],
    queryFn: () => api.admin.spaces.list(),
    enabled: allowed,
  });

  return (
    <>
      <Stack.Screen
        options={{
          title: '공간 설정',
          headerRight: allowed
            ? () => (
                <HeaderButton
                  label="등록"
                  onPress={() => openScreen({ pathname: '/more/space/[id]', params: { id: 'new' } })}
                />
              )
            : undefined,
        }}
      />
      {allowed ? (
        <Screen onRefresh={() => spaces.refetch()}>
          <QueryBoundary
            query={spaces}
            isEmpty={(d) => d.length === 0}
            empty={{ title: '등록된 공간이 없습니다' }}
          >
            {(list) => (
              <Rows
                items={list}
                rowKey={(s) => s.id}
                render={(s) => (
                  <ListRow
                    meta={[s.branch, s.category, s.floor].filter(Boolean).join(' · ')}
                    title={s.name}
                    subtitle={'권장 ' + s.capacity + '명 · 최대 ' + (s.maxHours ?? 3) + '시간'}
                    trailing={
                      <StatusBadge
                        {...(s.reservable
                          ? { text: '예약 받음', tone: 'success' as const }
                          : { text: '예약 중지', tone: 'warning' as const })}
                      />
                    }
                    onPress={() => openScreen({ pathname: '/more/space/[id]', params: { id: s.id } })}
                  />
                )}
              />
            )}
          </QueryBoundary>
        </Screen>
      ) : (
        <NoPermission />
      )}
    </>
  );
}
