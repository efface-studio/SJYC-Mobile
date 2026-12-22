import { useMutation, useQuery } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { facilityApi } from '@/api/facilities';
import { RESERVATION_MAX_HOURS } from '@/domain/space';
import { SpaceBlocks } from '~/admin-kit/space-blocks';
import { api, errorMessage, isApiError } from '@/api';
import { parseValues, spaceFormSchema, type FieldErrors, type SpaceFormInput } from '@/domain/schemas';
import type { Space } from '@/domain/types';
import { DetailHeader, NoPermission, ScreenMessage, useCan } from '~/admin-kit/components';
import { useInvalidateAdmin } from '~/admin-kit/queries';
import {
  Button,
  Divider,
  FormSection,
  QueryBoundary,
  Screen,
  StickyFooter,
  SwitchRow,
  SelectField,
  TextField,
} from '~/ds';
import { notify, confirm } from '~/shared/dialogs';

export default function SpaceEdit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const allowed = useCan()('space.manage');
  // 단건 조회 API 가 없어 공간 목록(몇 개뿐)에서 찾는다 — 목록 화면과 캐시를 공유한다
  const spaces = useQuery({
    queryKey: ['admin', 'spaces'],
    queryFn: () => api.admin.spaces.list(),
    enabled: allowed,
  });
  const found = spaces.data?.find((s) => s.id === id);

  return (
    <>
      <Stack.Screen options={{ title: id === 'new' ? '공간 등록' : '공간 설정' }} />
      {allowed ? (
        <QueryBoundary layout="form" query={spaces}>
          {() =>
            id === 'new' ? (
              <SpaceForm />
            ) : found ? (
              <SpaceForm space={found} />
            ) : (
              <ScreenMessage title="공간을 찾을 수 없습니다" />
            )
          }
        </QueryBoundary>
      ) : (
        <NoPermission />
      )}
    </>
  );
}

function SpaceForm({ space }: { space?: Space }) {
  const programs = useQuery({ queryKey: ['admin', 'report-programs'], queryFn: facilityApi.reportPrograms });
  const [name, setName] = useState(space?.name ?? '');
  const [branch, setBranch] = useState(space?.branch ?? '중구청소년센터');
  const [category, setCategory] = useState(space?.category ?? '활동공간');
  const [floor, setFloor] = useState(space?.floor ?? '');
  const [maxHours, setMaxHours] = useState(String(space?.maxHours ?? RESERVATION_MAX_HOURS));
  const [selectedProgram, setReportProgram] = useState(space?.reportProgram);
  const reportProgram = selectedProgram ?? programs.data?.[0] ?? '';
  const invalidate = useInvalidateAdmin();
  const [description, setDescription] = useState(space?.description ?? '');
  const [capacity, setCapacity] = useState(String(space?.capacity ?? ''));
  const [reservable, setReservable] = useState(space?.reservable ?? true);
  const [errors, setErrors] = useState<FieldErrors>({});
  const remove = useMutation({
    mutationFn: facilityApi.remove,
    onSuccess: () => {
      router.back();
      void invalidate();
    },
    onError: (e) => notify('삭제하지 못했습니다', errorMessage(e)),
  });
  const save = useMutation({
    mutationFn: (input: SpaceFormInput) =>
      space ? api.admin.spaces.update(space.id, input) : facilityApi.create(input),
    onSuccess: () => {
      router.back();
      void invalidate();
    },
    onError: (e) => {
      if (isApiError(e) && e.fieldErrors) setErrors(e.fieldErrors);
      notify('저장하지 못했습니다', errorMessage(e));
    },
  });

  const submit = () => {
    if (save.isPending) return;
    const parsed = parseValues(spaceFormSchema, {
      name,
      branch,
      category,
      floor,
      maxHours,
      reportProgram,
      description,
      capacity,
      reservable: reservable ? 'on' : undefined,
    });
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    save.mutate(parsed.data);
  };

  return (
    <Screen
      footer={
        <StickyFooter>
          <Button label="저장" onPress={submit} loading={save.isPending} disabled={remove.isPending} />
        </StickyFooter>
      }
    >
      <DetailHeader
        meta={branch}
        title={name || '새 공간'}
        status={reservable ? { text: '예약 받음', tone: 'success' } : { text: '예약 중지', tone: 'warning' }}
      />
      <Divider />
      <FormSection title="공간 정보">
        <TextField
          label="지점"
          value={branch}
          onChangeText={setBranch}
          error={errors.branch}
          maxLength={60}
        />
        <TextField
          label="공간 카테고리"
          value={category}
          onChangeText={setCategory}
          error={errors.category}
          maxLength={60}
        />
        <TextField label="공간명" value={name} onChangeText={setName} error={errors.name} maxLength={80} />
        <TextField
          label="층·위치"
          value={floor}
          onChangeText={setFloor}
          error={errors.floor}
          maxLength={40}
        />
        <QueryBoundary query={programs}>
          {(names) => (
            <SelectField
              label="실적 보고 사업명"
              value={reportProgram}
              onChange={setReportProgram}
              options={names.map((value) => ({ value, label: value }))}
              error={errors.reportProgram}
            />
          )}
        </QueryBoundary>
      </FormSection>
      <FormSection title="예약">
        <TextField
          label="최대 이용시간"
          value={maxHours}
          onChangeText={setMaxHours}
          error={errors.maxHours}
          keyboardType="number-pad"
          hint="1~12시간"
          maxLength={2}
        />
        <SwitchRow
          label="예약 접수"
          description="휴관·점검 중에는 끄세요. 끄면 사용자 앱에서 새 예약을 받지 않습니다."
          value={reservable}
          onValueChange={setReservable}
        />
        <TextField
          label="권장 수용인원"
          value={capacity}
          onChangeText={setCapacity}
          keyboardType="number-pad"
          error={errors.capacity}
        />
      </FormSection>
      <FormSection title="설명">
        <TextField
          value={description}
          onChangeText={setDescription}
          placeholder="공간 설명"
          multiline
          maxLength={500}
          error={errors.description}
        />
      </FormSection>
      {space && (
        <>
          <SpaceBlocks spaceId={space.id} />
          <FormSection title="공간 삭제">
            <Button
              label="공간 삭제"
              variant="danger"
              disabled={save.isPending}
              loading={remove.isPending}
              onPress={async () => {
                if (
                  await confirm({
                    title: '공간을 삭제할까요?',
                    message: space.name + ' · 이전 이용 실적은 유지됩니다.',
                    destructive: true,
                    confirmLabel: '삭제',
                  })
                )
                  remove.mutate(space.id);
              }}
            />
          </FormSection>
        </>
      )}
    </Screen>
  );
}
