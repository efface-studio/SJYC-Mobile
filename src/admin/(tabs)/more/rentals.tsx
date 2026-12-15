import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useIsFocused } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { errorMessage, isApiError } from '@/api/errors';
import { can } from '@/domain/permissions';
import { loanLabels, rentalTime, type RentalItem, type RentalRecord } from '@/domain/rental';
import type { Session } from '@/domain/types';
import { SESSION_KEY, useSession } from '@/features/auth/session';
import { NoPermission } from '~/admin-kit/components';
import { rentalDeskApi } from '~/admin-kit/rental-api';
import { deskItems, deskLoans, handoverAction, loanText, type DeskView } from '~/admin-kit/rental-desk';
import { RentalStock } from '~/admin-kit/rental-stock';
import {
  Badge,
  Button,
  Chips,
  EmptyState,
  Gutter,
  ListRow,
  LoadingState,
  Screen,
  TextField,
  Txt,
  space,
  useTheme,
} from '~/ds';
import { useTabletLayout } from '~/ds/tablet';
import { confirm, notify } from '~/shared/dialogs';
import { rentalInterval } from '~/shared/rental-refresh';

const options: { value: DeskView; label: string }[] = [
  { value: 'current', label: '전달·반납' },
  { value: 'history', label: '처리 이력' },
  { value: 'inventory', label: '재고 관리' },
];
const pageSize = 12;

export default function Rentals() {
  const { data, isPending } = useSession();
  const user = data?.user;
  return (
    <>
      <Stack.Screen options={{ title: '물품 대여' }} />
      {isPending ? (
        <Screen>
          <LoadingState layout="handover" />
        </Screen>
      ) : user && can(user, 'space.manage') ? (
        <RentalDesk key={user.id} userId={user.id} />
      ) : (
        <NoPermission />
      )}
    </>
  );
}

function RentalDesk({ userId }: { userId: string }) {
  const client = useQueryClient();
  const focused = useIsFocused();
  const { wide } = useTabletLayout();
  const t = useTheme();
  const [view, setView] = useState<DeskView>('current');
  const [keyword, setKeyword] = useState('');
  const [limit, setLimit] = useState(pageSize);
  const [editing, setEditing] = useState<{ item?: RentalItem } | null>(null);
  const lock = useRef(false);
  const key = ['admin', 'rentals', userId];
  const desk = useQuery({
    queryKey: [...key, view],
    queryFn: () => rentalDeskApi.read(view),
    enabled: focused && !editing,
    gcTime: 0,
    staleTime: 0,
    refetchInterval: ({ state }) =>
      view === 'current' ? rentalInterval(isApiError(state.error) ? state.error.code : undefined) : false,
  });
  const mutation = useMutation({
    mutationFn: (job: () => Promise<unknown>) => job(),
    retry: false,
    gcTime: 0,
  });
  const busy = mutation.isPending;
  const sameOperator = () => {
    const user = client.getQueryData<Session | null>(SESSION_KEY)?.user;
    return user?.id === userId && can(user, 'space.manage');
  };
  async function run(job: () => Promise<unknown>, success: string, loan?: RentalRecord) {
    if (lock.current || !focused || !sameOperator() || desk.isError) return;
    lock.current = true;
    try {
      if (loan) {
        const action = handoverAction(loan);
        const label = action === 'issue' ? '물품 전달' : '반납 확인';
        if (
          !action ||
          !(await confirm({
            title: action === 'issue' ? '물품을 전달했나요?' : '모두 반납받았나요?',
            message: `접수 ${loan.id.slice(-8)}\n${loanText(loan)}`,
            confirmLabel: label,
          }))
        )
          return;
        if (!sameOperator()) return;
        if (handoverAction(loan) !== action) {
          notify('수령 기한이 지났습니다.');
          await desk.refetch();
          return;
        }
      }
      await mutation.mutateAsync(job);
      if (!sameOperator()) return;
      setEditing(null);
      await client.invalidateQueries({ queryKey: key });
      notify(success);
    } catch (error) {
      if (!sameOperator()) return;
      if (isApiError(error, 'FORBIDDEN') || isApiError(error, 'UNAUTHENTICATED')) {
        setEditing(null);
        await client.invalidateQueries({ queryKey: SESSION_KEY });
      }
      if (!editing || isApiError(error, 'FORBIDDEN')) await client.invalidateQueries({ queryKey: key });
      notify('처리하지 못했습니다', errorMessage(error));
    } finally {
      lock.current = false;
    }
  }
  const inventory = view === 'inventory';
  const items = deskItems(desk.data?.items ?? [], keyword);
  const loans = deskLoans(desk.data?.loans ?? [], view, keyword);
  const count = inventory ? items.length : loans.length;
  const cell = [styles.cell, wide && styles.column, { borderColor: t.line }];
  return (
    <Screen onRefresh={() => desk.refetch({ cancelRefetch: false })}>
      <Chips
        value={view}
        options={options}
        onChange={(value) => {
          if (busy || value === view) return;
          setView(value);
          setKeyword('');
          setLimit(pageSize);
        }}
      />
      {desk.isPending ? (
        <LoadingState layout={inventory ? 'catalog' : view === 'current' ? 'handover' : 'workflow'} />
      ) : desk.isError ? (
        <Gutter style={styles.section}>
          <EmptyState
            title={isApiError(desk.error, 'NOT_FOUND') ? '대여 서비스 준비 중' : errorMessage(desk.error)}
          />
          <Button label="다시 시도" variant="secondary" onPress={() => void desk.refetch()} />
        </Gutter>
      ) : (
        <Gutter style={[styles.section, wide && styles.wide]}>
          <TextField
            label={inventory ? '물품 찾기' : '접수 찾기'}
            value={keyword}
            maxLength={100}
            placeholder={inventory ? '물품명 또는 분류' : '접수번호 끝 8자리 또는 물품명'}
            onChangeText={(v) => {
              setKeyword(v);
              setLimit(pageSize);
            }}
          />
          <View style={styles.line}>
            <Txt variant="title2" accessibilityRole="header">
              {inventory
                ? `물품 ${count}종`
                : view === 'current'
                  ? `처리할 대여 ${count}건`
                  : `처리 이력 ${count}건`}
            </Txt>
            {inventory && (
              <Button label="물품 등록" size="md" disabled={busy} onPress={() => setEditing({})} />
            )}
          </View>
          {view === 'history' && (
            <Txt variant="caption" color="textTertiary">
              반납·취소·기한 만료 내역을 최근 100건까지 표시합니다.
            </Txt>
          )}
          {count === 0 && (
            <EmptyState
              title={
                keyword.trim()
                  ? '일치하는 항목이 없습니다'
                  : inventory
                    ? '등록된 물품이 없습니다'
                    : view === 'current'
                      ? '처리할 대여가 없습니다'
                      : '처리 이력이 없습니다'
              }
            />
          )}
          <View style={wide && styles.grid}>
            {inventory
              ? items.slice(0, limit).map((i) => (
                  <View key={i.id} style={cell}>
                    <ListRow
                      title={i.name}
                      meta={i.category + (i.published ? '' : ' · 비공개')}
                      subtitle={`대여 가능 ${i.available}개 · 전체 ${i.stock}개`}
                      onPress={busy ? undefined : () => setEditing({ item: i })}
                    />
                  </View>
                ))
              : loans.slice(0, limit).map((loan) => (
                  <View key={loan.id} style={cell}>
                    <Receipt
                      loan={loan}
                      checkedAt={desk.dataUpdatedAt}
                      busy={busy}
                      onPress={() => {
                        const action = handoverAction(loan);
                        if (!action) {
                          void desk.refetch();
                          return;
                        }
                        void run(
                          () => rentalDeskApi.handover(loan.id, action),
                          action === 'issue' ? '물품을 전달했습니다.' : '반납을 확인했습니다.',
                          loan,
                        );
                      }}
                    />
                  </View>
                ))}
          </View>
          {count > limit && (
            <Button label="더 보기" variant="text" onPress={() => setLimit(limit + pageSize)} />
          )}
          {editing && (
            <RentalStock
              item={editing.item}
              inventory={desk.data.items}
              busy={busy}
              onClose={() => setEditing(null)}
              onSave={(body, id) =>
                void run(
                  () => rentalDeskApi.save(body, id),
                  id ? '물품을 수정했습니다.' : '물품을 등록했습니다.',
                )
              }
            />
          )}
        </Gutter>
      )}
    </Screen>
  );
}

function Receipt({
  loan,
  checkedAt,
  busy,
  onPress,
}: {
  loan: RentalRecord;
  checkedAt: number;
  busy: boolean;
  onPress: () => void;
}) {
  const action = handoverAction(loan, checkedAt);
  const overdue = loan.status === 'active' && loan.dueAt && Date.parse(loan.dueAt) < checkedAt;
  const status = loan.status === 'pending' && !action ? 'expired' : loan.status;
  const deadline = action === 'issue' ? loan.expiresAt : loan.dueAt;
  return (
    <View style={styles.receipt}>
      <View style={styles.line}>
        <Txt variant="label" color="textSecondary">
          접수 {loan.id.slice(-8)}
        </Txt>
        <Badge
          text={overdue ? '반납 기한 지남' : loanLabels[status]}
          tone={overdue ? 'danger' : action === 'issue' ? 'warning' : action ? 'brand' : 'neutral'}
        />
      </View>
      <Txt variant="title3">{loanText(loan)}</Txt>
      <Txt color="textSecondary">
        수령 {loan.pickup} · 반납 {loan.returnPlace}
      </Txt>
      {action && deadline ? (
        <Txt variant="label">
          {action === 'issue' ? '수령' : '반납'} 기한 {rentalTime(deadline)}
        </Txt>
      ) : (
        <Txt variant="label" color="textTertiary">
          신청 {rentalTime(loan.createdAt)}
        </Txt>
      )}
      {action && (
        <Button
          label={action === 'issue' ? '물품 전달' : '반납 확인'}
          disabled={busy}
          variant={action === 'issue' ? 'primary' : 'secondary'}
          onPress={onPress}
        />
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  section: { gap: space.lg, paddingTop: space.lg },
  wide: { paddingHorizontal: 32 },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '4%' },
  cell: { borderBottomWidth: StyleSheet.hairlineWidth },
  column: { width: '48%' },
  receipt: { gap: space.md, paddingVertical: space.lg },
});
