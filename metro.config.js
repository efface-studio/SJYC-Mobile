const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');

const config = getDefaultConfig(__dirname);

// CI가 변환 캐시를 재사용해도 각 앱에는 해당 빌드의 API 주소가 포함되어야 한다.
config.cacheVersion = JSON.stringify([
  config.cacheVersion,
  process.env.APP_FLAVOR ?? 'user',
  process.env.EXPO_PUBLIC_API_MODE ?? '',
  process.env.EXPO_PUBLIC_API_BASE_URL ?? '',
  process.env.EXPO_PUBLIC_DEMO_DATA ?? '',
]);

// 실서버 빌드에서는 개발용 DB와 데모 로그인 정보가 번들에 포함되지 않도록 한다.
// 모의 서버와 시연 서버는 기존처럼 예시 계정으로 테스트할 수 있다.
if (process.env.EXPO_PUBLIC_API_MODE === 'http' && process.env.EXPO_PUBLIC_DEMO_DATA !== '1') {
  const fixtures = path.join(__dirname, 'src/core/api/mock') + path.sep;
  const demoLogin = path.join(__dirname, 'src/shared/demo-login.ts');
  const originalResolver = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, name, platform) => {
    const resolved = (originalResolver ?? context.resolveRequest)(context, name, platform);
    if (
      resolved.type === 'sourceFile' &&
      (resolved.filePath.startsWith(fixtures) || resolved.filePath === demoLogin)
    ) {
      return { type: 'empty' };
    }
    return resolved;
  };
}

module.exports = config;
