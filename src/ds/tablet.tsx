import type { ReactNode } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tabletLayout } from './tablet-layout';
import { space, useTheme } from './tokens';

export function useTabletLayout() {
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const available = width - insets.left - insets.right;
  const isPad = Platform.OS === 'ios' && Platform.isPad;
  return { ...tabletLayout(isPad, available, fontScale), width: available, height };
}

type ColumnProps = {
  children: [ReactNode, ReactNode];
  first?: number;
  second?: number;
  top?: number;
  enabled?: boolean;
};

/** 열의 너비만 바꿔 회전이나 창 크기 변경 중 입력 상태와 포커스를 보존한다. */
export function TabletColumns({ children, first = 1, second = 1, top = 0, enabled = true }: ColumnProps) {
  const wide = useTabletLayout().wide && enabled;
  const t = useTheme();
  return (
    <View style={wide && { flexDirection: 'row', paddingHorizontal: space.md, marginTop: top }}>
      <View style={wide && { flex: first }}>{children[0]}</View>
      <View
        style={
          wide && {
            flex: second,
            borderLeftWidth: StyleSheet.hairlineWidth,
            borderColor: t.line,
            marginLeft: space.sm,
            paddingLeft: space.sm,
          }
        }
      >
        {children[1]}
      </View>
    </View>
  );
}
