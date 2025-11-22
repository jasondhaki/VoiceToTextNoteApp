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
  Share,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';

// 🔐 SECURE KEY FROM VAULT
const GROQ_API_KEY = process.env.EXPO_PUBLIC_GROQ_API_KEY;

export default function App() {
  const [notes, setNotes] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  
  // 🔄 Loading states
  const [isProcessing, setIsProcessing] = useState(false);
  const [isMagicLoading, setIsMagicLoading] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const storedNotes = await AsyncStorage.getItem('notes');
        if (storedNotes) setNotes(JSON.parse(storedNotes));
      } catch (error) {
        console.log('Error loading notes', error);
      } finally {
        setIsLoaded(true);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (isLoaded) saveNotesToStorage(notes);
  }, [notes, isLoaded]);

  const saveNotesToStorage = async (updatedNotes: any[]) => {
    try {
      await AsyncStorage.setItem('notes', JSON.stringify(updatedNotes));
    } catch (error) {
      console.log('Error saving notes', error);
    }
  };

  const filteredNotes = notes.filter(note => 
    note.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (note.title && note.title.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  // --- 🪄 MAGIC 1: TITLE + TASKS ---
  const generateMagic = async (noteId: string, content: string) => {
    if (!GROQ_API_KEY) return;
    setIsMagicLoading(noteId);

    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${GROQ_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [
            { 
              role: "system", 
              content: "Analyze text. 1. Short title (3-5 words). 2. Extract tasks. Return JSON: { \"title\": \"string\", \"tasks\": [\"string\"] }. If no tasks, empty array." 
            },
            { role: "user", content: content }
          ],
          model: "llama-3.3-70b-versatile", 
          response_format: { type: "json_object" }
        })
      });

      if (!response.ok) throw new Error("API Error");

      const data = await response.json();
      const result = JSON.parse(data.choices[0]?.message?.content);

      if (result) {
        setNotes(prevNotes => prevNotes.map(n => 
          n.id === noteId ? { 
            ...n, 
            title: result.title, 
            tasks: result.tasks ? result.tasks.map((t: string) => ({ text: t, done: false })) : [] 
          } : n
        ));
      }
    } catch (error) {
      console.log("Magic failed");
    } finally {
      setIsMagicLoading(null);
    }
  };

  // --- 👔 MAGIC 2: PROFESSIONAL REWRITE ---
  const rewriteNote = async (noteId: string, content: string) => {
    if (!GROQ_API_KEY) return;
    setIsMagicLoading(noteId); // Reuse loading state

    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${GROQ_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [
            { 
              role: "system", 
              content: "Rewrite the user's text to be Professional, Clear, and Concise. Fix grammar. Do not add conversational filler like 'Here is the rewritten text'. Just output the new text." 
            },
            { role: "user", content: content }
          ],
          model: "llama-3.3-70b-versatile", 
        })
      });

      if (!response.ok) throw new Error("API Error");

      const data = await response.json();
      const newText = data.choices[0]?.message?.content?.trim();

      if (newText) {
        setNotes(prevNotes => prevNotes.map(n => 
          n.id === noteId ? { ...n, content: newText } : n
        ));
      }
    } catch (error) {
      Alert.alert("Rewrite Failed", "Could not polish text.");
    } finally {
      setIsMagicLoading(null);
    }
  };

  // --- TASK TOGGLE ---
  const toggleTask = (noteId: string, taskIndex: number) => {
    setNotes(prevNotes => prevNotes.map(note => {
      if (note.id !== noteId) return note;
      const newTasks = [...note.tasks];
      newTasks[taskIndex] = { ...newTasks[taskIndex], done: !newTasks[taskIndex].done };
      return { ...note, tasks: newTasks };
    }));
  };

  const startEditing = (id: string, currentContent: string) => {
    setEditingId(id);
    setEditText(currentContent);
  };

  const saveEdit = () => {
    if (editingId) {
      setNotes(prevNotes => prevNotes.map(note => 
        note.id === editingId ? { ...note, content: editText } : note
      ));
      setEditingId(null);
      setEditText('');
    }
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditText('');
  };

  const handleShare = async (text: string) => {
    try {
      await Share.share({ message: text });
    } catch (error: any) {
      Alert.alert(error.message);
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert("Delete", "Sure?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => setNotes(prev => prev.filter(n => n.id !== id)) }
    ]);
  };

  // --- RECORDING ---
  async function startRecording() {
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (permission.status !== 'granted') return Alert.alert("Permission denied");
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      setRecording(recording);
    } catch (err) { Alert.alert("Error starting mic"); }
  }

  async function stopRecording() {
    if (!recording) return;
    setIsProcessing(true);
    setRecording(null);
    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI(); 
      if (!uri || !GROQ_API_KEY) return;

      const formData = new FormData();
      formData.append('file', { uri, type: 'audio/m4a', name: 'audio.m4a' } as any);
      formData.append('model', 'whisper-large-v3');

      const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${GROQ_API_KEY}`, 'Content-Type': 'multipart/form-data' },
        body: formData,
      });

      if (!response.ok) throw new Error("Upload Failed");

      const data = await response.json();
      if (data.text) setText(prev => (prev ? prev + " " + data.text : data.text));
    } catch (error: any) {
      Alert.alert("Error", "Transcription failed");
    } finally {
      setIsProcessing(false);
    }
  }

  const handleSaveNote = () => {
    if (text.trim().length === 0) return;
    const newId = Date.now().toString();
    const newNote = {
      id: newId,
      content: text,
      date: new Date().toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
      title: '',
      tasks: []
    };
    setNotes(prev => [newNote, ...prev]);
    setText('');
    generateMagic(newId, text);
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Voice Notes</Text>
          <Text style={styles.headerSubtitle}>{notes.length} notes</Text>
        </View>
        <View style={styles.avatarPlaceholder}><Text style={styles.avatarText}>ME</Text></View>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#999" style={styles.searchIcon} />
        <TextInput style={styles.searchInput} placeholder="Search notes..." placeholderTextColor="#999" value={searchQuery} onChangeText={setSearchQuery} />
        {searchQuery.length > 0 && <TouchableOpacity onPress={() => setSearchQuery('')}><Ionicons name="close-circle" size={20} color="#ccc" /></TouchableOpacity>}
      </View>

      <ScrollView contentContainerStyle={styles.listContent}>
        {filteredNotes.map((note) => (
          <View key={note.id} style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={{ flex: 1 }}>
                {note.title ? <Text style={styles.noteTitle}>{note.title}</Text> : <Text style={styles.dateText}>{isMagicLoading === note.id ? "✨ AI Working..." : note.date}</Text>}
              </View>
              
              {/* 🎮 ACTION BUTTONS */}
              {editingId !== note.id && (
                <View style={styles.actions}>
                  {/* ✨ Sparkles: Title + Tasks */}
                  <TouchableOpacity onPress={() => generateMagic(note.id, note.content)} style={styles.iconBtn}>
                     <Ionicons name="sparkles" size={18} color="#6C63FF" />
                  </TouchableOpacity>
                  
                  {/* 💼 Briefcase: Professional Rewrite */}
                  <TouchableOpacity onPress={() => rewriteNote(note.id, note.content)} style={styles.iconBtn}>
                     <Ionicons name="briefcase-outline" size={18} color="#FFA500" />
                  </TouchableOpacity>

                  <TouchableOpacity onPress={() => startEditing(note.id, note.content)} style={styles.iconBtn}><Ionicons name="pencil-outline" size={18} color="#666" /></TouchableOpacity>
                  <TouchableOpacity onPress={() => handleShare(note.content)} style={styles.iconBtn}><Ionicons name="share-outline" size={18} color="#666" /></TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDelete(note.id)} style={styles.iconBtn}><Ionicons name="trash-outline" size={18} color="#FF5252" /></TouchableOpacity>
                </View>
              )}
            </View>

            {editingId === note.id ? (
              <View>
                <TextInput style={styles.editInput} value={editText} onChangeText={setEditText} multiline autoFocus />
                <View style={[styles.actions, { marginTop: 10, justifyContent: 'flex-end' }]}>
                  <TouchableOpacity onPress={cancelEdit} style={{ marginRight: 15 }}><Text style={{ color: '#666' }}>Cancel</Text></TouchableOpacity>
                  <TouchableOpacity onPress={saveEdit}><Text style={{ color: '#0A84FF', fontWeight: 'bold' }}>Save</Text></TouchableOpacity>
                </View>
              </View>
            ) : (
              <View>
                <Text style={styles.noteText}>{note.content}</Text>
                {note.tasks && note.tasks.length > 0 && (
                  <View style={styles.taskContainer}>
                    <Text style={styles.taskHeader}>ACTION ITEMS</Text>
                    {note.tasks.map((task: any, index: number) => (
                      <TouchableOpacity key={index} style={styles.taskRow} onPress={() => toggleTask(note.id, index)}>
                        <Ionicons name={task.done ? "checkbox" : "square-outline"} size={22} color={task.done ? "#4CAF50" : "#0A84FF"} />
                        <Text style={[styles.taskText, task.done && { textDecorationLine: 'line-through', color: '#999' }]}>{task.text || task}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            )}
            {note.title && <Text style={styles.bottomDate}>{note.date}</Text>}
          </View>
        ))}
        <View style={{ height: 120 }} /> 
      </ScrollView>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.inputWrapper}>
        {!editingId && ( 
          <View style={styles.floatingBar}>
            <TouchableOpacity onPress={recording ? stopRecording : startRecording} style={[styles.micButton, recording && styles.micButtonActive]} disabled={isProcessing}>
               {isProcessing ? <ActivityIndicator color="white" size="small" /> : <Ionicons name={recording ? "stop" : "mic"} size={24} color="white" />}
            </TouchableOpacity>
            <TextInput style={styles.input} placeholder={recording ? "Listening..." : "Type a note..."} value={text} onChangeText={setText} multiline editable={!isProcessing} placeholderTextColor="#999" />
            {text.length > 0 && <TouchableOpacity onPress={handleSaveNote} style={styles.sendButton}><Ionicons name="arrow-up" size={20} color="white" /></TouchableOpacity>}
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F9FC' },
  header: { paddingTop: 60, paddingBottom: 10, paddingHorizontal: 24, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff' },
  headerTitle: { fontSize: 28, fontWeight: '800', color: '#1A1A1A' },
  headerSubtitle: { color: '#8E8E93', fontSize: 13, marginTop: 4, fontWeight: '600' },
  avatarPlaceholder: { width: 40, height: 40, backgroundColor: '#E1E4E8', borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: '#666', fontWeight: 'bold', fontSize: 12 },
  searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#E8EAEF', marginHorizontal: 24, marginTop: 10, marginBottom: 10, paddingHorizontal: 15, paddingVertical: 10, borderRadius: 14 },
  searchIcon: { marginRight: 10 },
  searchInput: { flex: 1, fontSize: 16, color: '#333', height: '100%' },
  listContent: { padding: 20 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 20, marginBottom: 16, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2, borderWidth: 1, borderColor: '#F0F0F0' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8, alignItems: 'flex-start' },
  dateText: { color: '#A0A0A0', fontSize: 12, fontWeight: '600', textTransform: 'uppercase' },
  noteTitle: { fontSize: 18, fontWeight: '700', color: '#1A1A1A', marginBottom: 4 },
  bottomDate: { color: '#CCC', fontSize: 11, fontWeight: '600', marginTop: 15, textTransform: 'uppercase' },
  actions: { flexDirection: 'row', gap: 12 },
  iconBtn: { padding: 4 },
  noteText: { fontSize: 16, color: '#333', lineHeight: 24 },
  editInput: { fontSize: 16, color: '#333', lineHeight: 24, minHeight: 50, borderBottomWidth: 1, borderBottomColor: '#0A84FF', paddingBottom: 5 },
  taskContainer: { marginTop: 15, paddingTop: 15, borderTopWidth: 1, borderTopColor: '#F0F0F0' },
  taskHeader: { fontSize: 11, color: '#999', fontWeight: '700', marginBottom: 8, letterSpacing: 0.5 },
  taskRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, paddingVertical: 4 },
  taskText: { fontSize: 15, color: '#444', marginLeft: 10, flex: 1 },
  inputWrapper: { position: 'absolute', bottom: 30, left: 0, right: 0, paddingHorizontal: 20, alignItems: 'center' },
  floatingBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#222', paddingVertical: 8, paddingHorizontal: 8, borderRadius: 35, width: '100%', maxWidth: 500, shadowColor: "#000", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.2, shadowRadius: 20, elevation: 10 },
  micButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#444', justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  micButtonActive: { backgroundColor: '#FF453A' },
  input: { flex: 1, color: '#fff', fontSize: 16, paddingVertical: 10, paddingRight: 10, maxHeight: 100 },
  sendButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#0A84FF', justifyContent: 'center', alignItems: 'center', marginLeft: 10 },
});