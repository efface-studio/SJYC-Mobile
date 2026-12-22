import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { api, ApiError, DEFAULT_MESSAGE, errorMessage } from '@/api';
import { RESERVATION_PHASE } from '@/domain/labels';
import { reservationPhase } from '@/domain/space';
import type { SpaceReservation } from '@/domain/types';
import { formatDateTime } from '@/lib/format';
import { DetailHeader, NoPermission, TextBlock, useCan } from '~/admin-kit/components';
import { useInvalidateAdmin } from '~/admin-kit/queries';
import { confirm, notify } from '~/shared/dialogs';
import { Button, Gutter, InfoRow, QueryBoundary, Screen, SectionHeader, TextField, FormSection } from '~/ds';

/** ponytail: 예약 단건 조회 API 가 없어 목록에서 찾는다 — admin.spaces.reservation(id) 가 생기면 교체 */
async function findReservation(id: string, spaceId?: string, date?: string) {
  let page = 1;
  let found: SpaceReservation | undefined;
  do {
    const result = await api.admin.spaces.reservations({ page, pageSize: 50, spaceId, date });
    found = result.items.find(r => r.id === id);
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
  return <QueryBoundary layout="detail" query={query}>{(r) => <ReservationView r={r} />}</QueryBoundary>;
}

function ReservationView({ r }: { r: SpaceReservation }) {
  const [reason, setReason] = useState('');
  const invalidate = useInvalidateAdmin();
  const phase = reservationPhase(r);
  const active = phase === 'reserved' || phase === 'inUse';
  const action = r.checkedInAt ? '퇴실 처리' : '예약 취소';
  const mutation = useMutation({
    mutationFn: () =>
      api.admin.spaces.changeStatus(r.id, r.checkedInAt ? 'checkout' : 'cancel', reason.trim()),
    onSuccess: async () => {
      setReason('');
      await invalidate();
    },
    onError: (e) => notify('처리하지 못했습니다', errorMessage(e)),
  });
  const when = r.date + ' ' + r.startTime + '~' + r.endTime;
  return (
    <Screen>
      <DetailHeader
        meta={[r.branch, r.kioskUse && r.kioskUse !== 'reservation' ? '현장 이용' : '공간 예약']
          .filter(Boolean)
          .join(' · ')}
        title={r.spaceName}
        caption={when}
        status={RESERVATION_PHASE[phase]}
      />
      <SectionHeader title="예약 정보" />
      <Gutter>
        <InfoRow label="이용 일시" value={when} />
        {r.checkedInAt && <InfoRow label="입실 일시" value={formatDateTime(r.checkedInAt)} />}
        {r.checkedOutAt && <InfoRow label="퇴실 일시" value={formatDateTime(r.checkedOutAt)} />}
        {r.checkedInAt && <InfoRow label="실제 인원" value={String(r.actualCount ?? r.headcount) + '명'} />}
        <InfoRow label="신청 인원" value={`${r.headcount}명`} />
        <InfoRow label="신청자" value={r.applicantName} />
        <InfoRow label="연락처" value={r.phone} />
        <InfoRow label="신청 일시" value={formatDateTime(r.createdAt)} />
        {r.reason ? <InfoRow label="처리 사유" value={r.reason} /> : null}
      </Gutter>
      <SectionHeader title="이용 목적" />
      <Gutter>
        <TextBlock>{r.purpose}</TextBlock>
      </Gutter>
      {active && (
        <FormSection title={action}>
          <TextField
            label="처리 사유"
            value={reason}
            onChangeText={setReason}
            maxLength={150}
            hint="신청자에게 안내됩니다."
          />
          <Button
            label={action}
            variant={r.checkedInAt ? 'primary' : 'danger'}
            disabled={!reason.trim()}
            loading={mutation.isPending}
            onPress={async () => {
              if (
                await confirm({
                  title: action + '하시겠어요?',
                  message: r.spaceName + ' · ' + when + '\n' + reason.trim(),
                  confirmLabel: action,
                })
              )
                mutation.mutate();
            }}
          />
        </FormSection>
      )}
    </Screen>
  );
}
