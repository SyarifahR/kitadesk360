import { Image } from 'react-native';

const lockup = require('../../../assets/brand/kitadesk-lockup.png');

const ASPECT_RATIO = 1200 / 293;

type Props = {
  size?: 'medium' | 'large';
};

export function BrandLockup({ size = 'medium' }: Props) {
  const height = size === 'large' ? 56 : 40;
  return (
    <Image
      source={lockup}
      style={{ height, width: height * ASPECT_RATIO, maxWidth: '100%' }}
      resizeMode="contain"
      accessible
      accessibilityRole="image"
      accessibilityLabel="KitaDesk360"
    />
  );
}
