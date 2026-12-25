jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

jest.mock('react-native-keyboard-controller', () => require('react-native-keyboard-controller/jest'));

jest.mock('expo-font', () => ({
  isLoaded: jest.fn(() => true),
  isLoading: jest.fn(() => false),
  loadAsync: jest.fn(() => Promise.resolve()),
  useFonts: jest.fn(() => [true, null]),
  renderToImageAsync: jest.fn(() => Promise.resolve({ uri: '', width: 0, height: 0, scale: 1 })),
}));

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
  hideAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  return { LinearGradient: View };
});

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn(() => Promise.resolve(true)),
}));

jest.mock('expo-crypto', () => ({
  getRandomBytes: jest.fn((count) => Uint8Array.from({ length: count }, (_, i) => i)),
}));

jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 6 },
  IosAuthorizationStatus: { PROVISIONAL: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'timeInterval' },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve(null)),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, canAskAgain: true })),
  getAllScheduledNotificationsAsync: jest.fn(() => Promise.resolve([])),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('id')),
  cancelScheduledNotificationAsync: jest.fn(() => Promise.resolve()),
  dismissAllNotificationsAsync: jest.fn(() => Promise.resolve()),
  getExactAlarmPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
  requestExactAlarmPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
  getLastNotificationResponseAsync: jest.fn(() => Promise.resolve(null)),
  clearLastNotificationResponseAsync: jest.fn(() => Promise.resolve()),
  getExpoPushTokenAsync: jest.fn(() => Promise.resolve({ type: 'expo', data: 'ExponentPushToken[test]' })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
}));

jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(() => Promise.resolve({ canceled: true, assets: null })),
  launchCameraAsync: jest.fn(() => Promise.resolve({ canceled: true, assets: null })),
  requestCameraPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, canAskAgain: true })),
}));

jest.mock('react-native-webview', () => ({ WebView: () => null }));

jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: { manipulate: jest.fn() },
}));

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('react-native-gesture-handler', () => {
  const { ScrollView, View } = require('react-native');
  return {
    GestureHandlerRootView: View,
    ScrollView,
    GestureDetector: ({ children }) => children,
    usePanGesture: () => ({}),
  };
});

jest.mock('react-native-worklets', () => require('react-native-worklets/lib/module/mock'));

jest.mock('react-native-reanimated', () => {
  const { ScrollView, View } = require('react-native');
  const { useRef } = require('react');
  const useSharedValue = (initial) => {
    const ref = useRef(null);
    if (!ref.current) {
      const box = { value: initial };
      box.get = () => box.value;
      box.set = (next) => {
        box.value = next;
      };
      ref.current = box;
    }
    return ref.current;
  };
  return {
    __esModule: true,
    default: { View, ScrollView, createAnimatedComponent: (component) => component },
    createAnimatedComponent: (component) => component,
    useSharedValue,
    useAnimatedReaction: () => undefined,
    useAnimatedStyle: () => ({}),
    useAnimatedScrollHandler: (handler) => (event) => handler.onScroll?.(event.nativeEvent),
    useAnimatedRef: () => useRef(null),
    useFrameCallback: () => ({ setActive: () => undefined, isActive: false }),
    measure: () => null,
    scrollTo: () => undefined,
    interpolate: (value) => value,
    Extrapolation: { CLAMP: 'clamp' },
    withTiming: (value) => value,
  };
});
