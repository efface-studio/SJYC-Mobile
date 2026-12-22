import { useState } from 'react';
import { membershipGuide, needsGuardian } from '@/domain/membership';
import type { FieldErrors } from '@/domain/schemas';
import { SelectField, TextField, SwitchRow, Txt } from '~/ds';

export function useMemberFields() {
  const [inputs, setInputs] = useState({
    sex: '',
    residence: '',
    guardianName: '',
    guardianRelation: '',
    guardianConsent: false,
  });
  return { inputs, setInputs };
}
export function MemberFields({
  birth,
  form,
  errors,
}: {
  birth: string;
  form: ReturnType<typeof useMemberFields>;
  errors: FieldErrors;
}) {
  const { inputs, setInputs } = form;
  const set = (patch: Partial<typeof inputs>) => setInputs((prev) => ({ ...prev, ...patch }));
  return (
    <>
      <SelectField
        label="성별"
        value={inputs.sex}
        onChange={(sex) => set({ sex })}
        options={[
          { label: '남성', value: '남' },
          { label: '여성', value: '여' },
        ]}
        error={inputs.sex ? undefined : errors.sex}
      />
      <SelectField
        label="거주 지역"
        value={inputs.residence}
        onChange={(residence) => set({ residence })}
        options={[
          { label: '중구', value: '중구' },
          { label: '타지역', value: '타지역' },
        ]}
        error={inputs.residence ? undefined : errors.residence}
      />
      <Txt variant="caption" color="textSecondary">
        성별과 거주 지역은 시설 이용 실적 집계에 사용합니다. {membershipGuide}
      </Txt>
      {needsGuardian(birth) && (
        <>
          <Txt variant="bodyStrong" accessibilityRole="header">
            법정대리인 동의
          </Txt>
          <TextField
            label="법정대리인 이름"
            maxLength={40}
            value={inputs.guardianName}
            onChangeText={(guardianName) => set({ guardianName })}
            error={errors.guardianName}
            autoComplete="off"
          />
          <TextField
            label="이용자와의 관계"
            maxLength={20}
            value={inputs.guardianRelation}
            onChangeText={(guardianRelation) => set({ guardianRelation })}
            error={errors.guardianRelation}
          />
          <SwitchRow
            label="[필수] 법정대리인 동의"
            description="법정대리인으로서 이용자의 가입과 개인정보 수집·이용에 동의합니다."
            value={inputs.guardianConsent}
            onValueChange={(guardianConsent) => set({ guardianConsent })}
            error={inputs.guardianConsent ? undefined : errors.guardianConsent}
          />
        </>
      )}
    </>
  );
}
