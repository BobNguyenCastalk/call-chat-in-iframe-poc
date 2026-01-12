const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;

// MIME types for static files
const mimeTypes = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// HTTP server for static files
const server = http.createServer((req, res) => {
  let filePath = path.join(__dirname, 'public', req.url === '/' ? 'index.html' : req.url);
  const ext = path.extname(filePath);

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404);
        res.end('Not Found');
      } else {
        res.writeHead(500);
        res.end('Server Error');
      }
      return;
    }
    res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'text/plain' });
    res.end(content);
  });
});

// WebSocket server for signaling
const wss = new WebSocketServer({ server });

// Room management
const rooms = new Map(); // room -> Set of clients
const clientRooms = new Map(); // client -> room

function generateClientId() {
  return Math.random().toString(36).substring(2, 9);
}

wss.on('connection', (ws) => {
  const clientId = generateClientId();
  ws.clientId = clientId;
  console.log(`Client connected: ${clientId}`);

  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);
      console.log(`[${clientId}] ${message.type}`, message.room || '');

      switch (message.type) {
        case 'join':
          handleJoin(ws, message.room);
          break;

        case 'leave':
          handleLeave(ws);
          break;

        case 'offer':
        case 'answer':
        case 'ice-candidate':
          // Relay to other clients in the room
          relayMessage(ws, message);
          break;

        default:
          console.log(`Unknown message type: ${message.type}`);
      }
    } catch (error) {
      console.error('Error parsing message:', error);
    }
  });

  ws.on('close', () => {
    console.log(`Client disconnected: ${clientId}`);
    handleLeave(ws);
  });

  ws.on('error', (error) => {
    console.error(`WebSocket error for ${clientId}:`, error);
  });
});

function handleJoin(ws, roomId) {
  // Leave current room if any
  handleLeave(ws);

  // Create room if it doesn't exist
  if (!rooms.has(roomId)) {
    rooms.set(roomId, new Set());
  }

  const room = rooms.get(roomId);

  // Notify existing clients about new user
  room.forEach(client => {
    if (client.readyState === 1) {
      client.send(JSON.stringify({
        type: 'user-joined',
        userId: ws.clientId
      }));
    }
  });

  // Add client to room
  room.add(ws);
  clientRooms.set(ws, roomId);

  console.log(`[${ws.clientId}] joined room ${roomId} (${room.size} clients)`);
}

function handleLeave(ws) {
  const roomId = clientRooms.get(ws);
  if (!roomId) return;

  const room = rooms.get(roomId);
  if (room) {
    room.delete(ws);

    // Notify remaining clients
    room.forEach(client => {
      if (client.readyState === 1) {
        client.send(JSON.stringify({
          type: 'user-left',
          userId: ws.clientId
        }));
      }
    });

    // Clean up empty rooms
    if (room.size === 0) {
      rooms.delete(roomId);
    }
  }

  clientRooms.delete(ws);
  console.log(`[${ws.clientId}] left room ${roomId}`);
}

function relayMessage(sender, message) {
  const roomId = clientRooms.get(sender);
  if (!roomId) {
    console.log(`[${sender.clientId}] not in a room, cannot relay`);
    return;
  }

  const room = rooms.get(roomId);
  if (!room) return;

  const outMessage = JSON.stringify({
    ...message,
    from: sender.clientId
  });

  room.forEach(client => {
    if (client !== sender && client.readyState === 1) {
      client.send(outMessage);
    }
  });
}

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`WebSocket server ready for signaling`);
});
