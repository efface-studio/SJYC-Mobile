import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '@/api';
import { facilityApi } from '@/api/facilities';
import { memberProfileSchema } from '@/domain/membership';
import { parseValues, type FieldErrors } from '@/domain/schemas';
import type { User } from '@/domain/types';
import { SESSION_KEY, useLogout } from '@/features/auth/session';
import { Button, FormSection, Txt } from '~/ds';
import { AttendanceQR } from '~/shared/attendance-qr';
import { BirthDateField } from '~/shared/birth-date-field';
import { notify } from '~/shared/dialogs';
import { MemberFields, useMemberFields } from '~/shared/member-fields';

function MembershipQR() {
  const [pass, setPass] = useState<Awaited<ReturnType<typeof facilityApi.qr>> | null>(null);
  const [loading, setLoading] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const generation = useRef(0);
  const clear = useCallback(() => {
    generation.current++;
    setPass(null);
    setLoading(false);
    setSeconds(0);
  }, []);
  useFocusEffect(
    useCallback(() => {
      const sub = AppState.addEventListener('change', (state) => {
        if (state !== 'active') clear();
      });
      return () => {
        sub.remove();
        clear();
      };
    }, [clear]),
  );
  useEffect(() => {
    if (!pass) return;
    const id = setInterval(() => {
      const left = Math.ceil((Date.parse(pass.expiresAt) - Date.now()) / 1000);
      if (left <= 0) clear();
      else setSeconds(left);
    }, 1000);
    return () => clearInterval(id);
  }, [pass, clear]);
  const request = async () => {
    if (loading) return;
    const current = ++generation.current;
    setLoading(true);
    try {
      const result = await facilityApi.qr();
      if (generation.current !== current) return;
      setSeconds(Math.max(0, Math.ceil((Date.parse(result.expiresAt) - Date.now()) / 1000)));
      setPass(result);
    } catch (e) {
      if (generation.current === current) notify('회원 QR을 발급할 수 없습니다', errorMessage(e));
    } finally {
      if (generation.current === current) setLoading(false);
    }
  };
  return (
    <>
      {pass && (
        <>
          <AttendanceQR payload={pass.code} member />
          <Txt variant="caption" color="textSecondary">
            키오스크에 보여 주세요. 한 번만 사용할 수 있습니다. 남은 시간 {seconds}초
          </Txt>
          <Button label="QR 닫기" variant="secondary" onPress={clear} />
        </>
      )}
      <Button label={pass ? '새 QR 발급' : '회원 QR 보기'} onPress={request} loading={loading} />
    </>
  );
}

export function MemberProfile({ user }: { user: User }) {
  const fields = useMemberFields();
  const [birth, setBirth] = useState(user.birthDate ?? '');
  const [errors, setErrors] = useState<FieldErrors>({});
  const qc = useQueryClient();
  const logout = useLogout();
  const save = useMutation({
    mutationFn: api.me.completeMembership,
    onSuccess: (result) => {
      if (result.pendingApproval) {
        notify('법정대리인 확인 대기', '센터에서 증빙을 확인한 뒤 로그인할 수 있습니다.');
        logout.mutate();
        return;
      }
      void qc.invalidateQueries({ queryKey: SESSION_KEY });
      notify('시설 이용자 등록 완료', '회원번호 ' + result.memberNo);
    },
    onError: (e) => notify('등록하지 못했습니다', errorMessage(e)),
  });
  return (
    <FormSection title="시설 이용자 정보">
      {user.memberNo && <Txt variant="title2">회원번호 {user.memberNo}</Txt>}
      {user.memberNo && user.sex && user.residence && user.birthDate && !user.pendingApproval ? (
        <>
          <Txt variant="body" color="textSecondary">
            {user.birthDate} · {user.sex} · {user.residence}
          </Txt>
          <MembershipQR />
        </>
      ) : (
        <>
          <Txt variant="caption">첫 시설 이용 전에 실제 이용자 정보를 등록해 주세요.</Txt>
          {user.birthDate ? (
            <Txt variant="bodyStrong">생년월일 {user.birthDate}</Txt>
          ) : (
            <BirthDateField value={birth} onChange={setBirth} error={errors.birthDate} />
          )}
          <MemberFields birth={birth} form={fields} errors={errors} />
          <Button
            label="이용자 정보 등록"
            loading={save.isPending}
            onPress={() => {
              const parsed = parseValues(memberProfileSchema, { birthDate: birth, ...fields.inputs });
              if (!parsed.ok) return setErrors(parsed.errors);
              setErrors({});
              save.mutate(parsed.data);
            }}
          />
        </>
      )}
    </FormSection>
  );
}
