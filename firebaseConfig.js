// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyCl2q-aebxxsz8NAkmyxCUAejGdd38H1oc",
  authDomain: "voicenotes-cloud.firebaseapp.com",
  projectId: "voicenotes-cloud",
  storageBucket: "voicenotes-cloud.firebasestorage.app",
  messagingSenderId: "1015965990376",
  appId: "1:1015965990376:web:62e623207da8e2a1c7b85d"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Auth and Firestore and export them
export const auth = getAuth(app);
export const db = getFirestore(app);