import { editMobilePhone, formatMobilePhone } from '@/lib/phone';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useCallback, useRef, useState, type ReactNode, type Ref } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type TextInputProps,
} from 'react-native';
import { pickOption } from './sheet';
import { useFieldFocus } from './field-scroll';
import { Tap } from './components';
import { FONT, Txt } from './text';
import { radius, space, useTheme } from './tokens';
import { Icon } from '~/shared/icon';

function FieldShell({
  label,
  error,
  hint,
  children,
  counter,
  onLabelPress,
}: {
  label?: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  counter?: string;
  onLabelPress?: () => void;
}) {
  const t = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {label && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
          {onLabelPress ? (
            <Pressable onPress={onLabelPress} accessible={false}>
              <Txt variant="captionStrong" color="textSecondary">{label}</Txt>
            </Pressable>
          ) : (
            <Txt variant="captionStrong" color="textSecondary">{label}</Txt>
          )}
          {counter && <Txt variant="caption" color="textSecondary">{counter}</Txt>}
        </View>
      )}
      {children}
      {error ? (
        <Txt variant="caption" color={t.tone.danger.fg} accessibilityRole="text">
          {error}
        </Txt>
      ) : hint ? (
        <Txt variant="caption" color="textTertiary">
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

/** 입력 필드 — RN TextInput(OS 기본 키보드·자동완성·붙여넣기 메뉴) */
export function TextField({
  label,
  value,
  onChangeText,
  error,
  hint,
  placeholder,
  multiline,
  keyboardType,
  secureTextEntry,
  maxLength,
  showCount,
  autoComplete,
  autoCapitalize = 'none',
  autoCorrect,
  autoFocus,
  returnKeyType,
  onSubmitEditing,
  trailing,
  ref,
}: {
  label?: string;
  value: string;
  onChangeText: (v: string) => void;
  error?: string;
  hint?: string;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: KeyboardTypeOptions;
  secureTextEntry?: boolean;
  maxLength?: number;
  showCount?: boolean;
  autoComplete?: TextInputProps['autoComplete'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  autoCorrect?: boolean;
  autoFocus?: boolean;
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmitEditing?: () => void;
  trailing?: ReactNode;
  /** 다음 입력칸으로 포커스를 옮길 때 사용 (React 19 ref prop) */
  ref?: Ref<TextInput>;
}) {
  const t = useTheme();
  const onFieldFocus = useFieldFocus();
  const inputRef = useRef<TextInput>(null);
  const attachInput = useCallback((node: TextInput | null) => {
    inputRef.current = node;
    if (typeof ref === 'function') return ref(node);
    if (ref) ref.current = node;
  }, [ref]);
  const [focused, setFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const phone = keyboardType === 'phone-pad' || autoComplete === 'tel';
  const displayed = phone ? formatMobilePhone(value) : value;
  const input = (
    <TextInput
      ref={attachInput}
      value={displayed}
      onChangeText={phone ? (next) => onChangeText(editMobilePhone(displayed, next)) : onChangeText}
      placeholder={placeholder}
      placeholderTextColor={t.textTertiary}
      multiline={multiline}
      keyboardType={keyboardType}
      secureTextEntry={secureTextEntry && !passwordVisible}
      maxLength={maxLength}
      autoComplete={autoComplete}
      autoCapitalize={autoCapitalize}
      autoCorrect={autoCorrect}
      autoFocus={autoFocus}
      returnKeyType={returnKeyType}
      onSubmitEditing={onSubmitEditing ? () => onSubmitEditing() : undefined}
      submitBehavior={multiline ? 'newline' : undefined}
      accessibilityLabel={label ?? placeholder}
      onFocus={() => { setFocused(true); onFieldFocus(); }}
      onBlur={() => setFocused(false)}
      textAlignVertical={multiline ? 'top' : 'center'}
      style={[
        styles.input,
        {
          color: t.text,
          backgroundColor: t.bgSubtle,
          borderColor: error ? t.tone.danger.fg : focused ? t.action : 'transparent',
          minHeight: multiline ? 120 : 52,
          paddingTop: multiline ? 14 : 0,
        },
        secureTextEntry && { paddingRight: 52 },
        trailing ? { flex: 1, minWidth: 0, borderWidth: 0, paddingRight: 2 } : undefined,
      ]}
    />
  );
  const field = secureTextEntry ? (
    <View style={trailing ? { flex: 1 } : undefined}>
      {input}
      <Tap
        rounded={22}
        accessibilityLabel={`${label ?? '비밀번호'} ${passwordVisible ? '숨기기' : '보기'}`}
        onPress={() => setPasswordVisible((shown) => !shown)}
        style={styles.passwordToggle}
      >
        <Icon ios={passwordVisible ? 'eye.slash' : 'eye'} android={passwordVisible ? 'visibility_off' : 'visibility'} size={20} color={t.textSecondary} />
      </Tap>
    </View>
  ) : input;
  return (
    <FieldShell label={label} onLabelPress={() => inputRef.current?.focus()} error={error} hint={hint} counter={showCount && maxLength ? `${value.length} / ${maxLength}자` : undefined}>
      {trailing ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            borderRadius: radius.md,
            borderWidth: 1.5,
            paddingRight: 4,
            backgroundColor: t.bgSubtle,
            borderColor: error ? t.tone.danger.fg : focused ? t.action : 'transparent',
          }}
        >
          {field}
          {trailing}
        </View>
      ) : (
        field
      )}
    </FieldShell>
  );
}

/** 선택 필드 — 누르면 iOS 액션 시트 / Android 바텀 시트 */
export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  placeholder = '선택해 주세요',
  error,
}: {
  label?: string;
  value: T | '';
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  placeholder?: string;
  error?: string;
}) {
  const t = useTheme();
  const current = options.find((o) => o.value === value);
  return (
    <FieldShell label={label} error={error}>
      <Tap
        rounded={radius.md}
        accessibilityLabel={`${label ?? ''} ${current?.label ?? placeholder}`}
        onPress={async () => {
          const i = await pickOption(
            label ?? placeholder,
            options.map((o) => o.label),
            options.findIndex((o) => o.value === value),
          );
          const picked = i === null ? undefined : options[i];
          if (picked) onChange(picked.value);
        }}
        style={[
          styles.select,
          { backgroundColor: t.bgSubtle, borderColor: error ? t.tone.danger.fg : 'transparent' },
        ]}
      >
        <Txt variant="body" color={current ? 'text' : 'textTertiary'} style={{ flex: 1 }}>
          {current?.label ?? placeholder}
        </Txt>
        <Icon ios="chevron.down" android="expand_more" color={t.textTertiary} size={14} />
      </Tap>
    </FieldShell>
  );
}

/** 날짜 필드 — OS 기본 날짜 선택기 (iOS UIDatePicker / Android Material 날짜 다이얼로그). 값은 YYYY-MM-DD */
export function DateField({
  label,
  value,
  onChange,
  minimumDate,
  maximumDate,
  error,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  minimumDate?: Date;
  maximumDate?: Date;
  error?: string;
}) {
  const t = useTheme();
  const date = value ? new Date(`${value}T12:00:00`) : new Date();
  const toYmd = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (Platform.OS === 'ios') {
    return (
      <FieldShell label={label} error={error}>
        <View style={[styles.select, { backgroundColor: t.bgSubtle }]}>
          <DateTimePicker
            value={date}
            mode="date"
            display="compact"
            locale="ko-KR"
            accentColor={t.action}
            minimumDate={minimumDate}
            maximumDate={maximumDate}
            onValueChange={(_e, d) => onChange(toYmd(d))}
          />
        </View>
      </FieldShell>
    );
  }
  return (
    <FieldShell label={label} error={error}>
      <Tap
        rounded={radius.md}
        accessibilityLabel={`${label ?? '날짜'} ${value || '선택'}`}
        onPress={() =>
          DateTimePickerAndroid.open({
            value: date,
            mode: 'date',
            minimumDate,
            maximumDate,
            onValueChange: (_e, d) => onChange(toYmd(d)),
          })
        }
        style={[styles.select, { backgroundColor: t.bgSubtle }]}
      >
        <Txt variant="body" color={value ? 'text' : 'textTertiary'} style={{ flex: 1 }}>
          {value || '날짜 선택'}
        </Txt>
        <Icon ios="calendar" android="calendar_month" color={t.textTertiary} size={16} />
      </Tap>
    </FieldShell>
  );
}

/** 동의·설정 토글 — OS 기본 Switch */
export function SwitchRow({
  label,
  description,
  link,
  value,
  onValueChange,
  disabled,
  error,
}: {
  label: string;
  description?: string;
  link?: { label: string; onPress: () => void };
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
  error?: string;
}) {
  const t = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <View style={styles.switchRow}>
        <View style={styles.switchCopy}>
          <Txt variant="label">{label}</Txt>
          {description && <Txt variant="caption" color="textTertiary">{description}</Txt>}
          {link && (
            <Pressable accessibilityRole="link" accessibilityLabel={link.label} onPress={link.onPress} style={styles.switchLink}>
              <Txt variant="caption" color="action">{link.label}</Txt>
            </Pressable>
          )}
        </View>
        <Switch
          disabled={disabled}
          value={value}
          onValueChange={onValueChange}
          accessibilityLabel={label}
          accessibilityHint={description}
          trackColor={{ true: t.tone.brand.fill, false: t.lineStrong }}
          thumbColor={Platform.OS === 'android' ? t.bg : undefined}
        />
      </View>
      {error && (
        <Txt variant="caption" color={t.tone.danger.fg}>
          {error}
        </Txt>
      )}
    </View>
  );
}

/** 폼 섹션 — 제목과 필드 묶음 */
export function FormSection({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.lg, paddingHorizontal: 20, paddingTop: space.xxl }}>
      {title && <Txt variant="title3">{title}</Txt>}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  passwordToggle: { position: 'absolute', right: 4, top: 4, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: {
    borderRadius: radius.md,
    borderWidth: 1.5,
    paddingHorizontal: 16,
    fontFamily: FONT.regular,
    fontSize: 16,
  },
  select: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: 'transparent',
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  switchLink: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  switchCopy: { flex: 1, minWidth: 0, gap: space.xs },
});
