import puppeteer from 'puppeteer';
import { collectReportData, generateReportHtml } from '../services/auditReport.js';
import { uploadToS3 } from '../utils/s3.js';
import redis from '../config/redis.js';
import logger from '../utils/logger.js';

const REPORT_TTL = 24 * 3600;

/**
 * BullMQ processor for audit PDF report generation.
 * Collects audit data, renders HTML to PDF via Puppeteer, uploads to S3,
 * and stores the S3 key + status metadata in Redis (24h TTL).
 * @param {import('bullmq').Job} job - { auditId, tenantId, type, requestedBy }
 */
export default async function reportProcessor(job) {
  const { auditId, tenantId, type } = job.data;
  const cacheKey = `report:${auditId}:${type}`;

  logger.info(`Generating ${type} report for audit ${auditId}`);

  try {
    await redis.hset(cacheKey, 'status', 'processing', 'jobId', job.id);
    await redis.expire(cacheKey, REPORT_TTL);

    const data = await collectReportData(auditId, tenantId);
    const html = generateReportHtml(data, type);

    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    });

    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: 'networkidle0' });

      const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: { top: '20mm', bottom: '20mm', left: '15mm', right: '15mm' },
        displayHeaderFooter: true,
        headerTemplate: '<div></div>',
        footerTemplate: '<div style="font-size:9px;text-align:center;width:100%;color:#9ca3af;">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
      });

      const s3Key = `tenants/${tenantId}/reports/${auditId}/${type}-${Date.now()}.pdf`;

      await uploadToS3({
        buffer: Buffer.from(pdfBuffer),
        key: s3Key,
        contentType: 'application/pdf',
      });

      await redis.hset(cacheKey, 'status', 'completed', 's3Key', s3Key, 'fileSize', String(pdfBuffer.length));
      await redis.expire(cacheKey, REPORT_TTL);

      logger.info(`Report ${type} for audit ${auditId} completed — ${pdfBuffer.length} bytes → ${s3Key}`);
    } finally {
      await browser.close();
    }
  } catch (error) {
    logger.error(`Report generation failed for audit ${auditId}:`, error.message);

    await redis.hset(cacheKey, 'status', 'failed', 'error', error.message);
    await redis.expire(cacheKey, 300);

    throw error;
  }
}
