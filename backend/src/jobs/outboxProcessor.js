import { Queue } from 'bullmq';
import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/db.js';
import redis from '../config/redis.js';
import { QUEUES } from '../config/constants.js';
import logger from '../utils/logger.js';

const BASE_DELAY = 5;
const MAX_DELAY = 3600;
const BATCH_SIZE = 50;
const STALE_CLAIM_MINUTES = 5;

/**
 * BullMQ processor for the transactional outbox.
 * Runs every 5 seconds via a repeatable job.
 * Claims pending events via FOR UPDATE SKIP LOCKED, processes them idempotently,
 * and writes to activity_logs with ON CONFLICT deduplication.
 * @param {import('bullmq').Job} job
 */
export default async function outboxProcessor(job) {
  await recoverStaleEvents();

  const claimed = await claimEvents();
  if (!claimed.length) return;

  logger.info(`Outbox: claimed ${claimed.length} events`);

  for (const event of claimed) {
    await processEvent(event);
  }
}

/**
 * Recovers events stuck in 'processing' state from crashed workers.
 * Increments attempts and resets to 'pending' with exponential backoff.
 */
async function recoverStaleEvents() {
  try {
    const [, meta] = await sequelize.query(`
      UPDATE outbox_events
      SET
        status = CASE WHEN attempts + 1 >= max_attempts THEN 'dead_letter'::outbox_event_status ELSE 'pending'::outbox_event_status END,
        attempts = attempts + 1,
        next_attempt_at = now() + make_interval(secs => LEAST(:baseDelay * POWER(2, attempts + 1), :maxDelay)),
        last_error = 'Worker crash recovery — claim timed out',
        claimed_at = NULL
      WHERE status = 'processing'
        AND claimed_at < now() - INTERVAL '${STALE_CLAIM_MINUTES} minutes'
    `, {
      replacements: { baseDelay: BASE_DELAY, maxDelay: MAX_DELAY },
    });

    if (meta?.rowCount > 0) {
      logger.warn(`Outbox: recovered ${meta.rowCount} stale events`);
    }
  } catch (err) {
    logger.error('Outbox recovery failed:', err.message);
  }
}

/**
 * Atomically claims pending events using FOR UPDATE SKIP LOCKED.
 * @returns {Promise<object[]>}
 */
async function claimEvents() {
  try {
    const events = await sequelize.query(`
      WITH claimed AS (
        SELECT id FROM outbox_events
        WHERE status = 'pending'
          AND attempts < max_attempts
          AND next_attempt_at <= now()
        ORDER BY next_attempt_at, created_at
        LIMIT :batchSize
        FOR UPDATE SKIP LOCKED
      )
      UPDATE outbox_events
      SET status = 'processing', claimed_at = now()
      WHERE id IN (SELECT id FROM claimed)
      RETURNING *;
    `, {
      replacements: { batchSize: BATCH_SIZE },
      type: QueryTypes.SELECT,
    });
    return events || [];
  } catch (err) {
    logger.error('Outbox claim failed:', err.message);
    return [];
  }
}

/**
 * Processes a single outbox event idempotently.
 * @param {object} event
 */
async function processEvent(event) {
  const t = await sequelize.transaction();
  try {
    const p = event.payload;

    await sequelize.query(`
      INSERT INTO activity_logs (id, user_id, action, entity_type, entity_id, org_id, source_event_id, details, ip_address, user_agent, created_at)
      VALUES (gen_random_uuid(), :userId, :action, :entityType, :entityId, :orgId, :sourceEventId, :details, :ipAddress, :userAgent, :createdAt)
      ON CONFLICT (source_event_id) WHERE source_event_id IS NOT NULL DO NOTHING
    `, {
      replacements: {
        userId: p.userId,
        action: p.action,
        entityType: p.entityType,
        entityId: p.entityId,
        orgId: p.orgId || null,
        sourceEventId: event.id,
        details: JSON.stringify(p.details || {}),
        ipAddress: p.ip || null,
        userAgent: p.userAgent || null,
        createdAt: event.created_at || new Date(),
      },
      transaction: t,
    });

    if (p.notification) {
      const { userId: notifUserId, tenantId, type, title, message, referenceType, referenceId } = p.notification;
      if (notifUserId && tenantId) {
        await sequelize.query(`
          INSERT INTO notifications (id, tenant_id, user_id, type, title, message, reference_type, reference_id, source_event_id, is_read, email_sent, created_at)
          VALUES (gen_random_uuid(), :tenantId, :userId, :type, :title, :message, :referenceType, :referenceId, :sourceEventId, false, false, now())
          ON CONFLICT ON CONSTRAINT notifications_user_source_event DO NOTHING
        `, {
          replacements: {
            tenantId,
            userId: notifUserId,
            type: type || event.event_type,
            title: title || event.event_type.replace(/_/g, ' '),
            message: message || `${p.action} on ${p.entityType}`,
            referenceType: referenceType || p.entityType,
            referenceId: referenceId || p.entityId,
            sourceEventId: event.id,
          },
          transaction: t,
        });
      }
    }

    if (p.email) {
      const emailQueue = new Queue(QUEUES.EMAIL, { connection: redis });
      await emailQueue.add(`outbox-email-${event.id}`, {
        to: p.email.to,
        subject: p.email.subject,
        html: p.email.html,
        eventId: event.id,
      }, {
        jobId: `outbox-email-${event.id}`,
      });
    }

    await sequelize.query(`
      UPDATE outbox_events SET status = 'processed', processed_at = now(), claimed_at = NULL
      WHERE id = :id
    `, { replacements: { id: event.id }, transaction: t });

    await t.commit();
  } catch (err) {
    await t.rollback();
    logger.error(`Outbox event ${event.id} failed:`, err.message);

    try {
      const newAttempts = (event.attempts || 0) + 1;
      const delay = Math.min(BASE_DELAY * Math.pow(2, newAttempts), MAX_DELAY);

      await sequelize.query(`
        UPDATE outbox_events
        SET
          status = CASE WHEN :attempts >= max_attempts THEN 'dead_letter'::outbox_event_status ELSE 'pending'::outbox_event_status END,
          attempts = :attempts,
          last_error = :error,
          next_attempt_at = now() + make_interval(secs => :delay),
          claimed_at = NULL
        WHERE id = :id
      `, {
        replacements: {
          id: event.id,
          attempts: newAttempts,
          error: err.message?.slice(0, 2000),
          delay,
        },
      });

      if (newAttempts >= (event.max_attempts || 5)) {
        logger.error(`Outbox event ${event.id} moved to dead_letter after ${newAttempts} attempts`);
      }
    } catch (updateErr) {
      logger.error(`Outbox: failed to update event ${event.id} after error:`, updateErr.message);
    }
  }
}

/**
 * Returns metrics about the outbox queue state.
 * @returns {Promise<{pending: number, processing: number, deadLetter: number}>}
 */
export async function getOutboxMetrics() {
  const [rows] = await sequelize.query(`
    SELECT status, COUNT(*)::int AS count
    FROM outbox_events
    WHERE status IN ('pending', 'processing', 'dead_letter')
    GROUP BY status
  `, { type: QueryTypes.SELECT });

  const metrics = { pending: 0, processing: 0, deadLetter: 0 };
  for (const row of (rows || [])) {
    if (row.status === 'pending') metrics.pending = row.count;
    else if (row.status === 'processing') metrics.processing = row.count;
    else if (row.status === 'dead_letter') metrics.deadLetter = row.count;
  }
  return metrics;
}
