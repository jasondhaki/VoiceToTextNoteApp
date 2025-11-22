import { useRouter } from 'expo-router';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { auth } from '../firebaseConfig';

export default function AuthScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [isLogin, setIsLogin] = useState(true);

  // 🛡️ Validation State
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const validate = () => {
    let isValid = true;
    setEmailError('');
    setPasswordError('');

    // 1. Strict Email Check
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
      setEmailError('Please enter a valid email address.');
      isValid = false;
    }

    // 2. Strict Password Check (Only for Sign Up)
    if (!isLogin) {
      const hasUpperCase = /[A-Z]/.test(password);
      const hasLowerCase = /[a-z]/.test(password);
      const hasNumber = /[0-9]/.test(password);
      const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);
      const isLongEnough = password.length >= 10;

      if (!isLongEnough) {
        setPasswordError('Password must be at least 10 characters long.');
        isValid = false;
      } else if (!hasUpperCase) {
        setPasswordError('Password must contain at least one uppercase letter.');
        isValid = false;
      } else if (!hasLowerCase) {
        setPasswordError('Password must contain at least one lowercase letter.');
        isValid = false;
      } else if (!hasNumber) {
        setPasswordError('Password must contain at least one number.');
        isValid = false;
      } else if (!hasSpecialChar) {
        setPasswordError('Password must contain at least one special symbol.');
        isValid = false;
      }
    } else {
      // For Login, just check if it's empty
      if (!password) {
        setPasswordError('Please enter your password.');
        isValid = false;
      }
    }

    return isValid;
  };

  const handleAuth = async () => {
    if (!validate()) return;

    setLoading(true);
    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
      }
      router.replace('/'); 
    } catch (error: any) {
      console.log("Auth Error:", error.code); 

      if (error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password' || error.code === 'auth/user-not-found') {
        setPasswordError('Incorrect email or password');
      } else if (error.code === 'auth/invalid-email') {
        setEmailError('Invalid email format');
      } else if (error.code === 'auth/email-already-in-use') {
        setEmailError('This email is already registered');
      } else if (error.code === 'auth/weak-password') {
        setPasswordError('Password is too weak (Firebase requires 6 chars)');
      } else {
        Alert.alert("Error", error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.container}
    >
      <View style={styles.card}>
        <Text style={styles.title}>{isLogin ? "Welcome Back" : "Create Account"}</Text>
        <Text style={styles.subtitle}>Sign in to sync your Voice Notes</Text>

        {/* EMAIL INPUT */}
        <TextInput
          style={[styles.input, emailError ? styles.inputError : null]}
          placeholder="Email"
          value={email}
          onChangeText={(text) => {
            setEmail(text);
            if (emailError) setEmailError('');
          }}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        {emailError ? <Text style={styles.errorText}>{emailError}</Text> : null}
        
        {/* PASSWORD INPUT */}
        <TextInput
          style={[styles.input, passwordError ? styles.inputError : null]}
          placeholder="Password"
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            if (passwordError) setPasswordError('');
          }}
          secureTextEntry
        />
        {passwordError ? <Text style={styles.errorText}>{passwordError}</Text> : null}

        <TouchableOpacity 
          style={styles.button} 
          onPress={handleAuth}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.buttonText}>{isLogin ? "Sign In" : "Sign Up"}</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity 
          onPress={() => {
            setIsLogin(!isLogin);
            setEmailError('');
            setPasswordError('');
          }} 
          style={styles.switchButton}
        >
          <Text style={styles.switchText}>
            {isLogin ? "New here? Create an account" : "Already have an account? Sign In"}
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F9FC', justifyContent: 'center', padding: 20 },
  card: { backgroundColor: 'white', padding: 30, borderRadius: 20, shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 10, elevation: 5 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#333', marginBottom: 5, textAlign: 'center' },
  subtitle: { fontSize: 14, color: '#888', marginBottom: 20, textAlign: 'center' },
  
  input: { 
    backgroundColor: '#F0F0F0', 
    padding: 15, 
    borderRadius: 10, 
    marginBottom: 10, 
    fontSize: 16,
    borderWidth: 1,
    borderColor: 'transparent' 
  },
  inputError: {
    borderColor: '#FF5252',
    backgroundColor: '#FFF0F0'
  },
  errorText: {
    color: '#FF5252',
    fontSize: 12,
    marginBottom: 10,
    marginLeft: 5,
    marginTop: -5
  },

  button: { backgroundColor: '#0A84FF', padding: 15, borderRadius: 10, alignItems: 'center', marginTop: 10 },
  buttonText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  switchButton: { marginTop: 20, alignItems: 'center' },
  switchText: { color: '#0A84FF' },
});