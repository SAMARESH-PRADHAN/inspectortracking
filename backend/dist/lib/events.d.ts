export interface SseClient {
    userId: string;
    role: "admin" | "employee";
    send: (event: string, data: string) => void | Promise<void>;
}
export interface BroadcastEvent {
    type: string;
    taskId?: string;
    employeeId?: string;
    audience?: string;
}
export declare function addSseClient(client: SseClient): () => void;
export declare function broadcast(event: BroadcastEvent): void;
