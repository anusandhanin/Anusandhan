/**
 * Event bus types (Prompt 21.7).
 */

export type EventType =
  | "user.created"
  | "document.uploaded"
  | "ocr.completed"
  | "embedding.generated"
  | "quiz.completed"
  | "subscription.updated"
  | "notification.created"
  | (string & {});

export interface DomainEvent<T = unknown> {
  id: string;
  type: EventType;
  payload: T;
  timestamp: string;
  correlationId?: string;
}

export type EventHandler<T = unknown> = (event: DomainEvent<T>) => void | Promise<void>;

export interface Subscription {
  id: string;
  type: EventType | "*";
  unsubscribe(): void;
}
