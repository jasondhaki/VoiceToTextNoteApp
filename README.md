# Voice Notes

A mobile notes app that turns speech into text, then uses AI to title each note and pull out the tasks.

## Features

- Record a voice note and get the text back, or type one
- Automatic short titles and a checklist of tasks found in the note
- One-tap professional rewrite
- Search, edit, share and delete notes
- Sign in, and your notes stay in sync through the cloud

## Tech stack

| Part | Tool |
| --- | --- |
| App | Expo 54, React Native 0.81, TypeScript, Expo Router |
| Speech to text | Whisper Large v3 on Groq |
| Titles, tasks and rewrites | Llama 3.3 70B on Groq |
| Sign-in and notes | Firebase Auth, Firestore |

## Getting started

You need Node.js 20 or newer, a Groq API key, and the Expo Go app or an emulator.

```bash
git clone https://github.com/jasondhaki/VoiceToTextNoteApp.git
cd VoiceToTextNoteApp
npm install
```

Create a `.env` file:

```
EXPO_PUBLIC_GROQ_API_KEY=your_key
```

To use your own Firebase project, change the settings in `firebaseConfig.js`. Then start the app:

```bash
npx expo start
```

## Project structure

```
app/(tabs)/index.tsx   Recording, notes and AI features
app/auth.tsx           Sign-in screen
firebaseConfig.js      Firebase connection
```

## Before sharing the app

The Groq key is built into the app, so anyone with the app file could extract it. Move the AI calls to a small server before giving the app to other people.
