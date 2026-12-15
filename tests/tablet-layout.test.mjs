import assert from 'node:assert/strict';
import test from 'node:test';
import { photoPage, scannerLayout, tabletLayout } from '../src/ds/tablet-layout.ts';

test('iPad 13형은 세로 두 열, 가로 물품 목록은 세 열을 사용한다', () => {
  assert.deepEqual(tabletLayout(true, 1032, 1), { wide: true, expanded: false, catalogColumns: 2 });
  assert.deepEqual(tabletLayout(true, 1376, 1), { wide: true, expanded: true, catalogColumns: 3 });
});

test('iPad에서 좁은 분할 화면과 큰 글자는 한 열로 전환한다', () => {
  assert.equal(tabletLayout(true, 507, 1).catalogColumns, 1);
  assert.equal(tabletLayout(true, 739, 0.85).wide, false);
  assert.equal(tabletLayout(true, 740, 1).wide, true);
  assert.equal(tabletLayout(true, 1032, 1.6).wide, false);
  assert.equal(tabletLayout(true, 1376, 1.4).catalogColumns, 2);
  assert.equal(tabletLayout(true, 1179, 1).catalogColumns, 2);
  assert.equal(tabletLayout(true, 1180, 1).catalogColumns, 3);
});

test('iPad가 아닌 기기는 화면 폭에 관계없이 기존 배치를 유지한다', () => {
  for (const width of [375, 402, 951, 1440]) {
    assert.deepEqual(tabletLayout(false, width, 1), { wide: false, expanded: false, catalogColumns: 1 });
  }
  assert.deepEqual(scannerLayout(402, 874, false), { previewHeight: 472, maxWidth: 680, guideSize: 300 });
});

test('QR 미리보기와 안내선이 iPad의 너비와 높이를 넘지 않는다', () => {
  for (const [width, height] of [[1032, 1376], [1376, 1032], [740, 420], [820, 1180], [1194, 834]]) {
    const { previewHeight, maxWidth, guideSize } = scannerLayout(width, height, true);
    assert.ok(previewHeight > 0 && previewHeight < height);
    assert.ok(maxWidth <= width - 64);
    assert.ok(guideSize > 0 && guideSize <= previewHeight - 48 && guideSize <= maxWidth);
  }
  assert.ok(scannerLayout(1032, 1376, true).guideSize > 300);
});

test('사진 페이지는 회전 후 측정된 실제 폭을 쓰고 스크롤 반동도 범위를 넘지 않는다', () => {
  assert.equal(photoPage(968, 968, 3), 1);
  assert.equal(photoPage(1312 * 2, 1312, 3), 2);
  assert.equal(photoPage(-500, 968, 3), 0);
  assert.equal(photoPage(3000, 968, 3), 2);
  assert.equal(photoPage(200, 0, 0), 0);
});
