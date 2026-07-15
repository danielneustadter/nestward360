import { Injectable, Logger } from '@nestjs/common';

export interface PushMessage {
  title: string;
  body: string;
  data?: Record<string, unknown>;
  /** SOS pushes bypass client-side mutes and use max priority. */
  critical?: boolean;
}

/**
 * Expo Push API wrapper. In dev (EXPO_PUSH_ENABLED unset) pushes are logged
 * (count + title only — never coordinates, per docs/safety-privacy.md).
 */
@Injectable()
export class NotificationsService {
  private readonly log = new Logger('Push');

  async send(tokens: (string | null)[], msg: PushMessage): Promise<void> {
    const valid = tokens.filter((t): t is string => !!t);
    if (valid.length === 0) return;
    if (!process.env.EXPO_PUSH_ENABLED) {
      this.log.log(`(dev) push "${msg.title}" -> ${valid.length} device(s)`);
      return;
    }
    try {
      await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          valid.map((to) => ({
            to,
            title: msg.title,
            body: msg.body,
            data: msg.data ?? {},
            priority: msg.critical ? 'high' : 'default',
            sound: 'default',
          })),
        ),
      });
    } catch (err) {
      this.log.warn(`push send failed: ${(err as Error).message}`);
    }
  }
}
