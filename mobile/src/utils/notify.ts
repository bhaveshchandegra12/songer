import { Alert, Platform } from 'react-native';

export function showNotice(title: string, message: string) {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && typeof window.alert === 'function') {
      window.alert(`${title}: ${message}`);
    }
  } else {
    Alert.alert(title, message);
  }
}
