import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';

import { PHOTO_SIZE, PhotoTooLargeError, isValidPhoto, squareCrop, toPhotoDataUrl } from './logic';

export async function pickProfilePhoto(): Promise<string | null> {
  const result = await launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;

  const context = ImageManipulator.manipulate(asset.uri);
  const crop = squareCrop(asset.width, asset.height);
  if (crop) context.crop(crop);
  context.resize({ width: PHOTO_SIZE, height: PHOTO_SIZE });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  if (!saved.base64) throw new Error('Could not read that photo. Try a different one.');

  const photo = toPhotoDataUrl(saved.base64);
  if (!isValidPhoto(photo)) throw new PhotoTooLargeError();
  return photo;
}
