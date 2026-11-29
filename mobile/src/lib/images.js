import * as Picker from 'expo-image-picker';
import * as Manipulator from 'expo-image-manipulator';
export async function pickPhoto(camera = false) {
  if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) throw Error('Camera permission is needed to take a photo. You can choose one from your gallery instead.');
  const result = await (camera ? Picker.launchCameraAsync : Picker.launchImageLibraryAsync)({ mediaTypes: ['images'], quality: 1, allowsEditing: true });
  if (result.canceled) return null;
  const photo = result.assets[0];
  let width = Math.min(720, photo.width), quality = 0.75;
  for (let attempt = 0; attempt < 10; attempt++) {
    const compressed = await Manipulator.manipulateAsync(photo.uri, [{ resize: { width: Math.round(width) } }], { compress: quality, format: Manipulator.SaveFormat.JPEG, base64: true });
    const data = `data:image/jpeg;base64,${compressed.base64}`;
    // The backend caps the entire encoded data URL at 120,000 characters.
    if (data.length < 120000) return data;
    width *= 0.8; quality = Math.max(0.35, quality - 0.08);
  }
  throw Error('This image could not be compressed below the upload limit. Choose a smaller photo.');
}
