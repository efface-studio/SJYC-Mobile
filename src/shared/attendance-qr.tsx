import { Image } from 'expo-image';
import QRCode from 'qrcode-generator';
import { useMemo } from 'react';

export function AttendanceQR({ payload, member = false }: { payload: string; member?: boolean }) {
  const uri = useMemo(() => {
    const qr = QRCode(0, 'M');
    qr.addData(payload, member ? 'Byte' : 'Alphanumeric');
    qr.make();
    return qr.createDataURL(6, 24);
  }, [payload, member]);
  return (
    <Image
      accessible
      accessibilityLabel={member ? '키오스크 회원 확인용 QR 코드' : '회원 출석용 QR 코드'}
      cachePolicy="none"
      source={{ uri }}
      contentFit="contain"
      style={{ alignSelf: 'center', width: 180, height: 180 }}
    />
  );
}
