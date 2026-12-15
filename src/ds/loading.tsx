import { useEffect } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  View,
  useAnimatedValue,
  type DimensionValue,
  type ViewStyle,
} from 'react-native';
import { GUTTER, radius, space, useTheme } from './tokens';
import { useTabletLayout } from './tablet';
import { useReducedMotion } from './use-reduced-motion';

export type LoadingLayout =
  | 'list'
  | 'program'
  | 'club'
  | 'banner'
  | 'gallery'
  | 'detail'
  | 'form'
  | 'account'
  | 'catalog'
  | 'handover'
  | 'scanner'
  | 'review'
  | 'slots'
  | 'attendance'
  | 'home'
  | 'dashboard'
  | 'workflow'
  | 'settings';

function Block({ width, height, style }: { width?: DimensionValue; height?: number; style?: ViewStyle }) {
  const theme = useTheme();
  return <View style={[{ width, height, borderRadius: 4, backgroundColor: theme.line }, style]} />;
}

function Lines({ wide = false }: { wide?: boolean }) {
  return (
    <View style={styles.lines}>
      <Block width={wide ? '88%' : '66%'} height={15} />
      <Block width="44%" height={10} />
    </View>
  );
}

function Rows({ layout }: { layout: LoadingLayout }) {
  const theme = useTheme();
  return (
    <>
      {[0, 1, 2].map((i) => (
        <View key={i} style={[styles.row, { borderColor: theme.line }]}>
          {layout === 'program' && <Block width={76} height={64} style={styles.thumb} />}
          <Lines wide={i === 1} />
          {layout === 'club' && <Block width={80} height={80} style={styles.thumb} />}
          {layout === 'workflow' && <Block width={36} height={14} />}
          {layout === 'settings' && <Block width={48} height={29} style={{ borderRadius: 16 }} />}
        </View>
      ))}
    </>
  );
}

function Body({ layout }: { layout: LoadingLayout }) {
  const { wide, expanded, catalogColumns } = useTabletLayout();
  if (layout === 'home')
    return (
      <>
        <Body layout="banner" />
        <View style={styles.columns}>
          <Block width="48%" height={wide ? 64 : 52} style={styles.thumb} />
          <Block width="48%" height={wide ? 64 : 52} style={styles.thumb} />
        </View>
        <View style={wide ? styles.split : styles.body}>
          <View style={wide && styles.flex}>
            <Rows layout="program" />
          </View>
          <View style={wide && styles.flex}>
            <Rows layout="list" />
          </View>
        </View>
      </>
    );
  if (layout === 'handover')
    return (
      <>
        <View style={styles.field}>
          <Block width={72} height={14} />
          <Block width="100%" height={52} style={styles.thumb} />
        </View>
        <Block width={132} height={20} />
        {[0, 1].map((row) => (
          <View style={styles.split} key={row}>
            {Array.from({ length: wide ? 2 : 1 }, (_, i) => (
              <View key={i} style={styles.flex}>
                <View style={styles.receipt}>
                  <Block width="35%" height={14} />
                  <Block width={60} height={14} />
                </View>
                <Block width="48%" height={20} />
                <Block width="72%" height={14} />
                <Block width="58%" height={14} />
                <Block width="100%" height={52} style={styles.thumb} />
              </View>
            ))}
          </View>
        ))}
      </>
    );
  if (layout === 'catalog')
    return (
      <>
        <Block width="58%" height={24} />
        <Block width="100%" height={44} style={styles.thumb} />
        {[0, 1, 2].map((row) => (
          <View style={styles.columns} key={row}>
            {Array.from({ length: catalogColumns }, (_, i) => (
              <View key={i} style={styles.catalog}>
                {wide && <Block width={52} height={52} style={{ borderRadius: 16 }} />}
                <Lines />
              </View>
            ))}
          </View>
        ))}
      </>
    );
  if (layout === 'slots')
    return (
      <>
        {[0, 1, 2].map((row) => (
          <View style={styles.columns} key={row}>
            {[0, 1, 2, 3].map((i) => (
              <Block key={i} height={48} style={styles.flex} />
            ))}
          </View>
        ))}
      </>
    );
  if (layout === 'scanner')
    return (
      <>
        <Block width="44%" height={24} />
        <Block width="100%" style={{ height: wide ? 460 : 296, borderRadius: 16 }} />
        <Block width="100%" height={48} style={styles.thumb} />
      </>
    );
  if (layout === 'review' || layout === 'attendance') {
    const attendance = layout === 'attendance';
    if (!wide) return <Body layout={attendance ? 'workflow' : 'detail'} />;
    return (
      <View style={styles.split}>
        <View style={styles.flex}>
          <Block width="60%" height={22} />
          {attendance ? <Body layout="detail" /> : <Rows layout="workflow" />}
        </View>
        <View style={{ flex: attendance ? 1.3 : 1.6 }}>
          {attendance ? <Rows layout="workflow" /> : <Body layout="detail" />}
        </View>
      </View>
    );
  }
  if (layout === 'banner')
    return (
      <Block
        width="100%"
        style={{
          aspectRatio: wide ? (expanded ? 3 : 2.15) : 354 / 202,
          minHeight: 190,
          borderRadius: wide ? 18 : 12,
          marginBottom: wide ? 12 : 8,
        }}
      />
    );
  if (layout === 'gallery')
    return (
      <View style={styles.columns}>
        {[0, 1].map((i) => (
          <View key={i} style={styles.lines}>
            <Block width="100%" style={{ aspectRatio: 1, borderRadius: radius.md }} />
            <Block width="72%" height={14} />
          </View>
        ))}
      </View>
    );
  if (layout === 'dashboard' && wide)
    return (
      <>
        <Block width="24%" height={22} />
        <View style={styles.split}>
          <View style={styles.flex}>
            <Rows layout="workflow" />
          </View>
          <View style={styles.flex}>
            <Block width="62%" height={32} />
            <View style={styles.columns}>
              {[0, 1, 2].map((i) => (
                <Lines key={i} />
              ))}
            </View>
          </View>
        </View>
        <View style={styles.split}>
          <View style={styles.flex}>
            <Rows layout="program" />
          </View>
          <View style={styles.flex}>
            <Rows layout="list" />
          </View>
        </View>
      </>
    );
  if (layout === 'dashboard')
    return (
      <>
        <Block width="32%" height={20} />
        <Rows layout="workflow" />
        <View style={styles.columns}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={styles.lines}>
              <Block width="70%" height={12} />
              <Block width="42%" height={28} />
            </View>
          ))}
        </View>
        <Rows layout="workflow" />
      </>
    );
  if (layout === 'detail')
    return (
      <>
        <Block width="32%" height={12} />
        <Block width="74%" height={28} />
        <Block width="50%" height={14} />
        <View style={styles.article}>
          <Block width="95%" height={14} />
          <Block width="90%" height={14} />
          <Block width="67%" height={14} />
        </View>
      </>
    );
  if (layout === 'form')
    return (
      <>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.field}>
            <Block width="25%" height={12} />
            <Block height={52} width="100%" style={styles.thumb} />
          </View>
        ))}
      </>
    );
  if (layout === 'account')
    return (
      <>
        <View style={styles.columns}>
          <Block height={60} width={60} style={{ borderRadius: 30 }} />
          <Lines />
        </View>
        <Rows layout="list" />
      </>
    );
  return <Rows layout={layout} />;
}

/** 장식 도형을 노출하지 않고 읽기 도구에는 로딩 상태 한 번만 전달한다. */
export function LoadingState({ layout = 'list' }: { layout?: LoadingLayout }) {
  const reduce = useReducedMotion();
  const opacity = useAnimatedValue(1);
  useEffect(() => {
    if (reduce) {
      opacity.setValue(1);
      return;
    }
    // 네이티브에서 전체 그룹을 한 번에 움직인다. 각 블록에 타이머를 두지 않는다.
    const fade = (toValue: number) =>
      Animated.timing(opacity, {
        toValue,
        duration: 800,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
        isInteraction: false,
      });
    const pulse = Animated.loop(Animated.sequence([fade(0.56), fade(1)]));
    pulse.start();
    return () => pulse.stop();
  }, [opacity, reduce]);
  return (
    <View
      accessible
      accessibilityLabel="불러오는 중"
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      pointerEvents="none"
      style={layout === 'banner' ? undefined : styles.section}
    >
      <Animated.View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.body, { opacity }]}
      >
        <Body layout={layout} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: space.md },
  split: { flexDirection: 'row', gap: space.xxxl, marginVertical: space.lg },
  receipt: { flexDirection: 'row', justifyContent: 'space-between' },
  catalog: { flex: 1, minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: space.md },
  section: { paddingHorizontal: GUTTER, paddingVertical: space.sm },
  body: { gap: space.md },
  row: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  lines: { flex: 1, gap: space.sm, justifyContent: 'center' },
  columns: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginVertical: space.sm },
  field: { gap: space.sm, marginVertical: space.sm },
  article: { gap: space.md, marginTop: space.xl },
  thumb: { borderRadius: radius.sm },
});
