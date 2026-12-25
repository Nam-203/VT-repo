/**
 * Kafka domain event topics and standard envelope schema.
 * Aligned with docs/architecture/system-architecture.md.
 */
export const DOMAIN_TOPICS = {
  AUTH_EVENTS: 'auth.events',
  SOCIAL_EVENTS: 'social.events',
  MEDIA_EVENTS: 'media.events',
  CHAT_EVENTS: 'chat.events',
  MODERATION_EVENTS: 'moderation.events',
} as const;

export type DomainTopic = (typeof DOMAIN_TOPICS)[keyof typeof DOMAIN_TOPICS];

export interface DomainEvent<TPayload = Record<string, unknown>> {
  eventId: string;
  eventType: string;
  version: number;
  occurredAt: string;
  correlationId?: string;
  payload: TPayload;
}
