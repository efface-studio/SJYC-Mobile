import { useMutation, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { errorMessage } from '@/api';
import {
  bands,
  emptyPerson,
  facilityApi,
  visitPeople,
  type PersonDraft,
  type VisitDetail,
} from '@/api/facilities';
import { NoPermission, useCan } from '~/admin-kit/components';
import { useInvalidateAdmin } from '~/admin-kit/queries';
import { Button, Txt, FormSection, QueryBoundary, Screen, SelectField, SwitchRow, TextField } from '~/ds';
import { confirm, notify } from '~/shared/dialogs';

export default function Correction() {
  const can = useCan();
  const allowed = can('member.manage') && can('space.manage');
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useQuery({
    queryKey: ['admin', 'usage', 'visit', id],
    queryFn: () => Promise.all([facilityApi.detail(id), facilityApi.reportPrograms()]),
    gcTime: 0,
    refetchOnWindowFocus: false,
    enabled: allowed,
  });
  if (!allowed) return <NoPermission />;
  return (
    <QueryBoundary query={query}>
      {([visit, programs]) => (
        <CorrectionForm
          id={id}
          visit={visit}
          programs={programs}
          title={[visit.date, visit.branch, visit.space].join(' · ')}
        />
      )}
    </QueryBoundary>
  );
}
function CorrectionForm({
  id,
  visit,
  programs,
  title,
}: {
  id: string;
  visit: VisitDetail;
  programs: string[];
  title: string;
}) {
  const [people, setPeople] = useState<PersonDraft[]>(visit.people);
  const [program, setProgram] = useState(visit.program);
  const [reason, setReason] = useState('');
  const [remove, setRemove] = useState(false);
  const invalidate = useInvalidateAdmin();
  const mutation = useMutation({
    mutationFn: (input: VisitDetail & { void: boolean; reason: string }) => facilityApi.correct(id, input),
    onSuccess: () => {
      router.back();
      void invalidate();
      notify('실적을 다시 집계했습니다');
    },
    onError: (e) => notify('실적을 변경하지 못했습니다', errorMessage(e)),
  });
  const update = (i: number, change: Partial<PersonDraft>) =>
    setPeople((rows) => rows.map((row, k) => (i === k ? { ...row, ...change } : row)));
  const submit = async () => {
    const checked = remove ? { success: true as const, data: [] } : visitPeople.safeParse(people);
    if (!checked.success)
      return notify(
        '이용자 정보를 확인해 주세요',
        '회원번호 8자리, 중복 여부, 연령대, 성별, 거주 지역을 확인해 주세요.',
      );
    if (
      await confirm({
        title: remove ? '이 방문 전체를 제외할까요?' : '실적을 정정할까요?',
        message: title + ' · ' + visit.people.length + '명 → ' + checked.data.length + '명',
        confirmLabel: remove ? '제외' : '정정',
        destructive: remove,
      })
    )
      mutation.mutate({
        revision: visit.revision,
        people: checked.data,
        program,
        reason: reason.trim(),
        void: remove,
      });
  };
  return (
    <Screen>
      <FormSection title={title}>
        <SelectField
          label="실적 보고 사업명"
          value={program}
          onChange={setProgram}
          options={[...new Set([visit.program, ...programs])].map((value) => ({ value, label: value }))}
        />
        <SwitchRow label="이 방문 전체를 실적에서 제외" value={remove} onValueChange={setRemove} />
        {remove ? (
          <Txt variant="captionStrong">
            모든 보고서에서 이 방문이 제외됩니다. 이 화면에서는 복구할 수 없습니다.
          </Txt>
        ) : (
          <Txt variant="caption" color="textSecondary">
            이번 방문의 실적만 바뀌며 회원의 내 정보는 유지됩니다.
          </Txt>
        )}
      </FormSection>
      {!remove &&
        people.map((p, i) => (
          <FormSection key={i} title={'이용자 ' + (i + 1)}>
            <TextField
              label="회원번호"
              value={p.memberNo}
              maxLength={8}
              keyboardType="number-pad"
              onChangeText={(value) => update(i, { memberNo: value.replace(/\D/g, '') })}
            />
            <SelectField
              label="연령대"
              value={p.ageGroup}
              onChange={(ageGroup) => update(i, { ageGroup })}
              options={bands.map((value) => ({ value, label: value }))}
            />
            <SelectField
              label="성별"
              value={p.sex}
              onChange={(sex) => update(i, { sex })}
              options={(['남', '여'] as const).map((value) => ({ value, label: value }))}
            />
            <SelectField
              label="거주 지역"
              value={p.residence}
              onChange={(residence) => update(i, { residence })}
              options={(['중구', '타지역'] as const).map((value) => ({ value, label: value }))}
            />
            <Button
              variant="secondary"
              label="이용자 제외"
              onPress={() => setPeople((rows) => rows.filter((_, k) => i !== k))}
            />
          </FormSection>
        ))}
      <FormSection title="변경 기록">
        {!remove && (
          <Button
            label="이용자 추가"
            variant="secondary"
            disabled={people.length >= 300}
            onPress={() => setPeople((rows) => [...rows, emptyPerson])}
          />
        )}
        <TextField
          label="정정 사유"
          value={reason}
          maxLength={150}
          onChangeText={setReason}
          hint="2자 이상 입력해 주세요. 변경 전후 기록과 처리자가 감사 로그에 남습니다."
        />
        <Button
          variant={remove ? 'danger' : 'primary'}
          label={remove ? '방문 실적 제외' : '정정 후 다시 집계'}
          onPress={submit}
          loading={mutation.isPending}
          disabled={reason.trim().length < 2}
        />
      </FormSection>
    </Screen>
  );
}
