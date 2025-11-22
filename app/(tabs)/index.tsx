import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Audio } from 'expo-av';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Share // <--- NEW IMPORT
  ,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';

// 👇👇👇 PASTE YOUR GROQ API KEY HERE 👇👇👇
const GROQ_API_KEY = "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"; 
// 👆👆👆 KEEP THE QUOTES! 👆👆👆

export default function App() {
  const [notes, setNotes] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    loadNotes();
  }, []);

  useEffect(() => {
    saveNotesToStorage(notes);
  }, [notes]);

  const loadNotes = async () => {
    try {
      const storedNotes = await AsyncStorage.getItem('notes');
      if (storedNotes) setNotes(JSON.parse(storedNotes));
    } catch (error) {
      console.log('Error loading notes', error);
    }
  };

  const saveNotesToStorage = async (updatedNotes: any[]) => {
    try {
      await AsyncStorage.setItem('notes', JSON.stringify(updatedNotes));
    } catch (error) {
      console.log('Error saving notes', error);
    }
  };

  // --- 📤 NEW SHARE FUNCTION ---
  const handleShare = async (text: string) => {
    try {
      await Share.share({
        message: text,
      });
    } catch (error: any) {
      Alert.alert(error.message);
    }
  };

  // --- 🎙️ VOICE RECORDING LOGIC ---
  async function startRecording() {
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert("Permission denied", "Enable microphone access in settings to record.");
        return;
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(recording);
    } catch (err) {
      console.error('Failed to start recording', err);
      Alert.alert("Error", "Could not start microphone.");
    }
  }

  async function stopRecording() {
    if (!recording) return;
    setIsProcessing(true);
    setRecording(null);

    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI(); 
      if (!uri) return;

      const formData = new FormData();
      formData.append('file', {
        uri: uri,
        type: 'audio/m4a', 
        name: 'audio.m4a',
      } as any);
      formData.append('model', 'whisper-large-v3');

      const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${GROQ_API_KEY}`,
          'Content-Type': 'multipart/form-data',
        },
        body: formData,
      });

      const data = await response.json();
      if (data.text) {
        setText(prev => (prev ? prev + " " + data.text : data.text));
      } else {
        Alert.alert("Transcription Failed", "Check your API Key.");
      }
    } catch (error) {
      Alert.alert("Error", "Could not connect to the server.");
    } finally {
      setIsProcessing(false);
    }
  }

  const handleSaveNote = () => {
    if (text.trim().length === 0) return;
    const newNote = {
      id: Date.now().toString(),
      content: text,
      date: new Date().toLocaleDateString(),
    };
    setNotes([newNote, ...notes]);
    setText('');
  };

  const handleDelete = (id: string) => {
    Alert.alert("Delete Note", "Are you sure?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => setNotes(notes.filter(n => n.id !== id)) }
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Voice Notes</Text>
        <Text style={styles.headerCount}>{notes.length} saved</Text>
      </View>

      <ScrollView style={styles.notesList}>
        {notes.map((note) => (
          <View key={note.id} style={styles.card}>
            <Text style={styles.noteText}>{note.content}</Text>
            <View style={styles.cardFooter}>
              <Text style={styles.dateText}>{note.date}</Text>
              
              {/* 👇 NEW BUTTONS SECTION 👇 */}
              <View style={styles.actionButtons}>
                <TouchableOpacity onPress={() => handleShare(note.content)} style={styles.iconBtn}>
                  <Ionicons name="share-social-outline" size={20} color="#4a90e2" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleDelete(note.id)} style={styles.iconBtn}>
                  <Ionicons name="trash-outline" size={20} color="#ff4444" />
                </TouchableOpacity>
              </View>
              
            </View>
          </View>
        ))}
        <View style={{ height: 100 }} /> 
      </ScrollView>

      <KeyboardAvoidingView 
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.inputWrapper}
      >
        <View style={styles.inputContainer}>
          <TouchableOpacity 
            onPress={recording ? stopRecording : startRecording} 
            style={[styles.micButton, recording && styles.micButtonActive]}
            disabled={isProcessing}
          >
             {isProcessing ? (
               <ActivityIndicator color="white" />
             ) : (
               <Ionicons name={recording ? "stop" : "mic"} size={24} color="white" />
             )}
          </TouchableOpacity>
          
          <TextInput 
            style={styles.input}
            placeholder={recording ? "Listening..." : "Type or speak..."}
            value={text}
            onChangeText={setText}
            multiline
            editable={!isProcessing}
          />
          
          <TouchableOpacity onPress={handleSaveNote} style={styles.sendButton}>
            <Ionicons name="arrow-up" size={24} color="white" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5', paddingTop: 60 },
  header: { paddingHorizontal: 20, marginBottom: 20 },
  headerTitle: { fontSize: 32, fontWeight: 'bold', color: '#333' },
  headerCount: { color: '#888', fontSize: 14 },
  notesList: { flex: 1, paddingHorizontal: 20 },
  card: { backgroundColor: 'white', padding: 20, borderRadius: 15, marginBottom: 15, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 3 },
  noteText: { fontSize: 16, color: '#333', lineHeight: 24 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 15, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#f0f0f0' },
  dateText: { color: '#aaa', fontSize: 12 },
  actionButtons: { flexDirection: 'row', gap: 15 }, // Group buttons together
  iconBtn: { padding: 5 }, // Bigger touch target
  inputWrapper: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'transparent' },
  inputContainer: { flexDirection: 'row', alignItems: 'center', padding: 15, paddingBottom: 40, backgroundColor: 'white', borderTopWidth: 1, borderTopColor: '#eee' },
  input: { flex: 1, backgroundColor: '#f0f0f0', borderRadius: 25, paddingHorizontal: 20, paddingVertical: 10, marginHorizontal: 10, fontSize: 16, maxHeight: 100 },
  micButton: { width: 45, height: 45, borderRadius: 25, backgroundColor: '#ff4757', justifyContent: 'center', alignItems: 'center' },
  micButtonActive: { backgroundColor: '#ff0000', borderWidth: 3, borderColor: '#ffcccc' },
  sendButton: { width: 45, height: 45, borderRadius: 25, backgroundColor: '#2ed573', justifyContent: 'center', alignItems: 'center' },
});