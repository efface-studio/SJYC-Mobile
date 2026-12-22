import { useLiveSearch } from '~/shared/live-search';
import ProgramCalendarScreen from '~/user/programs/calendar';
import { useQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@/api';
import { RECRUIT_STATUS } from '@/domain/labels';
import type { RecruitStatus } from '@/domain/types';
import { Chips, Gutter, QueryBoundary, Screen, Tap, Txt, pickOption, space, useTheme } from '~/ds';
import { Icon } from '~/shared/icon';
import { ProgramRow, Rows } from '~/user-kit';

type StatusFilter = '' | RecruitStatus;

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: '', label: '전체' },
  ...(Object.keys(RECRUIT_STATUS) as RecruitStatus[]).map((s) => ({
    value: s,
    label: RECRUIT_STATUS[s].text,
  })),
];

export default function ProgramsScreen() {
  const [list, setList] = useState(false);
  if (list) return <ProgramList showCalendar={() => setList(false)} />;
  return (
    <>
      <Stack.Screen
        options={{
          title: '프로그램 달력',
          headerSearchBarOptions: undefined,
          headerRight: () => (
            <Tap accessibilityLabel="프로그램 목록" onPress={() => setList(true)} style={styles.headerBtn}>
              <Txt variant="label" color="action">
                목록
              </Txt>
            </Tap>
          ),
        }}
      />
      <ProgramCalendarScreen />
    </>
  );
}

function ProgramList({ showCalendar }: { showCalendar: () => void }) {
  const t = useTheme();
  const [q, setQ] = useLiveSearch();
  const [status, setStatus] = useState<StatusFilter>('open');
  const [categoryId, setCategoryId] = useState('');

  const query = {
    q: q || undefined,
    recruitStatus: status || undefined,
    categoryId: categoryId || undefined,
    pageSize: 50,
  };
  const programs = useQuery({ queryKey: ['programs', query], queryFn: () => api.programs.list(query) });
  const categories = useQuery({ queryKey: ['program-categories'], queryFn: () => api.programs.categories() });
  const cats = categories.data ?? [];
  const categoryName = (id: string) => cats.find((c) => c.id === id)?.name ?? '';
  const currentCategory = cats.find((c) => c.id === categoryId);

  const pickCategory = async () => {
    const labels = ['전체', ...cats.map((c) => `${c.group} · ${c.name}`)];
    const selected = currentCategory ? cats.indexOf(currentCategory) + 1 : 0;
    const i = await pickOption('분류', labels, selected);
    if (i === null) return;
    setCategoryId(i === 0 ? '' : (cats[i - 1]?.id ?? ''));
  };

  return (
    <>
      {/* 네이티브 검색창 (iOS UISearchController / Android 검색 바) */}
      <Stack.Screen
        options={{
          title: '프로그램 목록',
          headerRight: () => (
            <Tap
              onPress={showCalendar}
              rounded={22}
              accessibilityLabel="프로그램 캘린더"
              style={styles.headerBtn}
            >
              <Icon ios="calendar" android="calendar_month" color={t.text} size={22} />
            </Tap>
          ),
          headerSearchBarOptions: {
            placeholder: '프로그램명, 대상으로 검색',
            onChangeText: (e) => setQ(e.nativeEvent.text),
            onCancelButtonPress: () => setQ(''),
          },
        }}
      />
      <Screen onRefresh={() => Promise.all([programs.refetch(), categories.refetch()])}>
        <View style={{ paddingTop: space.sm }}>
          <Chips options={STATUS_OPTIONS} value={status} onChange={setStatus} />
        </View>
        <Gutter style={styles.toolbar}>
          <Tap
            onPress={() => void pickCategory()}
            accessibilityLabel={`분류 ${currentCategory?.name ?? '전체'}, 변경`}
            style={styles.select}
          >
            <Txt variant="label" color={categoryId ? 'action' : 'textSecondary'}>
              분류: {currentCategory?.name ?? '전체'}
            </Txt>
            <Icon
              ios="chevron.down"
              android="expand_more"
              color={categoryId ? t.action : t.textTertiary}
              size={12}
            />
          </Tap>
          {programs.data && (
            <Txt variant="caption" color="textTertiary">
              총 {programs.data.total}개
            </Txt>
          )}
        </Gutter>
        <QueryBoundary layout="program"
          query={programs}
          isEmpty={(d) => d.items.length === 0}
          empty={{ title: '조건에 맞는 프로그램이 없습니다', description: '모집 상태나 분류를 바꿔 보세요.' }}
        >
          {(data) => (
            <Rows>
              {data.items.map((p) => (
                <ProgramRow key={p.id} p={p} category={categoryName(p.categoryId)} />
              ))}
            </Rows>
          )}
        </QueryBoundary>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: space.xs,
    paddingBottom: space.sm,
  },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    minWidth: 44,
    paddingRight: space.sm,
  },
});
