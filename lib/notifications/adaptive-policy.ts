/**
 * TAMV Adaptive Notification Policy — classical, deterministic baseline.
 *
 * This module intentionally does not claim quantum inference, emotional
 * detection, physiological sensing, or delivery guarantees. It classifies
 * persisted notifications using their declared type and timestamp so clients
 * can render a consistent priority and digest without exposing private context.
 */
export type AdaptiveNotificationType = "reply" | "accepted" | "moderation" | "report_resolved" | string;
export type NotificationPriority = "urgent" | "important" | "normal";
export type NotificationCategory = "social" | "seguridad" | "sistema" | "economia" | "mensajeria";

export type AdaptiveNotificationInput = {
  id: string;
  type: AdaptiveNotificationType;
  title?: string | null;
  body?: string | null;
  createdAt?: string | Date | null;
  readAt?: string | Date | null;
};

export type AdaptiveNotificationClassification = {
  priority: NotificationPriority;
  category: NotificationCategory;
  interruptive: boolean;
  digestEligible: boolean;
  ageMinutes: number | null;
};

function toTimestamp(value: string | Date | null | undefined): number | null {
  if (value == null) return null;
  const timestamp = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : null;
}

export function classifyAdaptiveNotification(
  notification: AdaptiveNotificationInput,
  now = Date.now(),
): AdaptiveNotificationClassification {
  const type = notification.type.toLowerCase();
  const priority: NotificationPriority =
    type === "moderation" ? "urgent" :
    type === "report_resolved" || type === "accepted" ? "important" : "normal";
  const category: NotificationCategory =
    type === "reply" || type === "accepted" ? "social" :
    type === "moderation" || type === "report_resolved" ? "seguridad" : "sistema";
  const createdAt = toTimestamp(notification.createdAt);
  const ageMinutes = createdAt === null ? null : Math.max(0, Math.floor((now - createdAt) / 60_000));

  return {
    priority,
    category,
    // Only moderation is marked interruptive by default. Clients must still
    // respect browser permissions, user preferences, and accessibility settings.
    interruptive: priority === "urgent",
    digestEligible: priority === "normal",
    ageMinutes,
  };
}

export type NotificationDigest = {
  total: number;
  unread: number;
  byCategory: Record<NotificationCategory, number>;
  byPriority: Record<NotificationPriority, number>;
  digestEligible: number;
};

export function buildNotificationDigest(
  notifications: readonly AdaptiveNotificationInput[],
  now = Date.now(),
): NotificationDigest {
  const digest: NotificationDigest = {
    total: notifications.length,
    unread: 0,
    byCategory: { social: 0, seguridad: 0, sistema: 0, economia: 0, mensajeria: 0 },
    byPriority: { urgent: 0, important: 0, normal: 0 },
    digestEligible: 0,
  };
  for (const notification of notifications) {
    const classification = classifyAdaptiveNotification(notification, now);
    digest.byCategory[classification.category] += 1;
    digest.byPriority[classification.priority] += 1;
    if (classification.digestEligible) digest.digestEligible += 1;
    if (notification.readAt == null) digest.unread += 1;
  }
  return digest;
}
