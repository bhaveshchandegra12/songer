# Songer - YouTube & Offline MP3 Music Mobile App

Full-stack music application built with **React Native (Expo)**, **Node.js + Express**, and a local **JSON file database** (`backend/data/db.json`).

## Features

1. **YouTube Music Search & Playback**: Uses Official YouTube Data API v3 + Official YouTube IFrame Player (`react-native-youtube-iframe` on mobile, `<iframe>` on Chrome/Web).
2. **Playlists**: Create/delete playlists, save songs, remove songs, and Play All.
3. **List Next Song (Up Next Queue)**: Add to queue, Play Next, reorder tracks up/down, remove from queue, and auto-advance when a song finishes.
4. **Mobile & Email/Password Auth**: Register with Name, Mobile Number, Email, and Password; Login with either Mobile Number or Email + Password (stored in `backend/data/db.json` with `bcryptjs` + JWT).
5. **Download MP3 (Offline Library)**: Download self-hosted / royalty-free MP3 tracks locally using `expo-file-system` (or browser download on Chrome) and play offline via `expo-audio`. *(YouTube songs stream via the official YouTube player in compliance with YouTube Terms of Service — no ad-blocking or YouTube MP3 ripping).*

## Setup & Run

### 1. Configure YouTube API Key

Add your YouTube Data API v3 key in `backend/.env`:

```env
YOUTUBE_API_KEY=your_api_key_here
```

### 2. Run Backend + Chrome Web App

From the root folder (`d:\Bhavesh\songer`):

```powershell
npm run dev
```

This automatically initializes `backend/data/db.json` (with sample MP3 tracks), starts the API server on `http://localhost:4000`, and starts Expo Web on `http://localhost:8081`.

### 3. Run on Mobile (Expo Go)

```powershell
cd mobile
npx expo start
```

- Scan the QR code with **Expo Go** on Android/iOS.
- If using a physical phone on Wi-Fi, tap **Backend Server URL** on the Login screen and enter your PC's local IP (e.g. `http://192.168.1.10:4000`).
