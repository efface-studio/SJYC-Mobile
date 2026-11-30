import assert from 'node:assert/strict';
import test from 'node:test';
import { fieldScrollDelta } from '../src/ds/field-visibility.ts';

test('이미 보이는 입력칸을 누르면 스크롤 위치를 유지한다', () => {
  assert.equal(fieldScrollDelta(240, 52, 80, 400), 0);
});

test('열린 키보드나 상단 헤더에 가려진 만큼만 이동한다', () => {
  assert.equal(fieldScrollDelta(375, 52, 80, 400), 27);
  assert.equal(fieldScrollDelta(55, 52, 80, 400), -25);
});

test('여러 줄 입력칸이 가시 영역보다 클 때 이미 보이는 내용을 끌어내리지 않는다', () => {
  assert.equal(fieldScrollDelta(30, 500, 80, 400), 0);
  assert.equal(fieldScrollDelta(100, 500, 80, 400), 20);
  assert.equal(fieldScrollDelta(-150, 500, 80, 400), -50);
});
