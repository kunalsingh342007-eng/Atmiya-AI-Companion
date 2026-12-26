/**
 * Typed multiplayer & future online room extension contracts for Play & Win.
 *
 * Current status: The Ātmiya backend does NOT implement WebSocket or online
 * room endpoints. All multiplayer gameplay in this build runs strictly locally
 * on the same device (Solo vs. Ātmiya or Local 2-Player pass-and-play).
 *
 * Future online room transports (e.g., WebSocket / PartyKit / Firestore realtime)
 * can implement `OnlineRoomTransportAdapter` without rewriting game UI logic.
 */

export type PlayMode = 'solo' | 'local-2p';

export type FutureRoomAvailability = {
  onlineRoomsSupported: false;
  reason: string;
};

export const ONLINE_ROOM_AVAILABILITY: FutureRoomAvailability = {
  onlineRoomsSupported: false,
  reason:
    'Online multiplayer rooms are not configured on this server yet. Use Solo or Local 2-Player mode on this device.',
};

export interface RoomParticipant {
  id: string;
  displayName: string;
  role: 'host' | 'guest';
  isLocal: boolean;
}

export interface RoomStrokePoint {
  x: number;
  y: number;
  pressure?: number;
}

export interface RoomStrokePayload {
  id: string;
  color: string;
  size: number;
  isEraser: boolean;
  points: RoomStrokePoint[];
}

export type DrawGuessSyncEvent =
  | { type: 'room_joined'; roomCode: string; participants: RoomParticipant[] }
  | { type: 'round_started'; round: number; drawerId: string; wordLength: number; category: string }
  | { type: 'stroke_committed'; stroke: RoomStrokePayload }
  | { type: 'canvas_cleared' }
  | { type: 'guess_submitted'; participantId: string; guess: string; correct: boolean }
  | { type: 'round_ended'; word: string; scores: Record<string, number> };

export interface RoomSessionContract {
  roomCode: string;
  gameId: 'draw-guess' | 'tic-tac-toe' | 'rock-paper-scissors' | 'quiz-duel';
  status: 'disconnected' | 'unavailable';
  participants: RoomParticipant[];
}

export interface OnlineRoomTransportAdapter<TEvent = DrawGuessSyncEvent> {
  readonly isAvailable: boolean;
  createRoom(gameId: RoomSessionContract['gameId'], displayName: string): Promise<RoomSessionContract>;
  joinRoom(roomCode: string, displayName: string): Promise<RoomSessionContract>;
  leaveRoom(roomCode: string): Promise<void>;
  sendEvent(roomCode: string, event: TEvent): Promise<void>;
  subscribe(roomCode: string, handler: (event: TEvent) => void): () => void;
}
