import { Peer } from 'peerjs';
import { ROOM_PREFIX } from './config.js';

let peer = null;
let conn = null;

export function makeRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 5; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function hostOnlineRoom(code, onOpen, onGuestReady, onData, onError) {
  if (peer) peer.destroy();
  peer = new Peer(ROOM_PREFIX + code, { debug: 1 });
  peer.on('open', () => { if (onOpen) onOpen(code); });
  peer.on('connection', (c) => {
    conn = c;
    conn.on('data', onData);
    if (conn.open) { if (onGuestReady) onGuestReady(); }
    else conn.on('open', () => { if (onGuestReady) onGuestReady(); });
  });
  peer.on('error', (err) => { if (onError) onError(err); });
}

export function joinOnlineRoom(code, onConnected, onData, onError) {
  if (peer) peer.destroy();
  peer = new Peer({ debug: 1 });
  peer.on('open', () => {
    conn = peer.connect(ROOM_PREFIX + code.trim().toUpperCase(), { reliable: true });
    conn.on('data', onData);
    conn.on('open', () => { if (onConnected) onConnected(); });
    conn.on('error', (err) => { if (onError) onError(err); });
  });
  peer.on('error', (err) => { if (onError) onError(err); });
}

export function sendNet(payload) {
  if (conn && conn.open) conn.send(payload);
}