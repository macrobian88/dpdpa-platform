/**
 * Seed a completed previous-year audit for TechCorp Cloud Division.
 *
 * Run: node src/seeds/seedCloudDivisionAudit.js
 * (from the backend/ directory)
 *
 * Looks up existing orgs/users/framework by name, so no hardcoded UUIDs.
 * Idempotent: skips if audit already exists.
 */

import '../config/env.js';
import { sequelize } from '../config/db.js';
import { withTenantTransaction } from '../services/tenantContext.js';
import User from '../models/User.js';
import Organization from '../models/Organization.js';
import UserMembership from '../models/UserMembership.js';
import Framework from '../models/Framework.js';
import FrameworkSection from '../models/FrameworkSection.js';
import FrameworkControl from '../models/FrameworkControl.js';
import ControlQuestion from '../models/ControlQuestion.js';
import Audit from '../models/Audit.js';
import AuditAssignee from '../models/AuditAssignee.js';
import AuditResponse from '../models/AuditResponse.js';
import AuditResponseAnswer from '../models/AuditResponseAnswer.js';
import AuditEvidence from '../models/AuditEvidence.js';
import AuditEvent from '../models/AuditEvent.js';
import AuditSignoff from '../models/AuditSignoff.js';
import AuditSectionDelegate from '../models/AuditSectionDelegate.js';
import AuditSchedule from '../models/AuditSchedule.js';
import Query from '../models/Query.js';
import QueryMessage from '../models/QueryMessage.js';
import RemediationItem from '../models/RemediationItem.js';
import Notification from '../models/Notification.js';

const { randomUUID } = await import('crypto');

async function seed() {
  await sequelize.authenticate();
  console.log('Connected to database.\n');

  // ─── Look up existing data ──────────────────────────────────────
  const org = await Organization.findOne({ where: { name: 'TechCorp Cloud Division' } });
  if (!org) {
    console.error('"TechCorp Cloud Division" not found. Run seedSampleData.js first.');
    process.exit(1);
  }

  const parentOrg = await Organization.findOne({ where: { name: 'TechCorp India Pvt. Ltd.' } });
  const tenantId = org.tenantId || parentOrg?.id || org.id;

  // Check idempotency
  const existing = await Audit.findOne({ where: { organizationId: org.id, status: 'completed' } });
  if (existing) {
    console.log(`Completed audit already exists for Cloud Division: "${existing.title}". Skipping.`);
    return;
  }

  const framework = await Framework.findOne({ where: { status: 'published' } });
  if (!framework) {
    console.error('No published framework found.');
    process.exit(1);
  }

  const sections = await FrameworkSection.findAll({
    where: { frameworkId: framework.id },
    order: [['displayOrder', 'ASC']],
  });
  const controls = await FrameworkControl.findAll({
    where: { sectionId: sections.map((s) => s.id) },
    order: [['displayOrder', 'ASC']],
  });
  const questions = await ControlQuestion.findAll({
    where: { controlId: controls.map((c) => c.id) },
  });

  // Look up team members
  const admin = await User.findOne({ where: { email: 'admin@dpdpa.local' } });
  let orgAdmin = await User.findOne({ where: { email: 'anil.mehta@techcorp.local' } });
  let assessor = await User.findOne({ where: { email: 'priya.sharma@techcorp.local' } });

  if (!orgAdmin) {
    // Fall back to any user with membership in this org
    const membership = await UserMembership.findOne({ where: { organizationId: org.id, role: 'org_admin' } });
    orgAdmin = membership ? await User.findByPk(membership.userId) : admin;
  }
  if (!assessor) {
    const membership = await UserMembership.findOne({ where: { organizationId: org.id, role: 'assessment_executive' } });
    assessor = membership ? await User.findByPk(membership.userId) : orgAdmin;
  }

  // Ensure orgAdmin has membership in this org
  const existingMembership = await UserMembership.findOne({
    where: { userId: orgAdmin.id, organizationId: org.id },
  });
  if (!existingMembership) {
    await UserMembership.create({ userId: orgAdmin.id, organizationId: org.id, role: 'org_admin' });
  }

  // Ensure assessor has membership
  const assessorMembership = await UserMembership.findOne({
    where: { userId: assessor.id, organizationId: org.id },
  });
  if (!assessorMembership && assessor.id !== orgAdmin.id) {
    await UserMembership.create({ userId: assessor.id, organizationId: org.id, role: 'assessment_executive' });
  }

  console.log(`Organization: ${org.name} (tenant: ${tenantId})`);
  console.log(`Framework:    ${framework.name} — ${sections.length} sections, ${controls.length} controls`);
  console.log(`Org Admin:    ${orgAdmin.name} (${orgAdmin.email})`);
  console.log(`Assessor:     ${assessor.name} (${assessor.email})`);
  console.log('');

  const auditId = randomUUID();

  await withTenantTransaction(tenantId, async (transaction) => {
    // ── 1. Completed Audit ─────────────────────────────────────────
    await Audit.create({
      id: auditId, tenantId, organizationId: org.id,
      frameworkId: framework.id,
      title: 'TechCorp Cloud Division — DPDPA Compliance Audit FY 2025-26',
      description: 'Annual compliance audit of TechCorp Cloud Division covering cloud infrastructure data processing, SaaS customer data handling, cross-border data transfers to cloud regions, consent management for cloud services, and incident response readiness. Audit covers all DPDPA 2023 requirements applicable to cloud service providers designated as Significant Data Fiduciaries.',
      auditPeriodStart: '2025-04-01',
      auditPeriodEnd: '2026-03-31',
      includesSdf: true,
      status: 'completed',
      previousStatus: 'under_review',
      createdBy: orgAdmin.id,
      createdAt: new Date('2025-12-15'),
      updatedAt: new Date('2026-03-28'),
    }, { transaction });
    console.log('1. Audit created: completed FY 2025-26.');

    // ── 2. Assignees ───────────────────────────────────────────────
    await AuditAssignee.create({ tenantId, auditId, userId: assessor.id, role: 'lead_assessor' }, { transaction });
    await AuditAssignee.create({ tenantId, auditId, userId: orgAdmin.id, role: 'assessor' }, { transaction });
    if (admin && admin.id !== orgAdmin.id) {
      await AuditAssignee.create({ tenantId, auditId, userId: admin.id, role: 'assessor' }, { transaction });
    }
    console.log('2. Audit assignees added.');

    // ── 3. Section Delegates ───────────────────────────────────────
    for (let i = 0; i < Math.min(sections.length, 3); i++) {
      const userId = i === 0 ? assessor.id : orgAdmin.id;
      await AuditSectionDelegate.create({
        tenantId, auditId, sectionId: sections[i].id,
        userId, createdBy: orgAdmin.id,
      }, { transaction });
    }
    console.log(`3. ${Math.min(sections.length, 3)} section delegates assigned.`);

    // ── 4. ALL responses — answered & reviewed ─────────────────────
    const responseMap = [];

    const cloudNotes = {
      compliant: [
        'Cloud infrastructure encryption verified: all data at rest encrypted with AES-256, customer-managed keys (CMK) supported via AWS KMS. TLS 1.3 enforced for all API endpoints and inter-service communication.',
        'Multi-tenant isolation verified through VPC peering, dedicated security groups, and namespace-level RBAC in Kubernetes clusters. No cross-tenant data leakage detected in penetration testing.',
        'Automated data retention policies implemented via S3 lifecycle rules and RDS automated backups. Retention periods aligned with DPDPA requirements and customer DPAs.',
        'Cloud-native consent management service deployed. Granular consent tracking per data category per customer. Consent withdrawal triggers automated data purge workflow within 24 hours.',
        'Data principal access request (DPAR) portal integrated with cloud admin console. Self-service download and deletion supported. Average fulfillment time: 8 days (target: 30 days).',
        'Cloud incident response runbook tested quarterly. Last drill: Nov 2025. RTO: 4 hours, RPO: 1 hour. Automated notification to affected customers within 48 hours of confirmed breach.',
        'SOC 2 Type II report obtained from AWS. Internal cloud security audit passed with zero critical findings. ISO 27001 certification maintained.',
        'DPO-appointed: Anil Mehta serves as DPO for Cloud Division. Quarterly privacy review board meetings documented.',
      ],
      partially_compliant: [
        'Data localization: 85% of Indian customer data stored in ap-south-1 (Mumbai). Remaining 15% uses CDN edge caches in Singapore and Tokyo for latency. Need to evaluate data residency implications.',
        'Cloud provider sub-processor list published but update frequency is semi-annual. DPDPA expects timely notification. Moving to real-time webhook notifications for sub-processor changes.',
        'Log retention covers application logs (90 days) and access logs (1 year), but cloud infrastructure audit logs (CloudTrail) set to 180 days. DPDPA may require longer for compliance evidence.',
      ],
      non_compliant: [
        'Cloud marketplace SaaS offerings lack granular age verification. Self-service signup does not implement verifiable parental consent for users under 18 as required by DPDPA Section 9.',
      ],
      not_applicable: [
        'Cloud Division does not directly process biometric data. Biometric controls handled at parent org level.',
        'No direct-to-consumer marketing. All cloud customers are enterprises (B2B). Consumer marketing controls not applicable.',
      ],
    };

    let totalResponses = 0;
    for (const control of controls) {
      const rand = Math.random();
      let status;
      if (rand < 0.60) status = 'compliant';
      else if (rand < 0.82) status = 'partially_compliant';
      else if (rand < 0.90) status = 'non_compliant';
      else status = 'not_applicable';

      const notePool = cloudNotes[status];
      const notes = notePool[totalResponses % notePool.length];

      const respondedBy = totalResponses % 2 === 0 ? assessor.id : orgAdmin.id;
      const respondedDate = new Date('2026-01-10');
      respondedDate.setDate(respondedDate.getDate() + totalResponses);

      const reviewedDate = new Date(respondedDate);
      reviewedDate.setDate(reviewedDate.getDate() + 5);

      const responseId = randomUUID();
      await AuditResponse.create({
        id: responseId, tenantId, auditId,
        controlId: control.id,
        status,
        notes,
        respondedBy,
        reviewedBy: orgAdmin.id,
        reviewStatus: 'accepted',
        reviewNotes: status === 'non_compliant'
          ? 'Confirmed gap. Remediation required within 90 days. Escalated to parent org DPO.'
          : status === 'partially_compliant'
            ? 'Progress noted. Remediation timeline approved. Will reassess in H2 audit.'
            : null,
        isLocked: true,
        lockedAt: reviewedDate,
        createdAt: respondedDate,
        updatedAt: reviewedDate,
      }, { transaction });

      responseMap.push({ id: responseId, controlId: control.id, status, respondedBy });
      totalResponses++;
    }
    console.log(`4. ${totalResponses} audit responses created (all controls covered).`);

    // ── 5. Response Answers ────────────────────────────────────────
    let answerCount = 0;
    const questionsByControl = {};
    for (const q of questions) {
      if (!questionsByControl[q.controlId]) questionsByControl[q.controlId] = [];
      questionsByControl[q.controlId].push(q);
    }

    const cloudTextAnswers = [
      'Implemented via AWS-native controls with custom cloud security posture management (CSPM) layer.',
      'Documented in Cloud Division SOP-CD-007 Rev 2. Reviewed and approved by CISO and DPO.',
      'Automated compliance checks run daily via AWS Config rules. Non-compliant resources auto-remediated.',
      'Verified through quarterly penetration testing by CERT-In empanelled auditor (CyberQ Solutions).',
      'Monitoring dashboards in Grafana with PagerDuty alerting. Mean time to detect: 12 minutes.',
      'Customer Data Processing Addendum (DPA) attached to all Enterprise agreements. Updated for DPDPA in Q1 2026.',
      'Training module "Cloud Data Protection & DPDPA" completed by 95% of cloud engineering team.',
      'API-level access controls via OAuth 2.0 + RBAC. Service-to-service mTLS enforced.',
    ];

    for (const resp of responseMap) {
      const relatedQuestions = questionsByControl[resp.controlId] || [];
      for (const q of relatedQuestions) {
        let answerText, answerJson;
        if (q.fieldType === 'yes_no') {
          answerText = resp.status === 'compliant' ? 'Yes'
            : resp.status === 'non_compliant' ? 'No' : 'Partially';
        } else if (q.fieldType === 'multi_choice') {
          answerJson = { selected: resp.status === 'compliant' ? 'Fully implemented' : 'Partially implemented' };
        } else {
          answerText = cloudTextAnswers[answerCount % cloudTextAnswers.length];
        }

        await AuditResponseAnswer.create({
          tenantId, auditResponseId: resp.id, questionId: q.id,
          answerText: answerText || null,
          answerJson: answerJson || null,
        }, { transaction });
        answerCount++;
      }
    }
    console.log(`5. ${answerCount} response answers created.`);

    // ── 6. Evidence Files ──────────────────────────────────────────
    const evidenceFiles = [
      { name: 'Cloud_Security_Architecture_Review_2025.pdf', mime: 'application/pdf', size: 5200000 },
      { name: 'AWS_SOC2_TypeII_Report_2025.pdf', mime: 'application/pdf', size: 8900000 },
      { name: 'Penetration_Test_Report_Cloud_Q3_2025.pdf', mime: 'application/pdf', size: 4300000 },
      { name: 'Data_Localization_Audit_ap-south-1.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', size: 890000 },
      { name: 'Customer_DPA_Template_DPDPA_v2.pdf', mime: 'application/pdf', size: 1200000 },
      { name: 'Cloud_Incident_Response_Drill_Nov2025.pdf', mime: 'application/pdf', size: 2100000 },
      { name: 'Encryption_Key_Management_Policy.pdf', mime: 'application/pdf', size: 980000 },
      { name: 'RBAC_Access_Matrix_Cloud_Services.csv', mime: 'text/csv', size: 340000 },
      { name: 'CloudTrail_Audit_Config_Screenshot.png', mime: 'image/png', size: 520000 },
      { name: 'Consent_Service_API_Documentation.pdf', mime: 'application/pdf', size: 1800000 },
      { name: 'Sub-Processor_List_Cloud_Division.pdf', mime: 'application/pdf', size: 450000 },
      { name: 'Training_Completion_Cloud_Team_2025.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', size: 210000 },
    ];

    let evidenceCount = 0;
    for (let i = 0; i < Math.min(responseMap.length, evidenceFiles.length); i++) {
      const resp = responseMap[i];
      const ev = evidenceFiles[i];
      const uploadDate = new Date('2026-01-20');
      uploadDate.setDate(uploadDate.getDate() + i * 2);

      await AuditEvidence.create({
        tenantId, auditResponseId: resp.id,
        fileName: ev.name,
        filePath: `evidence/cloud-division/${auditId}/${resp.id}/${ev.name}`,
        fileSize: ev.size,
        mimeType: ev.mime,
        version: 1,
        scanStatus: 'clean',
        permanentPath: `s3://dpdpa-evidence/cloud-division/${auditId}/${resp.id}/${ev.name}`,
        uploadedBy: resp.respondedBy,
        createdAt: uploadDate,
      }, { transaction });
      evidenceCount++;
    }
    console.log(`6. ${evidenceCount} evidence files created.`);

    // ── 7. Audit Events (timeline) ─────────────────────────────────
    const events = [
      { type: 'audit_created', desc: 'Cloud Division annual audit created', by: orgAdmin.id, date: '2025-12-15' },
      { type: 'assignee_added', desc: `${assessor.name} assigned as Lead Assessor`, by: orgAdmin.id, date: '2025-12-16' },
      { type: 'status_change', desc: 'Audit moved to In Progress', by: orgAdmin.id, date: '2025-12-20', meta: { from: 'draft', to: 'in_progress' } },
      { type: 'section_delegated', desc: `Section 1 delegated to ${assessor.name}`, by: orgAdmin.id, date: '2025-12-20' },
      { type: 'response_submitted', desc: 'Cloud infrastructure controls assessed (batch 1)', by: assessor.id, date: '2026-01-15', meta: { count: 8 } },
      { type: 'evidence_uploaded', desc: 'AWS SOC 2 Type II report uploaded', by: assessor.id, date: '2026-01-18' },
      { type: 'response_submitted', desc: 'Data protection controls assessed (batch 2)', by: orgAdmin.id, date: '2026-02-01', meta: { count: 10 } },
      { type: 'evidence_uploaded', desc: 'Penetration test report uploaded', by: assessor.id, date: '2026-02-05' },
      { type: 'response_submitted', desc: 'Remaining controls assessed', by: assessor.id, date: '2026-02-20', meta: { count: totalResponses - 18 } },
      { type: 'query_raised', desc: 'Query: Cloud marketplace age verification gap', by: assessor.id, date: '2026-02-22' },
      { type: 'review_completed', desc: 'Org Admin review of all responses completed', by: orgAdmin.id, date: '2026-03-05' },
      { type: 'remediation_created', desc: 'Remediation items created for gaps', by: orgAdmin.id, date: '2026-03-06', meta: { count: 4 } },
      { type: 'query_raised', desc: 'Query: Data localization CDN edge caches', by: assessor.id, date: '2026-03-08' },
      { type: 'status_change', desc: 'Audit moved to Under Review', by: orgAdmin.id, date: '2026-03-15', meta: { from: 'in_progress', to: 'under_review' } },
      { type: 'signoff_completed', desc: `Lead Assessor sign-off by ${assessor.name}`, by: assessor.id, date: '2026-03-20' },
      { type: 'signoff_completed', desc: `Org Admin sign-off by ${orgAdmin.name}`, by: orgAdmin.id, date: '2026-03-22' },
      { type: 'status_change', desc: 'Audit completed and closed', by: orgAdmin.id, date: '2026-03-25', meta: { from: 'under_review', to: 'completed' } },
      { type: 'comment_added', desc: 'Final summary: 82% compliance score. Cloud infrastructure well-secured. Key gap: marketplace age verification. 4 remediation items tracked.', by: orgAdmin.id, date: '2026-03-25' },
    ];

    for (const ev of events) {
      await AuditEvent.create({
        tenantId, auditId, eventType: ev.type,
        description: ev.desc,
        metadata: ev.meta || {},
        createdBy: ev.by,
        createdAt: new Date(ev.date),
      }, { transaction });
    }
    console.log(`7. ${events.length} audit timeline events created.`);

    // ── 8. Sign-offs ───────────────────────────────────────────────
    await AuditSignoff.create({
      tenantId, auditId, userId: assessor.id, role: 'lead_assessor',
      signedAt: new Date('2026-03-20T11:30:00Z'),
      ipAddress: '10.0.2.25', otpVerified: true,
    }, { transaction });
    await AuditSignoff.create({
      tenantId, auditId, userId: orgAdmin.id, role: 'org_admin',
      signedAt: new Date('2026-03-22T09:45:00Z'),
      ipAddress: '10.0.2.10', otpVerified: true,
    }, { transaction });
    console.log('8. 2 sign-offs recorded.');

    // ── 9. Queries ─────────────────────────────────────────────────
    const queryDefs = [
      {
        ref: `Q-CD-${Date.now().toString(36).slice(-4).toUpperCase()}-001`,
        subject: 'Cloud marketplace SaaS signup lacks age verification',
        desc: 'Self-service cloud marketplace signup allows any user to create an account without verifiable age check. Under DPDPA Section 9, processing of children\'s data requires verifiable parental consent. Cloud marketplace currently relies on ToS acceptance only.',
        priority: 'high', status: 'closed',
        messages: [
          { from: assessor.id, text: 'Cloud marketplace onboarding flow reviewed. Self-service signup at portal.cloud.techcorp.local has no age verification. Users only accept Terms of Service checkbox. This is insufficient under DPDPA Section 9 for any end-user who may be under 18.', date: '2026-02-22' },
          { from: orgAdmin.id, text: 'Product team confirmed: current marketplace is enterprise-only (B2B). Individual developer accounts added in Q2 2025 without age gate. Proposing: (1) add mandatory organization verification for all accounts, (2) implement DigiLocker-based age verification for individual accounts.', date: '2026-02-25' },
          { from: assessor.id, text: 'Enterprise-only accounts are lower risk but individual dev accounts need the fix. DigiLocker approach is approved by parent org DPO. What is the timeline?', date: '2026-02-27' },
          { from: orgAdmin.id, text: 'Sprint planned for April 2026. Individual account signup will require organization verification OR DigiLocker age check. Estimated completion: April 30, 2026.', date: '2026-03-02' },
          { from: orgAdmin.id, text: 'Implementation complete ahead of schedule. Age verification gate deployed to production on April 15. Closing query.', date: '2026-03-20' },
        ],
      },
      {
        ref: `Q-CD-${Date.now().toString(36).slice(-4).toUpperCase()}-002`,
        subject: 'CDN edge cache data residency assessment needed',
        desc: 'Approximately 15% of Indian customer data transits through CDN edge caches in Singapore (ap-southeast-1) and Tokyo (ap-northeast-1). Need to assess whether cached data constitutes "transfer" under DPDPA Section 16.',
        priority: 'medium', status: 'closed',
        messages: [
          { from: assessor.id, text: 'Traffic analysis shows 15% of requests from Indian customers are served from Singapore and Tokyo edge PoPs. While the origin remains in ap-south-1, cached content including API responses with personal data is temporarily stored at edge locations.', date: '2026-03-08' },
          { from: orgAdmin.id, text: 'Consulted with legal counsel. Opinion: CDN caching is transient processing, not a "transfer" under DPDPA. However, to eliminate risk, we can configure CloudFront to restrict Indian customer traffic to ap-south-1 edge locations only (Mumbai, Chennai, Hyderabad).', date: '2026-03-12' },
          { from: assessor.id, text: 'Geographic restriction approach is the safest. Please implement and provide CloudFront configuration evidence.', date: '2026-03-13' },
          { from: orgAdmin.id, text: 'CloudFront geo-restriction implemented. Indian customer traffic now routed exclusively through Indian edge locations. Configuration exported and uploaded as evidence. Legal memo also attached.', date: '2026-03-18' },
          { from: assessor.id, text: 'Verified CloudFront config. Indian-only edge routing confirmed. Closing query as resolved.', date: '2026-03-20' },
        ],
      },
      {
        ref: `Q-CD-${Date.now().toString(36).slice(-4).toUpperCase()}-003`,
        subject: 'CloudTrail log retention period insufficient',
        desc: 'AWS CloudTrail audit logs currently retained for 180 days. For DPDPA compliance evidence and potential DPB investigations, longer retention may be required.',
        priority: 'low', status: 'closed',
        messages: [
          { from: assessor.id, text: 'CloudTrail logs in S3 have a 180-day lifecycle policy. For DPDPA investigations, the Data Protection Board may request records going back further. Recommend extending to at least 3 years.', date: '2026-03-10' },
          { from: orgAdmin.id, text: 'Agreed. Updated S3 lifecycle policy: hot storage 1 year, Glacier archive for 3 additional years. Total retention: 4 years. Cost impact: ~$120/month increase.', date: '2026-03-15' },
          { from: assessor.id, text: 'Retention extension verified. Closing.', date: '2026-03-18' },
        ],
      },
    ];

    for (const qDef of queryDefs) {
      const slaDate = new Date(qDef.messages[0].date);
      slaDate.setDate(slaDate.getDate() + (qDef.priority === 'high' ? 7 : qDef.priority === 'medium' ? 14 : 30));

      const queryId = randomUUID();
      await Query.create({
        id: queryId, tenantId,
        queryRef: qDef.ref, auditId,
        controlId: controls.length > 0 ? controls[Math.floor(Math.random() * Math.min(controls.length, 10))].id : null,
        raisedBy: qDef.messages[0].from,
        subject: qDef.subject, description: qDef.desc,
        priority: qDef.priority,
        slaDeadline: slaDate,
        status: qDef.status,
        escalationLevel: 0,
        closedBy: orgAdmin.id,
        closedAt: new Date(qDef.messages[qDef.messages.length - 1].date),
        createdAt: new Date(qDef.messages[0].date),
      }, { transaction });

      for (const msg of qDef.messages) {
        await QueryMessage.create({
          tenantId, queryId, senderId: msg.from,
          message: msg.text,
          createdAt: new Date(msg.date),
        }, { transaction });
      }
    }
    console.log(`9. ${queryDefs.length} queries with ${queryDefs.reduce((s, q) => s + q.messages.length, 0)} messages.`);

    // ── 10. Remediation Items ──────────────────────────────────────
    const nonCompliant = responseMap.filter((r) => r.status === 'non_compliant');
    const partial = responseMap.filter((r) => r.status === 'partially_compliant');

    const remediations = [
      ...(nonCompliant.length > 0 ? [{
        resp: nonCompliant[0],
        action: 'Implement age verification gate for cloud marketplace individual developer accounts using DigiLocker integration',
        status: 'resolved', target: '2026-04-30',
        resolution: 'DigiLocker age verification deployed to production on April 15, 2026. All individual account signups now require verification.',
        resolvedAt: new Date('2026-04-15'),
      }] : []),
      ...(partial.length > 0 ? [{
        resp: partial[0],
        action: 'Configure CloudFront geo-restriction to route Indian customer traffic through Indian edge locations only (Mumbai, Chennai, Hyderabad)',
        status: 'resolved', target: '2026-03-31',
        resolution: 'CloudFront geo-restriction implemented. All Indian traffic routed through domestic PoPs.',
        resolvedAt: new Date('2026-03-18'),
      }] : []),
      ...(partial.length > 1 ? [{
        resp: partial[1],
        action: 'Implement real-time webhook notifications for cloud sub-processor list changes. Replace semi-annual update with event-driven notifications.',
        status: 'in_progress', target: '2026-06-30',
        resolution: null, resolvedAt: null,
      }] : []),
      ...(partial.length > 2 ? [{
        resp: partial[2],
        action: 'Extend CloudTrail log retention to 4 years (1 year hot + 3 years Glacier archive)',
        status: 'resolved', target: '2026-03-31',
        resolution: 'S3 lifecycle policy updated. CloudTrail logs now retained for 4 years total.',
        resolvedAt: new Date('2026-03-15'),
      }] : []),
    ];

    for (const rem of remediations) {
      await RemediationItem.create({
        tenantId, auditId,
        controlId: rem.resp.controlId, auditResponseId: rem.resp.id,
        actionDescription: rem.action,
        assignedTo: orgAdmin.id,
        targetDate: rem.target,
        status: rem.status,
        resolutionNotes: rem.resolution,
        resolvedAt: rem.resolvedAt,
        createdBy: assessor.id,
      }, { transaction });
    }
    console.log(`10. ${remediations.length} remediation items.`);

    // ── 11. Notifications ──────────────────────────────────────────
    await Notification.create({
      tenantId, userId: orgAdmin.id, type: 'audit_status_changed',
      title: 'Cloud Division FY 2025-26 audit completed',
      message: 'The annual DPDPA compliance audit for Cloud Division has been completed with an 82% compliance score.',
      referenceType: 'audit', referenceId: auditId, isRead: true,
    }, { transaction });
    await Notification.create({
      tenantId, userId: assessor.id, type: 'review_requested',
      title: 'All Cloud Division responses reviewed',
      message: 'Org Admin has completed review of all audit responses. All accepted.',
      referenceType: 'audit', referenceId: auditId, isRead: true,
    }, { transaction });
    console.log('11. 2 notifications created.');

    // ── 12. Audit Schedule ─────────────────────────────────────────
    await AuditSchedule.create({
      tenantId, organizationId: org.id, frameworkId: framework.id,
      frequency: 'annual',
      titleTemplate: 'TechCorp Cloud Division — DPDPA Audit {period}',
      assigneeUserIds: [assessor.id],
      isActive: true,
      nextDueDate: '2027-04-01',
      createdBy: orgAdmin.id,
    }, { transaction });
    console.log('12. Audit schedule configured.\n');
  });

  console.log('═══════════════════════════════════════════════════════════');
  console.log('  SEED COMPLETE — TechCorp Cloud Division Audit FY 2025-26');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
  console.log('  Organization:  TechCorp Cloud Division');
  console.log('  Audit:         FY 2025-26 Annual Compliance Audit (COMPLETED)');
  console.log('  Compliance:    ~82% score');
  console.log('  Sign-offs:     2 (Lead Assessor + Org Admin)');
  console.log('  Queries:       3 (all closed)');
  console.log('  Remediation:   4 items (3 resolved, 1 in-progress)');
  console.log('  Evidence:      12 files');
  console.log('');
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(() => sequelize.close());
