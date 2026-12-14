import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useState, useRef } from 'react';
import { View, Platform, TextInput } from 'react-native';
import { useSession } from '@/features/auth/session';
import { rentalApi } from '@/api/rentals';
import { errorMessage } from '@/api/errors';
import {
  loanLabels,
  rentalChoices,
  rentalTime,
  ages,
  type PartyRow,
  type RentalItem,
  type RentalRecord,
} from '@/domain/rental';
import { Button, Chips, Divider, Gutter, ListRow, Screen, Txt, useTheme } from '~/ds';
import { openScreen } from '~/shared/navigation';
export default function Rentals() {
  const session = useSession(),
    user = session.data?.user,
    theme = useTheme(),
    qc = useQueryClient();
  const catalog = useQuery({
    queryKey: ['rental-items'],
    queryFn: rentalApi.catalog,
    refetchInterval: 15000,
  });
  const mine = useQuery({
    queryKey: ['rentals', user?.id],
    queryFn: rentalApi.mine,
    enabled: !!user,
    refetchInterval: 15000,
  });
  const [tab, setTab] = useState<'items' | 'mine'>('items'),
    [item, setItem] = useState<RentalItem | null>(null),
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
  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['rental-items'] }),
      qc.invalidateQueries({ queryKey: ['rentals', user?.id] }),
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
      setItem(null);
      setCancel('');
      setReplace(null);
      setTab('mine');
      setMessage(success);
      await refresh();
    } catch (e) {
      setMessage(errorMessage(e));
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
  return (
    <>
      <Stack.Screen options={{ title: '물품 대여' }} />
      <Screen onRefresh={refresh}>
        <Gutter style={{ gap: 16, paddingVertical: 20 }}>
          <Txt variant="title1">물품 대여</Txt>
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
              }}
              options={[
                { label: '대여 물품', value: 'items' },
                { label: '나의 대여 현황', value: 'mine' },
              ]}
            />
          )}
          {tab === 'mine' ? (
            !user ? (
              <Button label="로그인하고 내역 보기" onPress={() => openScreen('/login')} />
            ) : mine.isError ? (
              <Button label={errorMessage(mine.error) + ' · 다시 시도'} onPress={() => void mine.refetch()} />
            ) : mine.isPending ? (
              <Txt>불러오는 중…</Txt>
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
              label={errorMessage(catalog.error) + ' · 다시 시도'}
              onPress={() => void catalog.refetch()}
            />
          ) : catalog.isPending ? (
            <Txt>불러오는 중…</Txt>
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
              {rows
                .filter(
                  (i) => (category === '전체' || category === i.category) && (!onlyStock || i.available > 0),
                )
                .map((i) => (
                  <ListRow
                    key={i.id}
                    title={i.name}
                    subtitle={i.category + ' · 남은 수량 ' + i.available + '개'}
                    onPress={() => open(i)}
                  />
                ))}
              {!rows.some(
                (i) => (category === '전체' || category === i.category) && (!onlyStock || i.available > 0),
              ) && <Txt>표시할 물품이 없습니다.</Txt>}
            </>
          ) : (
            <>
              <Button variant="secondary" label="물품 목록" onPress={() => setItem(null)} />
              <Txt variant="title3">{item.name}</Txt>
              <Txt>{item.description}</Txt>
              <Txt>
                {item.durationMinutes}분 이용 · 수령 {item.pickup} · 반납 {item.returnPlace}
              </Txt>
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
                      disabled={
                        qty >= Math.min(item.maxQuantity, rows.find((i) => i.id === item.id)?.available ?? 0)
                      }
                      onPress={() => setQty(qty + 1)}
                    />
                  </View>
                  {item.linkedIds.length > 0 && (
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
                    label={user ? '신청 내용 확인' : '로그인하고 신청'}
                    disabled={qty > (rows.find((i) => i.id === item.id)?.available ?? 0)}
                    onPress={() => (user ? setConfirm(true) : openScreen('/login'))}
                  />
                </>
              ) : (
                <>
                  <Txt>
                    {item.name} {qty}개{linked ? ' · ' + rows.find((i) => i.id === linked)?.name : ''} · 총{' '}
                    {total}명
                  </Txt>
                  <Button
                    label={replace ? '변경 확정' : '대여 신청 확정'}
                    disabled={busy}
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
                  <Button variant="secondary" label="수정" onPress={() => setConfirm(false)} />
                </>
              )}
            </>
          )}
        </Gutter>
      </Screen>
    </>
  );
}
