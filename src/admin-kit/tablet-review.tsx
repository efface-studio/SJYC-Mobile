import { router, useIsFocused, type Href } from 'expo-router';
import { HeaderHeightContext } from 'expo-router/react-navigation';
import { useContext, type ReactNode } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/api';
import { APPLICATION_STATUS, INQUIRY_STATUS, RESERVATION_STATUS, type Tone } from '@/domain/labels';
import type { Inquiry, Page, ProgramApplication, SpaceReservation } from '@/domain/types';
import { useSession } from '@/features/auth/session';
import { formatDateTime } from '@/lib/format';
import { Badge, Button, LoadingState, Txt, space, useTheme } from '~/ds';
import { useTabletLayout } from '~/ds/tablet';
import { confirm } from '~/shared/dialogs';
import { usePaged } from './queries';

type Selection =
  | { queue: 'applications'; current: ProgramApplication }
  | { queue: 'reservations'; current: SpaceReservation }
  | { queue: 'inquiries'; current: Inquiry };

type ReviewProps = Selection & { busy: boolean; dirty?: boolean; children: ReactNode };
type Row = {
  id: string;
  title: string;
  name: string;
  time: string;
  status: { text: string; tone: Tone };
  href: Href;
};

const titles = { applications: '프로그램 신청', reservations: '공간 예약', inquiries: '받은 문의' };

function application(a: ProgramApplication): Row {
  return {
    id: a.id,
    title: a.programTitle,
    name: a.applicantName,
    time: formatDateTime(a.createdAt),
    status: APPLICATION_STATUS[a.status],
    href: { pathname: '/applications/[id]', params: { id: a.id } },
  };
}

function reservation(r: SpaceReservation): Row {
  return {
    id: r.id,
    title: r.spaceName,
    name: `${r.applicantName} · ${r.headcount}명`,
    time: `${r.date}  ${r.startTime}–${r.endTime}`,
    status: RESERVATION_STATUS[r.status],
    href: { pathname: '/reservations/[id]', params: { id: r.id, spaceId: r.spaceId, date: r.date } },
  };
}

function inquiry(x: Inquiry): Row {
  return {
    id: x.id,
    title: x.title,
    name: x.authorName,
    time: formatDateTime(x.createdAt),
    status: INQUIRY_STATUS[x.status],
    href: { pathname: '/inquiries/[id]', params: { id: x.id } },
  };
}

async function recent(queue: Selection['queue'], pageSize: number): Promise<Page<Row>> {
  if (queue === 'applications') {
    const page = await api.admin.applications.list({ sort: 'newest', pageSize });
    return { ...page, items: page.items.map(application) };
  }
  if (queue === 'reservations') {
    const page = await api.admin.spaces.reservations({ sort: 'newest', pageSize });
    return { ...page, items: page.items.map(reservation) };
  }
  const page = await api.admin.inquiries.list({ sort: 'newest', pageSize });
  return { ...page, items: page.items.map(inquiry) };
}

function selectedRow(selection: Selection) {
  if (selection.queue === 'applications') return application(selection.current);
  if (selection.queue === 'reservations') return reservation(selection.current);
  return inquiry(selection.current);
}

/** 상세 화면의 권한 확인이 끝나고 두 열이 들어갈 때만 추가 목록을 요청한다. */
function ReviewList({ selection, busy, dirty }: { selection: Selection; busy: boolean; dirty?: boolean }) {
  const t = useTheme();
  const { queue, current } = selection;
  const userId = useSession().data?.user.id;
  const focused = useIsFocused();
  const { query, more } = usePaged(
    ['admin', 'tablet-review', queue, userId],
    (size) => recent(queue, size),
    !!userId && focused,
  );
  const page = query.isError ? undefined : query.data;
  // 검색에서 연 오래된 건도 첫 페이지 상단에 유지한다.
  const rows = [selectedRow(selection), ...(page?.items ?? []).filter((item) => item.id !== current.id)];

  const select = async (item: Row) => {
    if (busy || item.id === current.id) return;
    if (dirty) {
      const discard = await confirm({
        title: '다른 문의를 열까요?',
        message: '작성 중인 답변은 저장되지 않습니다.',
        confirmLabel: '다른 문의 열기',
        cancelLabel: '계속 작성',
        destructive: true,
      });
      if (!discard) return;
    }
    router.replace(item.href);
  };

  return (
    <FlatList
      contentInsetAdjustmentBehavior="never"
      keyboardShouldPersistTaps="handled"
      data={rows}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.list}
      ListHeaderComponent={
        <View style={[styles.line, styles.heading]}>
          <Txt variant="title1" accessibilityRole="header">
            {titles[queue]}
          </Txt>
          {page && (
            <Txt variant="label" color="textSecondary">
              {page.total}건
            </Txt>
          )}
        </View>
      }
      renderItem={({ item, index }) => {
        const selected = item.id === current.id;
        const disabled = busy || selected;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected, disabled }}
            accessibilityLabel={[item.title, item.name, item.time, item.status.text].join(', ')}
            disabled={disabled}
            onPress={() => void select(item)}
            style={({ pressed }) => [
              styles.item,
              { borderColor: t.line },
              index > 1 && styles.separator,
              selected && { borderRadius: 16, backgroundColor: t.action },
              pressed && { opacity: 0.72 },
            ]}
          >
            <View style={styles.line}>
              <Txt variant="caption" color={selected ? t.onAction : 'textTertiary'}>
                {item.time}
              </Txt>
              {selected ? (
                <Txt variant="captionStrong" color={t.onAction}>
                  ● {item.status.text}
                </Txt>
              ) : (
                <Badge {...item.status} />
              )}
            </View>
            <Txt variant="title3" color={selected ? t.onAction : 'text'} numberOfLines={2}>
              {item.title}
            </Txt>
            <Txt variant="label" color={selected ? t.onAction : 'textSecondary'}>
              {item.name}
            </Txt>
          </Pressable>
        );
      }}
      ListFooterComponent={
        query.isError ? (
          <Button variant="text" label="목록 다시 불러오기" onPress={() => void query.refetch()} />
        ) : query.isFetching ? (
          <LoadingState layout="workflow" />
        ) : page && page.items.length < page.total ? (
          <Button variant="text" label="더 보기" onPress={more} />
        ) : null
      }
    />
  );
}

export function TabletReview(props: ReviewProps) {
  const { wide, width, expanded } = useTabletLayout();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const header = useContext(HeaderHeightContext) ?? 0;
  return (
    <View style={[styles.shell, { backgroundColor: t.bg }]}>
      {wide && (
        <View
          style={[
            styles.sidebar,
            {
              width: Math.min(438, Math.round(width * 0.385)),
              paddingTop: Math.max(header, insets.top + 56) + space.md,
              backgroundColor: t.bgSubtle,
              borderColor: t.line,
            },
          ]}
        >
          <ReviewList selection={props} busy={props.busy} dirty={props.dirty} />
        </View>
      )}
      <View
        style={[styles.detail, wide && { paddingHorizontal: expanded ? 22 : 8, paddingTop: insets.top + 18 }]}
      >
        {props.children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1, flexDirection: 'row' },
  sidebar: { borderRightWidth: StyleSheet.hairlineWidth },
  detail: { flex: 1 },
  list: { padding: space.xl, paddingBottom: 54 },
  heading: { paddingHorizontal: 10, paddingBottom: 22 },
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  item: { gap: 7, paddingHorizontal: space.lg, paddingVertical: 18 },
  separator: { borderTopWidth: StyleSheet.hairlineWidth },
});
