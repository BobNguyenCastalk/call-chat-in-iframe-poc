# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

POC (Proof of Concept) for testing iframe embedding with audio/video permissions and WebSocket-based video calling using WebRTC.

## Commands

```bash
# Install dependencies
npm install

# Start the server (serves on http://localhost:3000)
npm start
```

## Architecture

### Components

1. **server.js** - Node.js HTTP + WebSocket server
   - Serves static files from `public/`
   - WebSocket signaling server for WebRTC peer connection
   - Room-based client management (join/leave)
   - Relays offer/answer/ICE candidates between peers

2. **public/index.html** - Parent page (iframe host)
   - Embeds the video call page in an iframe
   - Uses `allow="camera; microphone; display-capture; autoplay"` for permissions delegation

3. **public/call.html** - Iframe content (video call UI)
   - Requests camera/microphone via `getUserMedia()`
   - Establishes WebRTC peer connections
   - WebSocket client for signaling

### Iframe Permissions

The iframe uses the Permissions Policy API via the `allow` attribute:
```html
<iframe allow="camera; microphone; display-capture; autoplay" ...>
```

This delegates media permissions from the parent to the iframe content. Both the parent page and iframe content must be served from the same origin or over HTTPS for this to work in production.

### WebRTC Signaling Flow

1. Clients connect to WebSocket server and join a room
2. When a second client joins, `user-joined` event triggers call initiation
3. Caller creates offer → sends via WebSocket → receiver creates answer
4. ICE candidates are exchanged via WebSocket
5. Peer connection established for direct media streaming

### Testing Video Calls

1. Open http://localhost:3000 in two browser windows/tabs
2. Click "Start Camera" in both windows
3. Enter the same room ID (default: "test-room") and click "Join Room"
4. Click "Start Call" in one window - video should appear in both
