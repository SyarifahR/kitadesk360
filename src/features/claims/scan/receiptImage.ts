import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync, type ImagePickerResult } from 'expo-image-picker';

const LONGEST_SIDE = 2000;

export type PhotoResult = { status: 'ok'; base64: string } | { status: 'cancelled' } | { status: 'denied' };

export async function prepare(result: ImagePickerResult): Promise<PhotoResult> {
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return { status: 'cancelled' };
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > LONGEST_SIDE) {
    context.resize(asset.width >= asset.height ? { width: LONGEST_SIDE } : { height: LONGEST_SIDE });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
  if (!saved.base64) throw new Error('Could not open that photo.');
  return { status: 'ok', base64: saved.base64.replace(/^data:[^,]*,/, '') };
}

export async function chooseReceiptPhoto(): Promise<PhotoResult> {
  return prepare(await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 }));
}
