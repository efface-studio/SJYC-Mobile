/** 입력란이 이미 보이면 스크롤 위치를 유지한다. 좌표는 모두 같은 창을 기준으로 한다. */
export function fieldScrollDelta(top: number, height: number, visibleTop: number, visibleBottom: number) {
  const bottom = top + height;
  if (height <= 0 || visibleBottom <= visibleTop) return 0;
  if (height > visibleBottom - visibleTop) {
    if (bottom < visibleBottom) return bottom - visibleBottom;
    if (top > visibleTop) return top - visibleTop;
    return 0;
  }
  if (bottom > visibleBottom) return bottom - visibleBottom;
  if (top < visibleTop) return top - visibleTop;
  return 0;
}
