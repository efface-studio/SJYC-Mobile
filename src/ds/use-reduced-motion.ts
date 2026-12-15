import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** 접근성 설정이 확인되기 전에는 움직임을 시작하지 않는다. */
export function useReducedMotion() {
  const [reduce, setReduce] = useState(true);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduce(enabled);
      })
      .catch(() => {});
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      active = false;
      listener.remove();
    };
  }, []);
  return reduce;
}
