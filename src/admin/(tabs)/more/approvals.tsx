import { useMutation, useQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { errorMessage } from '@/api';
import { facilityApi, proofMethods, type Evidence, type PendingMember } from '@/api/facilities';
import { formatDateTime } from '@/lib/format';
import { NoPermission, Rows, useCan } from '~/admin-kit/components';
import { useInvalidateAdmin } from '~/admin-kit/queries';
import { Button, FormSection, InfoRow, ListRow, QueryBoundary, Screen, SelectField, SwitchRow } from '~/ds';
import { confirm, notify } from '~/shared/dialogs';

export default function Approvals() {
  const allowed = useCan()('member.manage');
  const pending = useQuery({
    queryKey: ['admin', 'membership', 'pending'],
    queryFn: facilityApi.pending,
    enabled: allowed,
    gcTime: 0,
  });
  const [target, setTarget] = useState('');
  return (
    <>
      <Stack.Screen options={{ title: '가입 승인' }} />
      {!allowed ? (
        <NoPermission />
      ) : (
        <Screen onRefresh={() => pending.refetch()}>
          <QueryBoundary
            query={pending}
            isEmpty={(list) => !list.length}
            empty={{ title: '가입 승인 대기자가 없습니다' }}
          >
            {(list) => (
              <Rows
                items={list}
                rowKey={(u) => u.id}
                render={(u) =>
                  target === u.id ? (
                    <EvidenceForm member={u} close={() => setTarget('')} />
                  ) : (
                    <ListRow
                      title={u.name}
                      meta={u.kioskOnly ? '키오스크' : '웹·앱'}
                      subtitle={u.birthDate.slice(0, 10) + ' · 증빙 확인'}
                      onPress={() => setTarget(u.id)}
                    />
                  )
                }
              />
            )}
          </QueryBoundary>
        </Screen>
      )}
    </>
  );
}
function EvidenceForm({ member, close }: { member: PendingMember; close: () => void }) {
  const [method, setMethod] = useState<Evidence | ''>('');
  const [verified, setVerified] = useState(false);
  const invalidate = useInvalidateAdmin();
  const approve = useMutation({
    mutationFn: (proof: Evidence) => facilityApi.approve(member.id, proof),
    onSuccess: async ({ memberNo }) => {
      close();
      notify('가입을 승인했습니다', '회원번호 ' + memberNo);
      await invalidate();
    },
    onError: (e) => notify('승인하지 못했습니다', errorMessage(e)),
  });
  return (
    <FormSection title={member.name + ' · ' + member.birthDate.slice(0, 10)}>
      <InfoRow label="법정대리인" value={member.guardianName + ' (' + member.guardianRelation + ')'} />
      <InfoRow label="동의 일시" value={formatDateTime(member.guardianConsentAt)} />
      <SelectField
        label="확인 방법"
        value={method}
        options={proofMethods.map((value) => ({ value, label: value }))}
        onChange={setMethod}
      />
      <SwitchRow
        label="법정대리인과의 관계 및 동의 증빙을 직접 확인했습니다."
        value={verified}
        onValueChange={setVerified}
      />
      <Button
        label="승인 및 회원번호 발급"
        disabled={!verified || !method}
        loading={approve.isPending}
        onPress={async () => {
          if (
            method &&
            verified &&
            (await confirm({
              title: '가입을 승인할까요?',
              message: member.name + ' · ' + method,
              confirmLabel: '승인',
            }))
          )
            approve.mutate(method);
        }}
      />
      <Button label="닫기" variant="secondary" onPress={close} disabled={approve.isPending} />
    </FormSection>
  );
}
