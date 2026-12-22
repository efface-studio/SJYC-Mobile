import { useMutation, useQuery } from '@tanstack/react-query';
import { Directory } from 'expo-file-system';
import { useState } from 'react';
import { api } from '@/api';
import {
  bands,
  exportPath,
  facilityApi,
  reportName,
  type Period,
  type ReportFormat,
  type UsageGroup,
  type UsageRecord,
} from '@/api/facilities';
import { API_BASE_URL, IS_MOCK } from '@/config/env';
import { todayKst, formatDateTime } from '@/lib/format';
import { NoPermission, Rows, ScreenMessage, useCan } from '~/admin-kit/components';
import {
  Button,
  DateField,
  FormSection,
  Gutter,
  InfoRow,
  ListRow,
  QueryBoundary,
  Screen,
  SectionHeader,
  SelectField,
  Txt,
} from '~/ds';
import { notify } from '~/shared/dialogs';
import { openScreen } from '~/shared/navigation';

const downloads = [
  ['daily', '월별 전체실적 XLSX'],
  ['integrated', '통합실적관리 XLSX'],
  ['csv', '기간별 집계 CSV'],
] as const;
function Downloads({ range, ready }: { range: Period; ready: boolean }) {
  const save = useMutation({
    mutationFn: async (format: ReportFormat) => {
      const directory = await Directory.pickDirectoryAsync();
      const response = await fetch(API_BASE_URL + exportPath(range, format), {
        credentials: 'include',
        cache: 'no-store',
      });
      const mime =
        format === 'csv' ? 'text/csv' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      if (!response.ok || !response.headers.get('content-type')?.includes(mime)) {
        const payload = await response.json().catch(() => null);
        throw new Error(
          typeof payload?.error?.message === 'string'
            ? payload.error.message
            : '보고서를 내려받을 수 없습니다.',
        );
      }
      const bytes = new Uint8Array(await response.arrayBuffer());
      const name = reportName(range, format);
      if (directory.list().some((file) => file.name === name))
        throw new Error('같은 이름의 파일이 있습니다. 다른 폴더를 선택해 주세요.');
      directory.createFile(name, mime).write(bytes);
      return name;
    },
    onSuccess: (name) => notify('보고서를 저장했습니다', name),
    onError: (e) => {
      if (!/cancel/i.test(e.message)) notify('보고서를 저장하지 못했습니다', e.message);
    },
  });
  return (
    <FormSection title="보고서 저장">
      <Txt variant="caption" color="textSecondary">
        전체실적은 {range.to.slice(0, 7)} 한 달 전체, 통합실적관리는 {range.to.slice(0, 4)}년 1월 1일부터{' '}
        {range.to}까지입니다. CSV는 조회 기간대로 저장합니다.
      </Txt>
      {!ready && (
        <Txt variant="caption" color="textSecondary">
          센터 엑셀 양식이 설치되면 XLSX도 저장할 수 있습니다. 지금은 CSV를 이용해 주세요.
        </Txt>
      )}
      {downloads.map(([f, label]) => (
        <Button
          key={f}
          label={label}
          variant="secondary"
          loading={save.isPending && save.variables === f}
          disabled={save.isPending || (!ready && f !== 'csv')}
          onPress={() => save.mutate(f)}
        />
      ))}
    </FormSection>
  );
}

function Summary({ groups }: { groups: UsageGroup[] }) {
  const [level, setLevel] = useState<UsageGroup['level']>('전체');
  return (
    <>
      <FormSection title="실제 이용 인원">
        <SelectField
          label="집계 단위"
          value={level}
          onChange={setLevel}
          options={(['전체', '지점', '카테고리', '공간'] as const).map((value) => ({ value, label: value }))}
        />
        <Txt variant="caption" color="textSecondary">
          실인원은 같은 회원을 한 번만, 연인원은 방문마다 집계합니다.
        </Txt>
      </FormSection>
      {groups
        .filter((g) => g.level === level)
        .map((g) => (
          <FormSection
            key={JSON.stringify([g.branch, g.category, g.spaceId])}
            title={[g.branch, g.category, g.space].filter(Boolean).join(' · ') || '센터 전체'}
          >
            <InfoRow
              label={'이용 ' + g.visits + '건'}
              value={'실인원 ' + g.unique + '명 · 연인원 ' + g.total + '명'}
            />
            <InfoRow label="거주 지역" value={'중구 ' + g.local + '명 · 타지역 ' + g.other + '명'} />
            {bands.map((b, i) => (
              <InfoRow
                key={b}
                label={b}
                value={'남 ' + g.counts[2 * i] + '명 · 여 ' + g.counts[2 * i + 1] + '명'}
              />
            ))}
          </FormSection>
        ))}
    </>
  );
}

function Records({ records }: { records: UsageRecord[] }) {
  const canCorrect = useCan()('member.manage');
  const [count, setCount] = useState(20);
  return (
    <>
      <SectionHeader title={'방문 기록 ' + records.length + '건'} />
      <Rows
        items={records.slice(0, count)}
        rowKey={(r) => r.id}
        render={(r) => (
          <ListRow
            meta={r.usedBranch + ' · ' + r.usedCategory}
            title={r.usedSpaceName + ' · ' + r.count + '명'}
            subtitle={
              formatDateTime(r.checkedInAt) +
              (r.checkedOutAt ? ' 퇴실 완료' : ' 이용 중') +
              (canCorrect ? ' · 실적 정정' : '')
            }
            onPress={
              canCorrect
                ? () => openScreen({ pathname: '/usage-correction', params: { id: r.id } })
                : undefined
            }
          />
        )}
      />
      {count < records.length && (
        <Gutter>
          <Button label="기록 더 보기" onPress={() => setCount((n) => n + 20)} variant="secondary" />
        </Gutter>
      )}
    </>
  );
}
export default function Usage() {
  const allowed = useCan()('space.manage');
  const today = todayKst();
  const [from, setFrom] = useState(today.slice(0, 7) + '-01');
  const [to, setTo] = useState(today);
  const [branch, setBranch] = useState('');
  const range = { from, to, branch };
  const valid = from <= to && Date.parse(to) - Date.parse(from) < 366 * 86400000;
  const report = useQuery({
    queryKey: ['admin', 'usage', range],
    queryFn: () => facilityApi.usage(range),
    enabled: allowed && valid && !IS_MOCK,
  });
  const spaces = useQuery({
    queryKey: ['admin', 'spaces'],
    queryFn: () => api.admin.spaces.list(),
    enabled: allowed,
  });
  const branches = new Set(
    [
      branch,
      ...(spaces.data ?? []).map((s) => s.branch ?? '중구청소년센터'),
      ...(report.data?.records ?? []).map((r) => r.usedBranch),
    ].filter(Boolean),
  );
  if (!allowed) return <NoPermission />;
  if (IS_MOCK) return <ScreenMessage title="실적은 서버 연결 후 조회할 수 있습니다." />;
  return (
    <Screen onRefresh={() => (valid ? report.refetch() : Promise.resolve())}>
      <FormSection title="조회 조건">
        <DateField label="시작일" value={from} onChange={setFrom} />
        <DateField label="종료일" value={to} onChange={setTo} />
        <SelectField
          label="지점"
          value={branch}
          options={[
            { value: '', label: '전체 지점' },
            ...[...branches].map((value) => ({ value, label: value })),
          ]}
          onChange={setBranch}
        />
        {!valid && (
          <Txt variant="captionStrong">시작일과 종료일을 확인해 주세요. 최대 1년씩 조회할 수 있습니다.</Txt>
        )}
      </FormSection>
      {valid && (
        <QueryBoundary query={report}>
          {(data) => (
            <>
              <Downloads range={range} ready={data.templatesAvailable} />
              {data.records.length ? (
                <>
                  <Summary groups={data.groups} />
                  <Records records={data.records} />
                </>
              ) : (
                <Gutter>
                  <Txt variant="caption" color="textSecondary">
                    등록된 방문 기록이 없습니다.
                  </Txt>
                </Gutter>
              )}
            </>
          )}
        </QueryBoundary>
      )}
    </Screen>
  );
}
