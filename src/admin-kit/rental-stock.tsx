import { useState } from 'react';
import { Modal, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import type { RentalItem } from '@/domain/rental';
import { Button, FormSection, Gutter, Screen, SwitchRow, TextField, Txt, space, useTheme } from '~/ds';
import { TabletColumns } from '~/ds/tablet';
import { confirm, notify } from '~/shared/dialogs';
import { deskItems, itemForm, stockInput, stockNumbers, stockText, type Stock } from './rental-desk';

type Props = {
  item?: RentalItem;
  inventory: RentalItem[];
  busy: boolean;
  onClose: () => void;
  onSave: (body: Stock, id?: string) => void;
};

export function RentalStock({ item, inventory, busy, onClose, onSave }: Props) {
  const t = useTheme();
  const [form, setForm] = useState(() => itemForm(item));
  const [keyword, setKeyword] = useState('');
  const [dirty, setDirty] = useState(false);
  const [limit, setLimit] = useState(12);
  const options = deskItems(inventory, keyword).filter((i) => i.id !== item?.id);
  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    if (busy) return;
    setDirty(true);
    setForm((previous) => ({ ...previous, [key]: value }));
  }
  async function close() {
    if (busy) return;
    if (
      !dirty ||
      (await confirm({
        title: '편집을 취소할까요?',
        message: '입력한 내용은 저장되지 않습니다.',
        destructive: true,
        confirmLabel: '편집 취소',
        cancelLabel: '계속 편집',
      }))
    )
      onClose();
  }
  function save() {
    if (busy) return;
    const body = stockInput(form, item?.id);
    if ('error' in body) return notify('입력 내용 확인', body.error);
    onSave(body.value, item?.id);
  }
  return (
    <Modal visible presentationStyle="fullScreen" onRequestClose={() => void close()}>
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
          <Gutter
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: space.md,
            }}
          >
            <Txt variant="title2" accessibilityRole="header" style={{ flex: 1 }}>
              {item ? '물품 수정' : '물품 등록'}
            </Txt>
            <Button label="취소" variant="text" size="md" disabled={busy} onPress={() => void close()} />
          </Gutter>
          <Screen>
            <TabletColumns>
              <FormSection title="물품 정보">
                {stockText.map(([key, label, max]) => (
                  <TextField
                    key={key}
                    label={key === 'description' ? '설명 (선택)' : label}
                    value={form[key]}
                    onChangeText={(v) => update(key, v)}
                    maxLength={max}
                    multiline={key === 'description'}
                  />
                ))}
              </FormSection>
              <View>
                <FormSection title="수량과 이용 시간">
                  {stockNumbers.map(([key, label, min, max]) => (
                    <TextField
                      key={key}
                      label={label}
                      placeholder={`${min}~${max}`}
                      keyboardType="number-pad"
                      value={form[key]}
                      onChangeText={(v) => update(key, v)}
                      maxLength={String(max).length}
                    />
                  ))}
                </FormSection>
                <FormSection title="신청 설정">
                  <SwitchRow
                    label="대여 목록에 공개"
                    value={form.published}
                    onValueChange={(v) => update('published', v)}
                  />
                  <SwitchRow
                    label="회원 전용"
                    value={form.membersOnly}
                    onValueChange={(v) => update('membersOnly', v)}
                  />
                  <SwitchRow
                    label="신청 즉시 대여 시작"
                    description="직원의 전달 확인 없이 대여가 시작됩니다."
                    value={form.selfService}
                    onValueChange={(v) => update('selfService', v)}
                  />
                </FormSection>
              </View>
            </TabletColumns>
            {inventory.some((i) => i.id !== item?.id) && (
              <FormSection title={`함께 대여할 물품 · ${form.linkedIds.length}/30`}>
                {inventory.length > 12 && (
                  <TextField
                    label="연계 물품 찾기"
                    placeholder="물품명 또는 분류"
                    value={keyword}
                    onChangeText={(text) => {
                      setKeyword(text);
                      setLimit(12);
                    }}
                  />
                )}
                {options.slice(0, limit).map((i) => {
                  const selected = form.linkedIds.includes(i.id);
                  return (
                    <SwitchRow
                      key={i.id}
                      label={i.name}
                      description={i.published ? i.category : i.category + ' · 비공개'}
                      disabled={!selected && form.linkedIds.length >= 30}
                      value={selected}
                      onValueChange={(value) =>
                        update(
                          'linkedIds',
                          value ? [...form.linkedIds, i.id] : form.linkedIds.filter((id) => id !== i.id),
                        )
                      }
                    />
                  );
                })}
                {!options.length && <Txt color="textSecondary">일치하는 물품이 없습니다.</Txt>}
                {options.length > limit && (
                  <Button label="더 보기" variant="text" onPress={() => setLimit(limit + 12)} />
                )}
              </FormSection>
            )}
            <FormSection>
              <Button
                label={item ? '변경 사항 저장' : '물품 등록'}
                loading={busy}
                disabled={busy}
                onPress={save}
              />
            </FormSection>
          </Screen>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
