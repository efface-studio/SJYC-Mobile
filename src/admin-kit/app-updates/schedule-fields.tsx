import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { formatShortDate } from '@/lib/format';
import { Button, radius, SwitchRow, Tap, Txt, useTheme } from '~/ds';
import { seoulDateTime, withSchedulePart } from './schedule-time';

type Part = 'date' | 'time';

export function ScheduleFields({ enabled, toggle, value, change }: {
  enabled: boolean;
  toggle: (enabled: boolean) => void;
  value: Date;
  change: (date: Date) => void;
}) {
  const theme = useTheme();
  const [picker, setPicker] = useState<{ part: Part; draft: Date } | null>(null);
  const zone = 'Asia/Seoul';
  const minimum = new Date(seoulDateTime(new Date()).slice(0, 10) + 'T00:00:00+09:00');

  function open(part: Part) {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        mode: part, value, timeZoneName: zone, is24Hour: true,
        minimumDate: part === 'date' ? minimum : undefined,
        onValueChange: (_, date) => change(withSchedulePart(value, date, part)),
      });
    } else {
      setPicker({ part, draft: value });
    }
  }

  return (
    <View style={[styles.group, { backgroundColor: theme.bgSubtle }]}>
      <SwitchRow label="예약 배포" value={enabled} onValueChange={(next) => { setPicker(null); toggle(next); }} />
      {enabled && (
        <>
          {(['date', 'time'] as const).map((part) => {
            const name = part === 'date' ? '예약 날짜' : '예약 시간';
            const text = part === 'date'
              ? seoulDateTime(value).slice(0, 4) + '. ' + formatShortDate(value.toISOString())
              : seoulDateTime(value).slice(11) + ' (한국시간)';
            return (
              <Tap key={part} accessibilityLabel={name + ', ' + text} onPress={() => open(part)}
                style={[styles.row, { borderTopColor: theme.line }]}>
                <Txt variant="label">{name}</Txt>
                <Txt color="action" style={styles.value}>{text}</Txt>
              </Tap>
            );
          })}
          {picker && (
            <View style={[styles.editor, { borderTopColor: theme.line }]}>
              <DateTimePicker mode={picker.part} value={picker.draft} timeZoneName={zone}
                locale="ko-KR" display="spinner" textColor={theme.text}
                minimumDate={picker.part === 'date' ? minimum : undefined}
                onValueChange={(_, draft) => setPicker({ part: picker.part, draft })} />
              <View style={styles.actions}>
                <Button label="취소" size="md" variant="text" onPress={() => setPicker(null)} />
                <Button label="선택 완료" size="md" variant="text" onPress={() => {
                  change(withSchedulePart(value, picker.draft, picker.part));
                  setPicker(null);
                }} />
              </View>
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { paddingHorizontal: 16, paddingVertical: 4, borderRadius: radius.md },
  row: { minHeight: 48, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  value: { flexShrink: 1, textAlign: 'right', fontVariant: ['tabular-nums'] },
  editor: { borderTopWidth: StyleSheet.hairlineWidth },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12 },
});
