import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const configPath = require.resolve('../metro.config.js');
const root = path.dirname(configPath);

function resolve(mode, demo, relativePath) {
  const original = process.env;
  try {
    process.env = { ...original, EXPO_PUBLIC_API_MODE: mode, EXPO_PUBLIC_DEMO_DATA: demo };
    delete require.cache[configPath];
    const config = require(configPath);
    const context = {
      resolveRequest: () => ({ type: 'sourceFile', filePath: path.join(root, relativePath) }),
    };
    return (config.resolver.resolveRequest ?? context.resolveRequest)(context, relativePath, 'ios').type;
  } finally {
    process.env = original;
    delete require.cache[configPath];
  }
}

test('실서버 앱은 로그인 시연 정보와 모의 클라이언트를 번들에서 제외한다', () => {
  for (const file of [
    'src/core/api/mock/client.ts',
    'src/core/api/mock/seed.ts',
    'src/shared/demo-login.ts',
  ]) {
    assert.equal(resolve('http', '', file), 'empty');
  }
  for (const file of ['src/core/api/http.ts', 'src/core/api/index.ts', 'src/user/login.tsx']) {
    assert.equal(resolve('http', '', file), 'sourceFile');
  }
});

test('시연을 명시하거나 모의 서버를 선택했을 때는 개발용 데이터를 쓸 수 있다', () => {
  assert.equal(resolve('mock', '', 'src/core/api/mock/client.ts'), 'sourceFile');
  assert.equal(resolve('http', '1', 'src/shared/demo-login.ts'), 'sourceFile');
});
