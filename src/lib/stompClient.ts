import { Client, type IMessage, ReconnectionTimeMode } from "@stomp/stompjs";
import type { Options as SockJsOptions } from "sockjs-client";
import { resolveUrl } from "@/api/halClient";
import type { AuthProvider } from "@/lib/authProvider";

export type StompConnectionStatus = "connecting" | "connected" | "disconnected";

export type StompConnection = {
    /** Subscribes now (or on the next successful connection) and returns an unsubscribe function. */
    subscribe: (destination: string, onMessage: (message: IMessage) => void) => () => void;
    /** Notifies the current status immediately and on every change. */
    onStatusChange: (listener: (status: StompConnectionStatus) => void) => () => void;
    getStatus: () => StompConnectionStatus;
    disconnect: () => Promise<void>;
};

const INITIAL_RECONNECT_DELAY = 2_000;
const MAX_RECONNECT_DELAY = 30_000;

/**
 * Creates an authenticated STOMP connection over SockJS.
 *
 * The backend exposes `/ws` with SockJS and uses Basic Auth. We send the credentials both in the
 * STOMP CONNECT frame and (for transports that support it) in the HTTP handshake, so the client
 * works as soon as the broker authenticates either one. Callers must keep polling as a fallback:
 * a rejected subscription only changes the status, it never breaks the REST updates.
 */
export async function createStompConnection(authProvider: AuthProvider): Promise<StompConnection> {
    const authorization = await authProvider.getAuth();
    if (!authorization) {
        throw new Error("No hay sesión para abrir la conexión en tiempo real.");
    }

    // sockjs-client touches browser globals, so it is loaded only on the client.
    const SockJS = (await import("sockjs-client")).default;
    const headers = { Authorization: authorization };
    const sockJsOptions = {
        transports: ["websocket", "xhr-streaming", "xhr-polling"],
        transportOptions: {
            "xhr-streaming": { headers },
            "xhr-polling": { headers },
        },
    } as SockJsOptions & { transportOptions: Record<string, { headers: typeof headers }> };

    const client = new Client({
        webSocketFactory: () => new SockJS(resolveUrl("/ws"), undefined, sockJsOptions) as unknown as WebSocket,
        connectHeaders: headers,
        reconnectDelay: INITIAL_RECONNECT_DELAY,
        reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
        maxReconnectDelay: MAX_RECONNECT_DELAY,
        heartbeatIncoming: 10_000,
        heartbeatOutgoing: 10_000,
        // Connection problems are expected on free hosting; polling covers them.
        debug: () => {},
    });

    let status: StompConnectionStatus = "connecting";
    const listeners = new Set<(next: StompConnectionStatus) => void>();
    type PendingSubscription = {
        destination: string;
        onMessage: (message: IMessage) => void;
        active?: ReturnType<Client["subscribe"]>;
    };
    // stompjs 7 rejects `subscribe()` until CONNECT succeeds, so callers may register early.
    const subscriptions = new Set<PendingSubscription>();

    const setStatus = (next: StompConnectionStatus) => {
        if (status === next) return;
        status = next;
        listeners.forEach(listener => listener(next));
    };

    const flushSubscriptions = () => {
        if (!client.connected) return;
        for (const subscription of subscriptions) {
            if (!subscription.active) {
                subscription.active = client.subscribe(subscription.destination, subscription.onMessage);
            }
        }
    };

    const markDisconnected = () => {
        // The STOMP subscription ids belong to the old session; recreate them on reconnect.
        for (const subscription of subscriptions) subscription.active = undefined;
        setStatus("disconnected");
    };

    client.onConnect = () => {
        setStatus("connected");
        flushSubscriptions();
    };
    client.onDisconnect = markDisconnected;
    client.onWebSocketClose = markDisconnected;
    client.onWebSocketError = markDisconnected;
    client.onStompError = markDisconnected;

    client.activate();

    return {
        subscribe(destination, onMessage) {
            const subscription: PendingSubscription = { destination, onMessage };
            subscriptions.add(subscription);
            flushSubscriptions();
            return () => {
                subscriptions.delete(subscription);
                subscription.active?.unsubscribe();
                subscription.active = undefined;
            };
        },
        onStatusChange(listener) {
            listeners.add(listener);
            listener(status);
            return () => listeners.delete(listener);
        },
        getStatus: () => status,
        async disconnect() {
            listeners.clear();
            subscriptions.clear();
            setStatus("disconnected");
            if (client.active) await client.deactivate();
        },
    };
}
