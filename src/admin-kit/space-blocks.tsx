import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { errorMessage } from '@/api';
import { facilityApi } from '@/api/facilities';
import { addDays, instantKst, RESERVATION_MAX_DAYS_AHEAD } from '@/domain/space';
import { todayKst } from '@/lib/format';
import { Button, DateField, FormSection, ListRow, QueryBoundary, TextField } from '~/ds';
import { confirm, notify } from '~/shared/dialogs';
import { Rows } from './components';
import { useInvalidateAdmin } from './queries';

const time = /^([01]\d|2[0-3]):[0-5]\d$/;
export function SpaceBlocks({ spaceId }: { spaceId: string }) {
  const today = todayKst();
  const [date, setDate] = useState(today);
  const [startTime, setStart] = useState('09:00');
  const [endTime, setEnd] = useState('10:00');
  const [reason, setReason] = useState('');
  const range = { from: today, to: addDays(date > today ? date : today, RESERVATION_MAX_DAYS_AHEAD) };
  const blocks = useQuery({
    queryKey: ['admin', 'blocks', spaceId, range],
    queryFn: () => facilityApi.blocks(spaceId, range),
  });
  const invalidate = useInvalidateAdmin();
  const valid = time.test(startTime) && time.test(endTime) && startTime < endTime && date >= today;
  const update = useMutation({
    mutationFn: (id: string | null) =>
      id
        ? facilityApi.unblock(spaceId, id)
        : facilityApi.block(spaceId, { date, startTime, endTime, reason: reason.trim() }),
    onSuccess: async (_, id) => {
      if (!id) setReason('');
      await invalidate();
    },
    onError: (e) => notify('일정을 변경하지 못했습니다', errorMessage(e)),
  });
  return (
    <>
      <FormSection title="이용불가 일정 추가">
        <DateField label="이용 날짜" value={date} onChange={setDate} />
        <TextField
          label="시작 시각"
          value={startTime}
          onChangeText={setStart}
          maxLength={5}
          hint="24시간 형식, 예시 09:00"
        />
        <TextField
          label="종료 시각"
          value={endTime}
          onChangeText={setEnd}
          maxLength={5}
          error={!valid ? '시작 이후의 유효한 종료 시각을 입력해 주세요.' : undefined}
        />
        <TextField
          label="사유"
          value={reason}
          onChangeText={setReason}
          maxLength={120}
          placeholder="동아리, 축제, 대관 등"
        />
        <Button
          label="이용불가로 등록"
          variant="secondary"
          loading={update.isPending}
          disabled={!valid || !reason.trim()}
          onPress={() => {
            if (instantKst(date, endTime) <= Date.now()) return notify('이미 지난 시간입니다.');
            update.mutate(null);
          }}
        />
      </FormSection>
      <FormSection title={'이용불가 일정 · ' + range.to + '까지'}>
        <QueryBoundary
          query={blocks}
          isEmpty={(list) => !list.length}
          empty={{ title: '등록된 일정이 없습니다' }}
        >
          {(list) => (
            <Rows
              items={list}
              rowKey={(r) => r.id}
              render={(r) => (
                <ListRow
                  title={r.reason}
                  meta={r.date + ' · ' + r.startTime + '–' + r.endTime}
                  subtitle="일정 해제"
                  onPress={async () => {
                    if (
                      !update.isPending &&
                      (await confirm({
                        title: '이용불가 일정을 해제할까요?',
                        message: r.date + ' · ' + r.reason,
                        confirmLabel: '해제',
                      }))
                    )
                      update.mutate(r.id);
                  }}
                />
              )}
            />
          )}
        </QueryBoundary>
      </FormSection>
    </>
  );
}
