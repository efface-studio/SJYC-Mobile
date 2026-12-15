import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useIsFocused } from 'expo-router';
import { useState, useRef } from 'react';
import { View, Platform, StyleSheet, TextInput } from 'react-native';
import { useSession } from '@/features/auth/session';
import { rentalApi } from '@/api/rentals';
import { errorMessage, isApiError } from '@/api/errors';
import {
  loanLabels,
  rentalChoices,
  rentalTime,
  ages,
  type PartyRow,
  type RentalItem,
  type RentalRecord,
} from '@/domain/rental';
import { Button, Chips, Divider, Gutter, ListRow, LoadingState, Screen, Txt, useTheme } from '~/ds';
import { rentalAvailability, rentalInterval, rentalReaders } from '~/shared/rental-refresh';
import { useTabletLayout } from '~/ds/tablet';
import { Icon, type IconProps } from '~/shared/icon';
import { openScreen } from '~/shared/navigation';

function rentalSymbol(item: RentalItem): IconProps['ios'] {
  if (item.category === '음악 물품') return 'music.note';
  if (item.category === '게임기') return 'gamecontroller';
  if (item.category === '보드게임') return 'dice';
  if (item.name === '탁구 라켓') return 'figure.table.tennis';
  if (item.name === '농구공') return 'basketball';
  return 'shippingbox';
}

export default function Rentals() {
  const session = useSession();
  const userId = session.data?.user.id;
  return <RentalDesk key={userId ?? 'guest'} userId={userId} />;
}

function RentalDesk({ userId }: { userId?: string }) {
  const { wide, catalogColumns } = useTabletLayout();
  const theme = useTheme();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'items' | 'mine'>('items');
  const active = rentalReaders(tab, useIsFocused(), !!userId);
  const catalog = useQuery({
    queryKey: ['rental-items'],
    queryFn: rentalApi.catalog,
    enabled: active.catalog,
    staleTime: 0,
    refetchInterval: ({ state }) => rentalInterval(isApiError(state.error) ? state.error.code : undefined),
  });
  const mine = useQuery({
    queryKey: ['rentals', userId],
    queryFn: rentalApi.mine,
    enabled: active.mine,
    staleTime: 0,
    gcTime: 0,
    refetchInterval: ({ state }) => rentalInterval(isApiError(state.error) ? state.error.code : undefined),
  });
  const [selection, setItem] = useState<RentalItem | null>(null),
    [qty, setQty] = useState(1),
    [linked, setLinked] = useState(''),
    [replace, setReplace] = useState<RentalRecord | null>(null);
  const [confirm, setConfirm] = useState(false),
    [cancel, setCancel] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false),
    [showParty, setShowParty] = useState(false),
    [party, setParty] = useState<PartyRow[]>([]);
  const [category, setCategory] = useState('전체'),
    [onlyStock, setOnlyStock] = useState(false);
  const ticket = useRef(''),
    lock = useRef(false);
  const refresh = async (changed = false) => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['rental-items'] }, { cancelRefetch: changed }),
      qc.invalidateQueries({ queryKey: ['rentals', userId] }, { cancelRefetch: changed }),
    ]);
  };
  const open = (i: RentalItem) => {
    setItem(i);
    setQty(1);
    setLinked('');
    setConfirm(false);
    setParty([]);
    setShowParty(false);
    setMessage('');
    ticket.current = Platform.OS === 'web' ? crypto.randomUUID() : globalThis.expo.uuidv4();
  };
  async function mutate(job: () => Promise<unknown>, success: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage('');
    try {
      await job();
      if (tab === 'items') {
        // 신청 직전 시작된 조회 결과가 새 내역을 덮지 않게 한다. 탭이 열릴 때 한 번 갱신한다.
        await qc.cancelQueries({ queryKey: ['rentals', userId] });
        await qc.invalidateQueries({ queryKey: ['rental-items'], refetchType: 'none' });
      }
      setItem(null);
      setCancel('');
      setReplace(null);
      setTab('mine');
      setMessage(success);
      if (tab === 'mine') await refresh(true);
    } catch (e) {
      setMessage(errorMessage(e));
      if (isApiError(e, 'CONFLICT') || isApiError(e, 'NOT_FOUND')) {
        setConfirm(false);
        setCancel('');
        await refresh(true);
      }
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  const change = (r: RentalRecord) => {
    setReplace(r);
    setTab('items');
    setMessage('변경할 물품을 선택해 주세요.');
  };
  const total = 1 + party.reduce((v, r) => v + r.male + r.female, 0),
    rows = rentalChoices(catalog.data ?? [], replace);
  const availability = rentalAvailability(rows, selection?.id ?? '', qty, linked);
  const item = availability.current ?? selection;
  const visible = rows.filter(
    (i) => (category === '전체' || category === i.category) && (!onlyStock || i.available > 0),
  );
  return (
    <>
      <Stack.Screen options={{ title: '물품 대여' }} />
      <Screen onRefresh={refresh}>
        <Gutter style={[{ gap: 16, paddingVertical: 20 }, wide && { gap: 22, paddingHorizontal: 32 }]}>
          {message && (
            <View accessibilityLiveRegion="polite">
              <Txt>{message}</Txt>
            </View>
          )}
          {!item && (
            <Chips
              value={tab}
              onChange={(value) => {
                setTab(value);
                setReplace(null);
                setCancel('');
                setMessage('');
              }}
              options={[
                { label: '대여 물품', value: 'items' },
                { label: '나의 대여 현황', value: 'mine' },
              ]}
            />
          )}
          {tab === 'mine' ? (
            !userId ? (
              <Button label="로그인하고 내역 보기" onPress={() => openScreen('/login')} />
            ) : mine.isError ? (
              <Button label={errorMessage(mine.error) + ' · 다시 시도'} onPress={() => void mine.refetch()} />
            ) : mine.isPending ? (
              <LoadingState layout="workflow" />
            ) : mine.data.length ? (
              mine.data.map((r) => (
                <View key={r.id} style={{ gap: 8 }}>
                  <Txt>
                    {loanLabels[r.status]} · 접수 {r.id.slice(-8)}
                  </Txt>
                  <Txt variant="title3">
                    {r.lines.map((l) => l.name + ' ' + l.quantity + '개').join(', ')}
                  </Txt>
                  <Txt>
                    수령 {r.pickup} · 반납 {r.returnPlace}
                  </Txt>
                  {(r.dueAt || r.expiresAt) && (
                    <Txt>
                      {r.dueAt ? '반납' : '수령'} 기한 {rentalTime((r.dueAt || r.expiresAt)!)}
                    </Txt>
                  )}
                  {r.status === 'pending' &&
                    (cancel === r.id ? (
                      <>
                        <Txt>대여 신청을 취소할까요?</Txt>
                        <Button
                          label="취소 확정"
                          disabled={busy}
                          onPress={() =>
                            void mutate(() => rentalApi.cancel(r.id), '대여 신청을 취소했습니다.')
                          }
                        />
                        <Button variant="secondary" label="신청 유지" onPress={() => setCancel('')} />
                      </>
                    ) : (
                      <>
                        <Button variant="secondary" label="물품 변경" onPress={() => change(r)} />
                        <Button variant="secondary" label="신청 취소" onPress={() => setCancel(r.id)} />
                      </>
                    ))}
                  <Divider />
                </View>
              ))
            ) : (
              <Txt>대여 내역이 없습니다.</Txt>
            )
          ) : catalog.isError ? (
            <Button
              label={
                (isApiError(catalog.error, 'NOT_FOUND')
                  ? '대여 서비스 준비 중'
                  : errorMessage(catalog.error)) + ' · 다시 시도'
              }
              onPress={() => void catalog.refetch()}
            />
          ) : catalog.isPending ? (
            <LoadingState layout="catalog" />
          ) : !item ? (
            <>
              <Chips
                value={category}
                onChange={setCategory}
                options={['전체', ...new Set(rows.map((i) => i.category))].map((value) => ({
                  value,
                  label: value,
                }))}
              />
              <Button
                variant="secondary"
                label={onlyStock ? '전체 재고 보기' : '대여 가능한 물품만 보기'}
                onPress={() => setOnlyStock(!onlyStock)}
              />
              <View style={wide ? styles.grid : styles.list}>
                {visible.map((i) => (
                  <View
                    key={i.id}
                    style={
                      wide && [
                        styles.cell,
                        { width: catalogColumns === 3 ? '32%' : '49%', borderColor: theme.line },
                      ]
                    }
                  >
                    <ListRow
                      title={i.name}
                      subtitle={i.category + ' · 남은 수량 ' + i.available + '개'}
                      leading={
                        wide && (
                          <View style={[styles.symbol, { backgroundColor: theme.bgSubtle }]}>
                            <Icon ios={rentalSymbol(i)} android="category" size={26} color={theme.action} />
                          </View>
                        )
                      }
                      onPress={() => open(i)}
                    />
                  </View>
                ))}
              </View>
              {!visible.length && <Txt>표시할 물품이 없습니다.</Txt>}
            </>
          ) : (
            <>
              <Button variant="secondary" label="물품 목록" disabled={busy} onPress={() => setItem(null)} />
              <Txt variant="title3">{item.name}</Txt>
              <Txt>{item.description}</Txt>
              <Txt>
                {item.durationMinutes}분 이용 · 수령 {item.pickup} · 반납 {item.returnPlace}
              </Txt>
              {!!availability.reason && (
                <View accessibilityLiveRegion="polite">
                  <Txt color="action">{availability.reason}</Txt>
                </View>
              )}
              {!confirm ? (
                <>
                  <Txt>수량 {qty}개</Txt>
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <Button
                      label="수량 줄이기"
                      variant="secondary"
                      disabled={qty === 1}
                      onPress={() => setQty(qty - 1)}
                    />
                    <Button
                      label="수량 늘리기"
                      variant="secondary"
                      disabled={qty >= availability.limit}
                      onPress={() => setQty(qty + 1)}
                    />
                  </View>
                  {(item.linkedIds.length > 0 || !!linked) && (
                    <Chips
                      value={linked}
                      onChange={setLinked}
                      options={[
                        { value: '', label: '연계 물품 없음' },
                        ...rows
                          .filter((i) => item.linkedIds.includes(i.id) && i.available > 0)
                          .map((i) => ({ value: i.id, label: i.name })),
                      ]}
                    />
                  )}
                  <Button
                    variant="secondary"
                    label={'함께 이용하는 인원 ' + (total - 1) + '명'}
                    onPress={() => setShowParty(!showParty)}
                  />
                  {showParty &&
                    ages.map((age) => (
                      <View key={age}>
                        <Txt>{age}</Txt>
                        <View style={{ flexDirection: 'row', gap: 12 }}>
                          {(['male', 'female'] as const).map((sex) => (
                            <TextInput
                              key={sex}
                              accessibilityLabel={age + ' ' + (sex === 'male' ? '남' : '여')}
                              placeholder={sex === 'male' ? '남 0' : '여 0'}
                              placeholderTextColor={theme.textTertiary}
                              keyboardType="number-pad"
                              maxLength={2}
                              style={{
                                minHeight: 48,
                                flex: 1,
                                borderWidth: 1,
                                borderColor: theme.lineStrong,
                                borderRadius: 8,
                                paddingHorizontal: 12,
                                color: theme.text,
                              }}
                              value={String(party.find((r) => r.age === age)?.[sex] || '')}
                              onChangeText={(s) => {
                                const row = party.find((r) => r.age === age) ?? { age, male: 0, female: 0 };
                                setParty([
                                  ...party.filter((r) => r.age !== age),
                                  { ...row, [sex]: Number(s.replace(/\D/g, '')) },
                                ]);
                              }}
                            />
                          ))}
                        </View>
                      </View>
                    ))}
                  <Button
                    label={userId ? '신청 내용 확인' : '로그인하고 신청'}
                    disabled={!!availability.reason}
                    onPress={() => (userId ? setConfirm(true) : openScreen('/login'))}
                  />
                </>
              ) : (
                <>
                  <Txt>
                    {item.name} {qty}개{availability.linked ? ' · ' + availability.linked.name : ''} · 총{' '}
                    {total}명
                  </Txt>
                  <Button
                    label={replace ? '변경 확정' : '대여 신청 확정'}
                    disabled={busy || !!availability.reason}
                    onPress={() =>
                      void mutate(
                        () =>
                          rentalApi.apply({
                            requestId: ticket.current,
                            itemId: item.id,
                            quantity: qty,
                            linkedId: linked || undefined,
                            party,
                            replaceId: replace?.id,
                          }),
                        '대여 내역에 반영했습니다.',
                      )
                    }
                  />
                  <Button
                    variant="secondary"
                    label="수정"
                    disabled={busy}
                    onPress={() => setConfirm(false)}
                  />
                </>
              )}
            </>
          )}
        </Gutter>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  list: { gap: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '2%' },
  cell: { borderBottomWidth: StyleSheet.hairlineWidth, justifyContent: 'center', paddingVertical: 24 },
  symbol: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
});
