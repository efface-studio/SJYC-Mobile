import { createContext, useCallback, useContext, useEffect, useRef, type RefObject } from 'react';
import { Keyboard, ScrollView, TextInput, type ScrollViewProps } from 'react-native';
import { fieldScrollDelta } from './field-visibility';

const FieldFocus = createContext<() => void>(() => {});
export const useFieldFocus = () => useContext(FieldFocus);

type Props = ScrollViewProps & {
  scrollRef?: RefObject<ScrollView | null>;
  headerHeight?: number;
  footerHeight?: number;
};

export function FieldScrollView({ scrollRef, headerHeight = 0, footerHeight = 0, children, ...props }: Props) {
  const scroll = useRef<ScrollView>(null);
  const attachScroll = useCallback((view: ScrollView | null) => {
    scroll.current = view;
    if (scrollRef) scrollRef.current = view;
  }, [scrollRef]);
  const offset = useRef(0);
  const active = useRef<ReturnType<typeof TextInput.State.currentlyFocusedInput> | null>(null);
  const revision = useRef(0);
  const frame = useRef(0);

  const reveal = useCallback(() => {
    const field = active.current;
    const view = scroll.current;
    const viewport = view?.getNativeScrollRef();
    if (!field || !view || !viewport || field !== TextInput.State.currentlyFocusedInput()) return;
    const current = ++revision.current;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      viewport.measureInWindow((_left, viewportY, _width, viewportHeight) => {
        field.measureInWindow((_x, fieldY, _w, fieldHeight) => {
          if (current !== revision.current || field !== TextInput.State.currentlyFocusedInput() || view !== scroll.current) return;
          const keyboardTop = Keyboard.metrics()?.screenY ?? Infinity;
          const top = Math.max(viewportY, headerHeight) + 8;
          const bottom = Math.min(viewportY + viewportHeight, keyboardTop) - footerHeight - 8;
          const delta = fieldScrollDelta(fieldY, fieldHeight, top, bottom);
          if (Math.abs(delta) >= 1) view.scrollTo({ y: offset.current + delta, animated: false });
        });
      });
    });
  }, [headerHeight, footerHeight]);

  const onFieldFocus = useCallback(() => {
    active.current = TextInput.State.currentlyFocusedInput();
    reveal();
  }, [reveal]);

  useEffect(() => {
    reveal();
    const show = Keyboard.addListener('keyboardDidShow', reveal);
    const resize = Keyboard.addListener('keyboardDidChangeFrame', reveal);
    return () => {
      show.remove();
      resize.remove();
      revision.current++;
      cancelAnimationFrame(frame.current);
    };
  }, [reveal]);

  return (
    <FieldFocus.Provider value={onFieldFocus}>
      <ScrollView
        {...props}
        ref={attachScroll}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        onScroll={event => {
          offset.current = event.nativeEvent.contentOffset.y;
          props.onScroll?.(event);
        }}
        onLayout={event => {
          props.onLayout?.(event);
          reveal();
        }}
      >{children}</ScrollView>
    </FieldFocus.Provider>
  );
}
