import { Peer } from 'peerjs';
import { ROOM_PREFIX } from './config.js';

let peer = null;
let hostConn = null;
const guestConns = new Map();
let hostedRoomCode = '';
let isSelfLoopbackActive = false;
let hostDataHandler = null;
let guestDataHandler = null;

const PEER_CONFIG = {
  debug: 1,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:global.stun.twilio.com:3478' }
    ]
  }
};

export function makeRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 5; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function getInviteUrl(code) {
  const url = new URL(window.location.href);
  url.searchParams.set('room', code);
  return url.toString();
}

export function hostOnlineRoom(code, onOpen, onGuestJoin, onGuestLeave, onData, onError) {
  if (peer) peer.destroy();
  guestConns.clear();
  hostedRoomCode = code;
  isSelfLoopbackActive = false;
  hostDataHandler = onData;

  peer = new Peer(ROOM_PREFIX + code, PEER_CONFIG);

  peer.on('open', (id) => {
    if (onOpen) onOpen(code, id);
  });

  peer.on('connection', (c) => {
    if (guestConns.size >= 4) {
      c.on('open', () => c.close());
      return;
    }
    const registerConn = () => {
      guestConns.set(c.peer, c);
      if (onGuestJoin) onGuestJoin(c.peer, guestConns.size + 1);
    };
    c.on('data', (data) => onData(data, c.peer));
    c.on('close', () => {
      guestConns.delete(c.peer);
      if (onGuestLeave) onGuestLeave(c.peer, guestConns.size + 1);
    });
    if (c.open) registerConn();
    else c.on('open', registerConn);
  });

  peer.on('error', (err) => {
    if (onError) onError(err);
  });
}

export function joinOnlineRoom(code, onConnected, onData, onError, onSelfLoopbackJoin) {
  const cleanCode = code.trim().toUpperCase();

  // If the user pastes their OWN hosted room code in the same tab, connect via local loopback
  // while keeping the live PeerJS Host room open for external friends too!
  if (hostedRoomCode && hostedRoomCode === cleanCode && peer && !peer.destroyed) {
    isSelfLoopbackActive = true;
    guestDataHandler = onData;
    const loopbackId = 'self_guest_' + Math.floor(Math.random() * 999);
    if (onSelfLoopbackJoin) onSelfLoopbackJoin(loopbackId);
    if (onConnected) onConnected(loopbackId, true);
    return;
  }

  if (peer) peer.destroy();
  hostedRoomCode = '';
  isSelfLoopbackActive = false;
  guestDataHandler = onData;
  peer = new Peer(PEER_CONFIG);

  peer.on('open', (myPeerId) => {
    hostConn = peer.connect(ROOM_PREFIX + cleanCode, { reliable: true });
    hostConn.on('data', (data) => onData(data, 'HOST'));
    hostConn.on('open', () => {
      if (onConnected) onConnected(myPeerId, false);
    });
    hostConn.on('error', (err) => {
      if (onError) onError(err);
    });
  });

  peer.on('error', (err) => {
    if (onError) onError(err);
  });
}

export function sendNet(payload) {
  if (isSelfLoopbackActive) {
    if (hostDataHandler) setTimeout(() => hostDataHandler(payload, 'LOOPBACK'), 0);
    if (guestDataHandler) setTimeout(() => guestDataHandler(payload, 'HOST'), 0);
  }
  if (hostConn && hostConn.open) {
    hostConn.send(payload);
  }
  guestConns.forEach((c) => {
    if (c.open) c.send(payload);
  });
}