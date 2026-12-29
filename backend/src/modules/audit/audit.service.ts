import { AuditLogModel } from "../core/models.js";
import { logger, redactMetadata } from "../../utilities/logger.js";

export interface AuditEventInput {
  institutionId?: string;
  actorUserId?: string;
  actorRoles: string[];
  action: string;
  resourceType: string;
  resourceId?: string;
  outcome: "success" | "denied" | "failure";
  metadata?: Record<string, unknown>;
}

/**
 * Writes an append-only security/administrative audit record.
 * Sensitive metadata keys are automatically stripped via redactMetadata().
 */
export async function recordAuditEvent(event: AuditEventInput): Promise<void> {
  try {
    const safeMetadata = event.metadata ? redactMetadata(event.metadata) : undefined;
    await AuditLogModel.create({
      institutionId: event.institutionId,
      actorUserId: event.actorUserId,
      actorRoles: event.actorRoles,
      action: event.action,
      resourceType: event.resourceType,
      resourceId: event.resourceId,
      outcome: event.outcome,
      metadata: safeMetadata
    });
  } catch (err) {
    logger.error("Failed to record audit event", { action: event.action, err });
  }
}
