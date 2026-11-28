import type { ServerEvent, ClientAction } from './types';

type EventHandler = (event: ServerEvent) => void;
type ConnectionHandler = (connected: boolean) => void;

const RECONNECT_DELAYS = [1000, 2000, 4000, 8000, 16000];

export class RectorSocket {
  private ws: WebSocket | null = null;
  private url: string;
  private onEvent: EventHandler;
  private onConnection: ConnectionHandler;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private intentionallyClosed = false;
  private eventQueue: ServerEvent[] = [];
  private flushScheduled = false;

  constructor(url: string, onEvent: EventHandler, onConnection: ConnectionHandler) {
    this.url = url;
    this.onEvent = onEvent;
    this.onConnection = onConnection;
  }

  connect(): void {
    if (this.ws && this.ws.readyState <= WebSocket.OPEN) return;
    this.intentionallyClosed = false;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    this.createSocket();
  }

  disconnect(): void {
    this.intentionallyClosed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    const socket = this.ws;
    this.ws = null;
    this.eventQueue = [];
    socket?.close();
    this.onConnection(false);
  }

  send(action: ClientAction): boolean {
    if (!this.connected) return false;
    try {
      this.ws!.send(JSON.stringify(action));
      return true;
    } catch {
      return false;
    }
  }

  get connected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  private createSocket(): void {
    try {
      this.ws = new WebSocket(this.url);
    } catch {
      this.scheduleReconnect();
      return;
    }

    const socket = this.ws;
    socket.onopen = () => {
      if (this.ws !== socket || this.intentionallyClosed) return;
      this.reconnectAttempt = 0;
      this.onConnection(true);
    };

    socket.onclose = () => {
      if (this.ws !== socket) return;
      this.ws = null;
      this.onConnection(false);
      if (!this.intentionallyClosed) {
        this.scheduleReconnect();
      }
    };

    socket.onerror = () => {
      // onclose will fire after this
    };

    socket.onmessage = (msg) => {
      if (this.ws !== socket || this.intentionallyClosed) return;
      try {
        const event = JSON.parse(msg.data as string) as ServerEvent;
        this.eventQueue.push(event);
        this.scheduleFlush();
      } catch {
        // Malformed message, ignore
      }
    };
  }

  private scheduleFlush(): void {
    if (this.flushScheduled) return;
    this.flushScheduled = true;
    // Batch events within a single microtask/frame
    queueMicrotask(() => {
      const events = this.eventQueue.splice(0);
      this.flushScheduled = false;
      for (const event of events) {
        this.onEvent(event);
      }
    });
  }

  private scheduleReconnect(): void {
    if (this.intentionallyClosed || this.reconnectTimer) return;
    const delay = RECONNECT_DELAYS[Math.min(this.reconnectAttempt, RECONNECT_DELAYS.length - 1)];
    this.reconnectAttempt++;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.createSocket();
    }, delay);
  }
}

// Determine WebSocket URL based on current location
export function getWsUrl(): string {
  const loc = window.location;
  const protocol = loc.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${loc.host}/ws`;
}
