import { TabletReview } from '~/admin-kit/tablet-review';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { api, ApiError, DEFAULT_MESSAGE } from '@/api';
import { RESERVATION_STATUS } from '@/domain/labels';
import type { SpaceReservation } from '@/domain/types';
import { formatDateTime } from '@/lib/format';
import { ButtonPair, DetailHeader, NoPermission, TextBlock, useCan } from '~/admin-kit/components';
import { useDecision } from '~/admin-kit/decision';
import { Button, Gutter, InfoRow, QueryBoundary, Screen, SectionHeader, StickyFooter } from '~/ds';

/** ID 필터를 무시하는 이전 서버에서만 기존 페이지 탐색을 계속한다. */
async function findReservation(id: string, spaceId?: string, date?: string) {
  let page = 1;
  let found: SpaceReservation | undefined;
  do {
    const result = await api.admin.spaces.reservations({ id, page, pageSize: 50, spaceId, date });
    found = result.items.find((r) => r.id === id);
    if (found || !result.items.length || result.page * result.pageSize >= result.total) break;
    page += 1;
  } while (true);
  if (!found) throw new ApiError('NOT_FOUND', DEFAULT_MESSAGE.NOT_FOUND);
  return found;
}

export default function ReservationDetail() {
  const { id, spaceId, date } = useLocalSearchParams<{ id: string; spaceId?: string; date?: string }>();
  const allowed = useCan()('space.manage');
  const query = useQuery({
    queryKey: ['admin', 'reservation', id],
    queryFn: () => findReservation(id, spaceId, date),
    enabled: allowed,
  });

  if (!allowed) return <NoPermission />;
  return (
    <QueryBoundary layout="review" query={query}>
      {(r) => <ReservationView r={r} />}
    </QueryBoundary>
  );
}

function ReservationView({ r }: { r: SpaceReservation }) {
  const decision = useDecision('reservation');
  const when = `${r.date} ${r.startTime}~${r.endTime}`;
  return (
    // 입력칸 없음 — 반려 사유 입력 알림의 키보드에 스크롤 인셋이 반응하지 않게 한다
    <TabletReview queue="reservations" current={r} busy={decision.busy}>
      <Screen
        keyboardInsets={false}
        footer={
          r.status === 'pending' ? (
            <StickyFooter>
              <ButtonPair
                left={
                  <Button
                    label="반려"
                    variant="danger"
                    disabled={decision.busy}
                    onPress={() => void decision.reject([r.id])}
                  />
                }
                right={
                  <Button
                    label="확정"
                    loading={decision.busy}
                    onPress={() =>
                      void decision.approve(
                        [r.id],
                        `${r.applicantName} · ${r.spaceName} ${r.date} ${r.startTime}`,
                      )
                    }
                  />
                }
              />
            </StickyFooter>
          ) : undefined
        }
      >
        <DetailHeader
          meta="공간 예약"
          title={r.spaceName}
          caption={when}
          status={RESERVATION_STATUS[r.status]}
        />
        <SectionHeader title="예약 정보" />
        <Gutter>
          <InfoRow label="이용 일시" value={when} />
          <InfoRow label="이용 인원" value={`${r.headcount}명`} />
          <InfoRow label="신청자" value={r.applicantName} />
          <InfoRow label="연락처" value={r.phone} />
          <InfoRow label="신청 일시" value={formatDateTime(r.createdAt)} />
          {r.reason ? <InfoRow label="반려 사유" value={r.reason} /> : null}
        </Gutter>
        <SectionHeader title="이용 목적" />
        <Gutter>
          <TextBlock>{r.purpose}</TextBlock>
        </Gutter>
      </Screen>
    </TabletReview>
  );
}
