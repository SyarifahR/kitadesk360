import { Image } from 'react-native';

const mark = require('../../../assets/brand/kitadesk-mark.png');

type Props = {
  size?: number;
  accessibilityLabel?: string;
};

export function LogoMark({ size = 48, accessibilityLabel }: Props) {
  const decorative = !accessibilityLabel;
  return (
    <Image
      source={mark}
      style={{ width: size, height: size }}
      resizeMode="contain"
      aria-hidden={decorative}
      accessible={!decorative}
      accessibilityRole={decorative ? undefined : 'image'}
      accessibilityLabel={accessibilityLabel}
    />
  );
}
