import { launchCameraAsync, requestCameraPermissionsAsync } from 'expo-image-picker';

import { chooseReceiptPhoto, prepare, type PhotoResult } from './receiptImage';

export { chooseReceiptPhoto };

export const hasCamera = true;

export async function takeReceiptPhoto(): Promise<PhotoResult> {
  const permission = await requestCameraPermissionsAsync();
  if (!permission.granted) return { status: 'denied' };
  return prepare(await launchCameraAsync({ mediaTypes: ['images'], quality: 1 }));
}
