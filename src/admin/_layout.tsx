import {useLoginPermissions} from '~/shared/login-permissions';
import { translucentHeader } from '~/shared/header';
import { Stack } from 'expo-router';
import { View } from 'react-native';
import { errorMessage } from '@/api';
import { canEnterConsole } from '@/domain/permissions';
import { useDeviceSession } from '~/shared/use-device-session';
import { Button, EmptyState, LoadingState, useTheme } from '~/ds';
import { AppProviders } from '~/shared/providers';
import { ThemeAudience } from '~/ds/tokens';

export default function RootLayout() {
  return (
    <ThemeAudience.Provider value="admin">
      <AppProviders>
        <Gate />
      </AppProviders>
    </ThemeAudience.Provider>
  );
}

/**
 * 관리자 화면은 서버 세션이 admin.access 권한을 갖거나 동아리 담당자로 지정되어 있을 때만 열린다
 * (담당자에게는 더보기의 동아리 운영·출석만 보인다).
 * 권한 판단의 근거는 항상 서버 응답(useSession)이며, 모든 API 는 서버가 다시 검증한다.
 */
function Gate() {
  const t = useTheme();
  const { session, access } = useDeviceSession();
  useLoginPermissions(access === 'signed-in' && canEnterConsole(session.data?.user),false);
  if (access === 'checking') {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: t.bg }}>
        <LoadingState layout="dashboard" />
      </View>
    );
  }
  // 이미 세션이 있는 상태에서 재확인이 실패하면 내비게이션 상태를 유지한다
  if (access === 'error') {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: t.bg }}>
        <EmptyState
          title="로그인 상태를 확인하지 못했습니다"
          description={errorMessage(session.error)}
          action={
            <Button label="다시 시도" variant="secondary" size="md" onPress={() => void session.refetch()} />
          }
        />
      </View>
    );
  }
  const allowed = access === 'signed-in' && canEnterConsole(session.data?.user);

  return (
    <Stack screenOptions={translucentHeader}>
      <Stack.Protected guard={allowed}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="account-link-return" options={{ title: '소셜 계정 연결' }} />
        <Stack.Screen name="search/index" options={{ title: '통합검색', headerTransparent: false, headerLargeTitle: false }} />
        <Stack.Screen name="search/notice/[id]" />
        <Stack.Screen name="search/program/[id]" />
        <Stack.Screen name="search/member/[id]" />
        <Stack.Screen name="search/club/[id]" />
        <Stack.Screen name="applications/[id]" options={{ title: '신청 상세' }} />
        <Stack.Screen name="usage" options={{ title: '시설 이용 실적' }} />
        <Stack.Screen name="usage-correction" options={{ title: '실적 정정' }} />
        <Stack.Screen name="reservations/[id]" options={{ title: '예약 상세' }} />
        <Stack.Screen name="inquiries/[id]" options={{ title: '문의 상세' }} />
        <Stack.Screen name="attendance/[id]" options={{ title: '출석부' }} />
        <Stack.Screen name="decision/[kind]/[ids]" options={{ title: '반려 사유', presentation: 'modal' }} />
        <Stack.Screen name="notice-preview" options={{ title: '미리보기', presentation: 'modal' }} />
      </Stack.Protected>
      <Stack.Protected guard={!allowed}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="oauth-return" options={{ title: '소셜 로그인' }} />
        <Stack.Screen name="oauth-link" options={{ title: '관리자 계정 연결' }} />
      </Stack.Protected>
    </Stack>
  );
}
