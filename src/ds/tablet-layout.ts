/** 분할 화면과 글자 크기를 반영한 실제 콘텐츠 폭으로 열 수를 정한다. */
export function tabletLayout(isPad: boolean, width: number, fontScale: number) {
  const readable = width / Math.max(1, fontScale);
  const wide = isPad && width >= 740 && readable >= 676;
  const expanded = wide && readable >= 1180;
  return {
    wide,
    expanded,
    catalogColumns: expanded ? 3 : wide ? 2 : 1,
  };
}

/** 짧은 창에서도 스캐너가 안내선과 함께 보이도록 높이를 제한한다. */
export function scannerLayout(width: number, height: number, wide: boolean) {
  const previewHeight = wide
    ? Math.min(width - 100, Math.round(height * 0.675))
    : Math.min(500, Math.round(height * 0.54));
  return {
    previewHeight,
    maxWidth: wide ? Math.min(width - 64, Math.round(previewHeight * 1.06)) : 680,
    guideSize: Math.max(0, Math.min(wide ? Math.round(previewHeight * 0.53) : 300, previewHeight - 48)),
  };
}

export function photoPage(offset: number, pageWidth: number, count: number) {
  if (pageWidth <= 0 || count <= 1) return 0;
  return Math.min(count - 1, Math.max(0, Math.round(offset / pageWidth)));
}
