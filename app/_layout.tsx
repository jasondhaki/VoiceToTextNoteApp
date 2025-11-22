import { Stack, useRouter, useSegments } from 'expo-router';
import { onAuthStateChanged } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
// 👇 Go up one level to find firebaseConfig
import { auth } from '../firebaseConfig';

export default function RootLayout() {
  const [initializing, setInitializing] = useState(true);
  const [user, setUser] = useState<any>(null);
  const router = useRouter();
  const segments = useSegments();

  // 1. Listen for Login/Logout state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (initializing) setInitializing(false);
    });
    return unsubscribe;
  }, []);

  // 2. Redirect the user based on status
  useEffect(() => {
    if (initializing) return;

    const inAuthGroup = segments[0] === 'auth'; // Check if user is on Login screen

    if (!user && !inAuthGroup) {
      // If NOT logged in, kick them to Login Screen
      router.replace('/auth');
    } else if (user && inAuthGroup) {
      // If logged in, kick them to Home Screen
      router.replace('/');
    }
  }, [user, initializing]);

  // Show spinner while checking connection
  if (initializing) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#0000ff" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="auth" />
    </Stack>
  );
}