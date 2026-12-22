import { Redirect } from 'expo-router';

/** 기존 갤러리 링크를 새 홈으로 연결한다. */
export default function Gallery() {
  return <Redirect href="/home" />;
}
