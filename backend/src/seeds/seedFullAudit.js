/**
 * Comprehensive previous-year audit seed for NovaTech Solutions Pvt. Ltd.
 *
 * Run: node src/seeds/seedFullAudit.js
 * (from the backend/ directory)
 *
 * Seeds a COMPLETE previous-year audit with ALL fields populated:
 * - Organization with full details
 * - 6 team members with roles
 * - Completed 2026 audit with every response answered & reviewed
 * - Evidence files, response answers, section delegates
 * - Audit sign-offs, events timeline
 * - Queries with full message threads
 * - Remediation items with resolutions
 * - Notifications, schedules, settings, branding
 *
 * Idempotent: checks for existing org before inserting.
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
import AuditSchedule from '../models/AuditSchedule.js';
import AuditSectionDelegate from '../models/AuditSectionDelegate.js';
import AuditSignoff from '../models/AuditSignoff.js';
import Query from '../models/Query.js';
import QueryMessage from '../models/QueryMessage.js';
import Notification from '../models/Notification.js';
import NotificationPreference from '../models/NotificationPreference.js';
import RemediationItem from '../models/RemediationItem.js';
import OrgAuditLog from '../models/OrgAuditLog.js';
import TenantQueryTemplate from '../models/TenantQueryTemplate.js';
import TenantSetting from '../models/TenantSetting.js';
import TenantBranding from '../models/TenantBranding.js';
import ActivityLog from '../models/ActivityLog.js';

const { randomUUID } = await import('crypto');

const ORG_NAME = 'NovaTech Solutions Pvt. Ltd.';

const IDS = {
  org: randomUUID(),
  subOrg: randomUUID(),
  admin: null,
  dpo: randomUUID(),
  ciso: randomUUID(),
  leadAssessor: randomUUID(),
  assessor1: randomUUID(),
  assessor2: randomUUID(),
  executive: randomUUID(),
  audit: randomUUID(),
  framework: null,
};

async function seed() {
  await sequelize.authenticate();
  console.log('Connected to database.\n');

  const existingOrg = await Organization.findOne({ where: { name: ORG_NAME } });
  if (existingOrg) {
    console.log(`"${ORG_NAME}" already exists. Skipping.`);
    return;
  }

  const admin = await User.findOne({ where: { email: 'admin@dpdpa.local' } });
  if (!admin) {
    console.error('Platform admin not found. Run seedPlatformAdmin.js first.');
    process.exit(1);
  }
  IDS.admin = admin.id;

  let framework = await Framework.findOne({ where: { status: 'published' } });
  if (!framework) {
    console.error('No published framework found. Run seedSampleData.js or seed the DPDPA framework first.');
    process.exit(1);
  }
  IDS.framework = framework.id;

  const sections = await FrameworkSection.findAll({
    where: { frameworkId: IDS.framework },
    order: [['displayOrder', 'ASC']],
  });
  const controls = await FrameworkControl.findAll({
    where: { sectionId: sections.map((s) => s.id) },
    order: [['displayOrder', 'ASC']],
  });
  const questions = await ControlQuestion.findAll({
    where: { controlId: controls.map((c) => c.id) },
  });

  console.log(`Framework: "${framework.name}" — ${sections.length} sections, ${controls.length} controls, ${questions.length} questions.\n`);

  // ─── 1. Users ───────────────────────────────────────────────────────
  console.log('1. Creating users...');
  async function findOrMakeUser(id, email, name, phone) {
    const [user] = await User.findOrCreate({
      where: { email },
      defaults: { id, name, phone, status: 'active', isPlatformAdmin: false },
    });
    return user;
  }
  const users = {
    dpo: await findOrMakeUser(IDS.dpo, 'meera.iyer@novatech.local', 'Dr. Meera Iyer', '+919845012345'),
    ciso: await findOrMakeUser(IDS.ciso, 'arjun.reddy@novatech.local', 'Arjun Reddy', '+919845067890'),
    leadAssessor: await findOrMakeUser(IDS.leadAssessor, 'kavita.joshi@novatech.local', 'Kavita Joshi', '+919845054321'),
    assessor1: await findOrMakeUser(IDS.assessor1, 'rohan.patel@novatech.local', 'Rohan Patel', '+919845098765'),
    assessor2: await findOrMakeUser(IDS.assessor2, 'sneha.das@novatech.local', 'Sneha Das', '+919845043210'),
    executive: await findOrMakeUser(IDS.executive, 'rahul.verma@novatech.local', 'Rahul Verma', '+919845076543'),
  };
  IDS.dpo = users.dpo.id;
  IDS.ciso = users.ciso.id;
  IDS.leadAssessor = users.leadAssessor.id;
  IDS.assessor1 = users.assessor1.id;
  IDS.assessor2 = users.assessor2.id;
  IDS.executive = users.executive.id;
  console.log('   6 users ready.');

  // ─── 2. Organization ───────────────────────────────────────────────
  console.log('2. Creating organization...');
  await Organization.create({
    id: IDS.org, tenantId: IDS.org,
    name: ORG_NAME,
    industry: 'Information Technology',
    size: 'large',
    cin: 'U72200KA2019PTC098765',
    gstin: '29NOVATK1234F1Z8',
    isSdf: true,
    sdfEffectiveDate: '2026-01-15',
    primaryContactName: 'Dr. Meera Iyer',
    primaryContactEmail: 'meera@novatech.local',
    primaryContactPhone: '+919845012345',
    addressLine1: 'Tower B, 5th Floor, Manyata Embassy Business Park',
    addressLine2: 'Nagavara, Outer Ring Road',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560045',
    status: 'active',
  });

  await Organization.create({
    id: IDS.subOrg, tenantId: IDS.org,
    name: 'NovaTech AI Labs',
    industry: 'Artificial Intelligence',
    size: 'small',
    parentOrgId: IDS.org,
    primaryContactName: 'Arjun Reddy',
    primaryContactEmail: 'arjun@novatech.local',
    addressLine1: 'Tower C, 2nd Floor, Manyata Embassy Business Park',
    city: 'Bengaluru', state: 'Karnataka', pincode: '560045',
    status: 'active',
  });
  console.log('   Created 1 root org + 1 sub-org.');

  // ─── 3. Memberships ────────────────────────────────────────────────
  console.log('3. Creating memberships...');
  await Promise.all([
    UserMembership.findOrCreate({ where: { userId: IDS.dpo, organizationId: IDS.org }, defaults: { role: 'org_admin' } }),
    UserMembership.findOrCreate({ where: { userId: IDS.ciso, organizationId: IDS.org }, defaults: { role: 'org_admin' } }),
    UserMembership.findOrCreate({ where: { userId: IDS.leadAssessor, organizationId: IDS.org }, defaults: { role: 'assessment_executive' } }),
    UserMembership.findOrCreate({ where: { userId: IDS.assessor1, organizationId: IDS.org }, defaults: { role: 'assessment_executive' } }),
    UserMembership.findOrCreate({ where: { userId: IDS.assessor2, organizationId: IDS.org }, defaults: { role: 'assessment_executive' } }),
    UserMembership.findOrCreate({ where: { userId: IDS.executive, organizationId: IDS.org }, defaults: { role: 'org_executive_rw' } }),
    UserMembership.findOrCreate({ where: { userId: IDS.admin, organizationId: IDS.org }, defaults: { role: 'org_admin' } }),
    UserMembership.findOrCreate({ where: { userId: IDS.ciso, organizationId: IDS.subOrg }, defaults: { role: 'org_admin' } }),
    UserMembership.findOrCreate({ where: { userId: IDS.assessor2, organizationId: IDS.subOrg }, defaults: { role: 'assessment_executive' } }),
  ]);
  console.log('   Created 9 memberships.');

  // ─── 4. Tenant-scoped data ─────────────────────────────────────────
  console.log('4. Seeding tenant-scoped audit data...');
  await withTenantTransaction(IDS.org, async (transaction) => {
    // ── 4a. Completed Previous-Year Audit ──────────────────────────
    const audit = await Audit.create({
      id: IDS.audit, tenantId: IDS.org,
      organizationId: IDS.org,
      frameworkId: IDS.framework,
      title: 'NovaTech DPDPA Annual Compliance Audit — FY 2025-26',
      description: 'Comprehensive annual compliance assessment under the Digital Personal Data Protection Act, 2023 and DPDP Rules, 2025. Covers all data processing activities, consent mechanisms, data principal rights, cross-border transfers, and breach notification readiness for NovaTech Solutions and its AI Labs subsidiary.',
      auditPeriodStart: '2025-04-01',
      auditPeriodEnd: '2026-03-31',
      includesSdf: true,
      status: 'completed',
      previousStatus: 'under_review',
      createdBy: IDS.dpo,
    }, { transaction });
    console.log('   Audit created: completed FY 2025-26.');

    // ── 4b. Assignees ──────────────────────────────────────────────
    await AuditAssignee.create({ tenantId: IDS.org, auditId: IDS.audit, userId: IDS.leadAssessor, role: 'lead_assessor' }, { transaction });
    await AuditAssignee.create({ tenantId: IDS.org, auditId: IDS.audit, userId: IDS.assessor1, role: 'assessor' }, { transaction });
    await AuditAssignee.create({ tenantId: IDS.org, auditId: IDS.audit, userId: IDS.assessor2, role: 'assessor' }, { transaction });
    await AuditAssignee.create({ tenantId: IDS.org, auditId: IDS.audit, userId: IDS.dpo, role: 'assessor' }, { transaction });
    console.log('   4 audit assignees added.');

    // ── 4c. Section Delegates ──────────────────────────────────────
    for (let i = 0; i < Math.min(sections.length, 4); i++) {
      const userId = [IDS.leadAssessor, IDS.assessor1, IDS.assessor2, IDS.executive][i];
      await AuditSectionDelegate.create({
        tenantId: IDS.org, auditId: IDS.audit,
        sectionId: sections[i].id, userId, createdBy: IDS.dpo,
      }, { transaction });
    }
    console.log(`   ${Math.min(sections.length, 4)} section delegates assigned.`);

    // ── 4d. Responses — ALL controls answered & reviewed ───────────
    const responseMap = [];
    const complianceDistribution = {
      compliant: 0.55,
      partially_compliant: 0.25,
      non_compliant: 0.10,
      not_applicable: 0.10,
    };

    const detailedNotes = {
      compliant: [
        'Organization has implemented comprehensive consent management with granular opt-in controls. Verified through system demonstration and documentation review.',
        'Data processing records are maintained in electronic format with automated updates. Retention schedules aligned with DPDPA requirements. Verified through ROPA review.',
        'Privacy notices are displayed at all data collection points. Notices are clear, concise, and in both English and Hindi. Verified through website and app review.',
        'Technical and organizational security measures are in place including encryption at rest (AES-256), in transit (TLS 1.3), access controls, and audit logging.',
        'Data principal rights mechanism is functional. Requests are tracked through a dedicated portal with SLA monitoring. Response time averages 12 days against 30-day requirement.',
        'Breach notification procedure is documented and tested. Tabletop exercise conducted in Oct 2025 with mean notification time of 48 hours to DPB.',
        'Data Protection Impact Assessments conducted for all high-risk processing. DPIA register maintained with 12 assessments completed in the audit period.',
        'Grievance redressal mechanism is established with a designated nodal officer. Average resolution time is 18 days against 30-day requirement.',
      ],
      partially_compliant: [
        'Consent withdrawal mechanism exists but does not propagate to all downstream systems within the required timeframe. Action: integrate consent event bus across microservices.',
        'Data retention policy is documented but automated purge jobs cover only 60% of data stores. Legacy databases require manual cleanup. Remediation in progress.',
        'Cross-border transfer assessment framework exists but standard contractual clauses need updating to incorporate DPDPA-specific requirements.',
        'Employee awareness training was conducted but only reached 72% of staff. Need to extend to contractors and third-party personnel.',
      ],
      non_compliant: [
        'Children\'s data processing lacks verifiable parental consent mechanism as required under Section 9 of DPDPA. Current age-gate is self-declaration only. Critical gap identified.',
        'Data Processing Agreement with 3 out of 18 third-party processors does not include mandatory clauses on breach notification and data localization.',
      ],
      not_applicable: [
        'Organization does not process biometric data, so biometric-specific controls are not applicable.',
        'Organization does not operate a social media platform intermediary, so intermediary-specific obligations do not apply.',
      ],
    };

    let totalResponses = 0;
    for (const control of controls) {
      const rand = Math.random();
      let status, reviewStatus;
      if (rand < 0.55) {
        status = 'compliant';
        reviewStatus = 'accepted';
      } else if (rand < 0.80) {
        status = 'partially_compliant';
        reviewStatus = 'accepted';
      } else if (rand < 0.90) {
        status = 'non_compliant';
        reviewStatus = 'accepted';
      } else {
        status = 'not_applicable';
        reviewStatus = 'accepted';
      }

      const notePool = detailedNotes[status];
      const notes = notePool[totalResponses % notePool.length];

      const respondedBy = [IDS.leadAssessor, IDS.assessor1, IDS.assessor2][totalResponses % 3];
      const respondedDate = new Date('2026-02-01');
      respondedDate.setDate(respondedDate.getDate() + (totalResponses * 2));

      const reviewedDate = new Date(respondedDate);
      reviewedDate.setDate(reviewedDate.getDate() + 3);

      const responseId = randomUUID();
      await AuditResponse.create({
        id: responseId, tenantId: IDS.org, auditId: IDS.audit,
        controlId: control.id,
        status,
        notes,
        respondedBy,
        reviewedBy: IDS.dpo,
        reviewStatus,
        reviewNotes: status === 'non_compliant'
          ? 'Confirmed non-compliance. Remediation item created with 90-day target.'
          : status === 'partially_compliant'
            ? 'Partially addressed. Remediation plan approved, tracking in progress.'
            : null,
        isLocked: true,
        lockedAt: reviewedDate,
        createdAt: respondedDate,
        updatedAt: reviewedDate,
      }, { transaction });

      responseMap.push({ id: responseId, controlId: control.id, status, respondedBy });
      totalResponses++;
    }
    console.log(`   ${totalResponses} audit responses created (all controls covered).`);

    // ── 4e. Response Answers ───────────────────────────────────────
    let answerCount = 0;
    const questionsByControl = {};
    for (const q of questions) {
      if (!questionsByControl[q.controlId]) questionsByControl[q.controlId] = [];
      questionsByControl[q.controlId].push(q);
    }

    const yesNoAnswers = ['Yes', 'No', 'Partially'];
    const textAnswers = [
      'Implemented through automated policy engine with quarterly review cycle.',
      'Documentation maintained in GRC platform with version control. Last updated December 2025.',
      'Process defined in SOP-DP-014 Rev 3. Annual training completed for all data handlers.',
      'Technical controls validated through penetration testing conducted by CERT-empanelled agency in Q3 2025.',
      'Regular monitoring through SIEM dashboard. Anomaly detection alerts configured with 15-minute SLA.',
      'Third-party audit conducted by Ernst & Young in November 2025. Report reference: EY/DPDPA/2025/NovaTech.',
      'Board-level reporting established. Quarterly DPO report presented to Audit Committee.',
      'Incident response drill conducted on 15 October 2025. Mean time to detect: 4 hours. Mean time to notify: 48 hours.',
    ];

    for (const resp of responseMap) {
      const relatedQuestions = questionsByControl[resp.controlId] || [];
      for (const q of relatedQuestions) {
        let answerText, answerJson;
        if (q.fieldType === 'yes_no') {
          answerText = resp.status === 'compliant' ? 'Yes'
            : resp.status === 'non_compliant' ? 'No' : 'Partially';
          answerJson = null;
        } else if (q.fieldType === 'multi_choice') {
          answerText = null;
          answerJson = { selected: resp.status === 'compliant' ? 'Fully implemented' : 'Partially implemented' };
        } else {
          answerText = textAnswers[answerCount % textAnswers.length];
          answerJson = null;
        }

        await AuditResponseAnswer.create({
          tenantId: IDS.org, auditResponseId: resp.id, questionId: q.id,
          answerText, answerJson,
        }, { transaction });
        answerCount++;
      }
    }
    console.log(`   ${answerCount} response answers created.`);

    // ── 4f. Evidence Files (simulated paths) ───────────────────────
    let evidenceCount = 0;
    const evidenceTypes = [
      { name: 'Consent_Management_Policy_v3.pdf', mime: 'application/pdf', size: 2450000 },
      { name: 'ROPA_Register_2025-26.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', size: 1850000 },
      { name: 'Privacy_Notice_Screenshot.png', mime: 'image/png', size: 485000 },
      { name: 'Encryption_Configuration_Audit.pdf', mime: 'application/pdf', size: 3200000 },
      { name: 'Penetration_Test_Report_Q3_2025.pdf', mime: 'application/pdf', size: 8750000 },
      { name: 'DPO_Appointment_Letter.pdf', mime: 'application/pdf', size: 320000 },
      { name: 'Training_Completion_Report.csv', mime: 'text/csv', size: 124000 },
      { name: 'Breach_Response_Drill_Report_Oct2025.pdf', mime: 'application/pdf', size: 1560000 },
      { name: 'DPIA_Register_Complete.pdf', mime: 'application/pdf', size: 4200000 },
      { name: 'Third_Party_Processor_Agreements.pdf', mime: 'application/pdf', size: 6300000 },
      { name: 'SCC_Templates_Executed.pdf', mime: 'application/pdf', size: 2100000 },
      { name: 'Data_Subject_Rights_Portal_Demo.png', mime: 'image/png', size: 892000 },
      { name: 'Grievance_Resolution_Log_2025.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', size: 340000 },
      { name: 'Board_Audit_Committee_Minutes.pdf', mime: 'application/pdf', size: 1100000 },
      { name: 'Data_Retention_Schedule_v2.pdf', mime: 'application/pdf', size: 750000 },
      { name: 'Cross_Border_Transfer_Impact_Assessment.pdf', mime: 'application/pdf', size: 2800000 },
    ];

    for (let i = 0; i < Math.min(responseMap.length, evidenceTypes.length); i++) {
      const resp = responseMap[i];
      const ev = evidenceTypes[i % evidenceTypes.length];
      const uploadDate = new Date('2026-02-10');
      uploadDate.setDate(uploadDate.getDate() + i);

      await AuditEvidence.create({
        tenantId: IDS.org,
        auditResponseId: resp.id,
        fileName: ev.name,
        filePath: `evidence/novatech/${IDS.audit}/${resp.id}/${ev.name}`,
        fileSize: ev.size,
        mimeType: ev.mime,
        version: 1,
        scanStatus: 'clean',
        permanentPath: `s3://dpdpa-evidence/novatech/${IDS.audit}/${resp.id}/${ev.name}`,
        uploadedBy: resp.respondedBy,
        createdAt: uploadDate,
      }, { transaction });
      evidenceCount++;
    }

    // Add versioned evidence (v2 of first document)
    const v1Evidence = await AuditEvidence.findOne({
      where: { auditResponseId: responseMap[0].id, tenantId: IDS.org },
      transaction,
    });
    if (v1Evidence) {
      await AuditEvidence.create({
        tenantId: IDS.org,
        auditResponseId: responseMap[0].id,
        fileName: 'Consent_Management_Policy_v4_FINAL.pdf',
        filePath: `evidence/novatech/${IDS.audit}/${responseMap[0].id}/Consent_Management_Policy_v4_FINAL.pdf`,
        fileSize: 2680000,
        mimeType: 'application/pdf',
        version: 2,
        previousVersionId: v1Evidence.id,
        scanStatus: 'clean',
        permanentPath: `s3://dpdpa-evidence/novatech/${IDS.audit}/${responseMap[0].id}/Consent_Management_Policy_v4_FINAL.pdf`,
        uploadedBy: IDS.leadAssessor,
        createdAt: new Date('2026-03-01'),
      }, { transaction });
      evidenceCount++;
    }
    console.log(`   ${evidenceCount} evidence files created (incl. 1 versioned).`);

    // ── 4g. Audit Events (full timeline) ──────────────────────────
    const events = [
      { type: 'audit_created', desc: 'Audit created by DPO Dr. Meera Iyer', by: IDS.dpo, date: '2026-01-15', meta: { title: audit.title } },
      { type: 'assignee_added', desc: 'Kavita Joshi assigned as Lead Assessor', by: IDS.dpo, date: '2026-01-16', meta: { userId: IDS.leadAssessor, role: 'lead_assessor' } },
      { type: 'assignee_added', desc: 'Rohan Patel assigned as Assessor', by: IDS.dpo, date: '2026-01-16', meta: { userId: IDS.assessor1, role: 'assessor' } },
      { type: 'assignee_added', desc: 'Sneha Das assigned as Assessor', by: IDS.dpo, date: '2026-01-16', meta: { userId: IDS.assessor2, role: 'assessor' } },
      { type: 'status_change', desc: 'Audit moved from Draft to In Progress', by: IDS.dpo, date: '2026-01-20', meta: { from: 'draft', to: 'in_progress' } },
      { type: 'section_delegated', desc: 'Section 1 delegated to Kavita Joshi', by: IDS.dpo, date: '2026-01-20', meta: { sectionName: sections[0]?.title } },
      { type: 'response_submitted', desc: 'First batch of 5 responses submitted', by: IDS.leadAssessor, date: '2026-02-05', meta: { count: 5 } },
      { type: 'evidence_uploaded', desc: 'Consent Management Policy v3 uploaded', by: IDS.leadAssessor, date: '2026-02-10', meta: { fileName: 'Consent_Management_Policy_v3.pdf' } },
      { type: 'response_submitted', desc: 'Second batch of 8 responses submitted', by: IDS.assessor1, date: '2026-02-15', meta: { count: 8 } },
      { type: 'evidence_uploaded', desc: 'Penetration Test Report uploaded', by: IDS.assessor1, date: '2026-02-18', meta: { fileName: 'Penetration_Test_Report_Q3_2025.pdf' } },
      { type: 'response_submitted', desc: 'Remaining responses submitted', by: IDS.assessor2, date: '2026-02-25', meta: { count: totalResponses - 13 } },
      { type: 'review_completed', desc: 'DPO review of Section 1 completed — all accepted', by: IDS.dpo, date: '2026-03-01', meta: { section: 1, accepted: true } },
      { type: 'query_raised', desc: 'Query raised: Children data consent gap', by: IDS.leadAssessor, date: '2026-03-02', meta: { priority: 'high' } },
      { type: 'review_completed', desc: 'DPO review of all remaining sections completed', by: IDS.dpo, date: '2026-03-10', meta: { sections: 'all' } },
      { type: 'remediation_created', desc: 'Remediation items created for non-compliant controls', by: IDS.dpo, date: '2026-03-11', meta: { count: 2 } },
      { type: 'evidence_uploaded', desc: 'Updated Consent Management Policy v4 uploaded', by: IDS.leadAssessor, date: '2026-03-15', meta: { fileName: 'Consent_Management_Policy_v4_FINAL.pdf', version: 2 } },
      { type: 'status_change', desc: 'Audit moved to Under Review', by: IDS.dpo, date: '2026-03-18', meta: { from: 'in_progress', to: 'under_review' } },
      { type: 'signoff_completed', desc: 'Lead Assessor sign-off received', by: IDS.leadAssessor, date: '2026-03-20', meta: { role: 'lead_assessor' } },
      { type: 'signoff_completed', desc: 'DPO sign-off received', by: IDS.dpo, date: '2026-03-22', meta: { role: 'org_admin' } },
      { type: 'signoff_completed', desc: 'CISO sign-off received', by: IDS.ciso, date: '2026-03-23', meta: { role: 'org_admin' } },
      { type: 'status_change', desc: 'Audit completed and closed', by: IDS.dpo, date: '2026-03-25', meta: { from: 'under_review', to: 'completed' } },
      { type: 'comment_added', desc: 'Final audit summary: Overall compliance score 78%. Two critical remediation items created for children data consent and third-party DPAs.', by: IDS.dpo, date: '2026-03-25', meta: { type: 'summary' } },
    ];

    for (const ev of events) {
      await AuditEvent.create({
        tenantId: IDS.org, auditId: IDS.audit,
        eventType: ev.type, description: ev.desc,
        metadata: ev.meta, createdBy: ev.by,
        createdAt: new Date(ev.date),
      }, { transaction });
    }
    console.log(`   ${events.length} audit events in timeline.`);

    // ── 4h. Sign-offs ─────────────────────────────────────────────
    await AuditSignoff.create({
      tenantId: IDS.org, auditId: IDS.audit,
      userId: IDS.leadAssessor, role: 'lead_assessor',
      signedAt: new Date('2026-03-20T14:30:00Z'),
      ipAddress: '10.0.1.52', otpVerified: true,
    }, { transaction });
    await AuditSignoff.create({
      tenantId: IDS.org, auditId: IDS.audit,
      userId: IDS.dpo, role: 'org_admin',
      signedAt: new Date('2026-03-22T10:15:00Z'),
      ipAddress: '10.0.1.10', otpVerified: true,
    }, { transaction });
    await AuditSignoff.create({
      tenantId: IDS.org, auditId: IDS.audit,
      userId: IDS.ciso, role: 'org_admin',
      signedAt: new Date('2026-03-23T16:45:00Z'),
      ipAddress: '10.0.1.15', otpVerified: true,
    }, { transaction });
    console.log('   3 sign-offs recorded.');

    // ── 4i. Queries with full message threads ─────────────────────
    const queryDefs = [
      {
        ref: 'Q-20260302-001', subject: 'Verifiable parental consent mechanism for children\'s data',
        desc: 'Section 9 of DPDPA requires verifiable parental consent for processing children\'s data. Current implementation uses only self-declaration age gate which is insufficient. Need documented plan for implementing age-appropriate verification mechanism.',
        priority: 'high', status: 'closed', escalation: 1,
        controlIdx: Math.min(4, controls.length - 1),
        messages: [
          { from: IDS.leadAssessor, text: 'During assessment of control related to children\'s data, we found the current age verification relies on self-declaration checkboxes. Under DPDPA Section 9, this does not constitute verifiable parental consent. Please provide your remediation plan.', date: '2026-03-02' },
          { from: IDS.executive, text: 'Acknowledged. The product team is evaluating three approaches: (1) Aadhaar-based verification through DigiLocker, (2) Credit card verification, (3) Video-based parental verification. We expect to finalize the approach by March 20.', date: '2026-03-04' },
          { from: IDS.leadAssessor, text: 'Thank you. Please also consider the Data Protection Board\'s advisory on children\'s consent published in January 2026. The DigiLocker approach appears most aligned with the advisory guidance.', date: '2026-03-05' },
          { from: IDS.ciso, text: 'We have finalized the DigiLocker integration approach. Development sprint starting March 15. Target completion: April 30. Budget approved by CTO. Sharing the detailed implementation plan.', date: '2026-03-12' },
          { from: IDS.dpo, text: 'Plan reviewed and approved. Closing this query. Remediation item will track the implementation progress.', date: '2026-03-15' },
        ],
      },
      {
        ref: 'Q-20260305-002', subject: 'Third-party Data Processing Agreements update required',
        desc: 'Three of eighteen data processors do not have updated DPAs incorporating DPDPA-mandated clauses. Specifically: CloudMetrics Analytics (USA), DataSync Pro (Singapore), and ReportGen Services (UAE).',
        priority: 'medium', status: 'closed', escalation: 0,
        controlIdx: Math.min(8, controls.length - 1),
        messages: [
          { from: IDS.assessor1, text: 'Review of third-party agreements revealed that three processors still operate under pre-DPDPA contracts. Missing clauses: breach notification within 72 hours, data localization for Indian citizens\' data, and right to audit.', date: '2026-03-05' },
          { from: IDS.executive, text: 'Legal team has drafted updated DPA templates. CloudMetrics has already returned the signed amendment. DataSync Pro negotiations are ongoing — they are pushing back on the audit clause. ReportGen Services meeting scheduled for March 15.', date: '2026-03-08' },
          { from: IDS.assessor1, text: 'Note: DataSync Pro processes payment transaction metadata which falls under sensitive personal data. The audit clause is non-negotiable per our assessment.', date: '2026-03-09' },
          { from: IDS.executive, text: 'All three DPAs now signed and filed. DataSync Pro accepted audit clause with 30-day notice period. Documentation uploaded to evidence folder.', date: '2026-03-22' },
          { from: IDS.dpo, text: 'Verified all three updated DPAs. Closing query as resolved.', date: '2026-03-23' },
        ],
      },
      {
        ref: 'Q-20260308-003', subject: 'Consent withdrawal propagation delay across microservices',
        desc: 'When a data principal withdraws consent via the privacy portal, the withdrawal event takes up to 4 hours to propagate to all downstream processing services. DPDPA requires "without undue delay".',
        priority: 'medium', status: 'closed', escalation: 0,
        controlIdx: Math.min(2, controls.length - 1),
        messages: [
          { from: IDS.assessor2, text: 'Testing revealed consent withdrawal events are propagated via a batch job running every 4 hours. The recommendation service, analytics pipeline, and marketing automation system all continue processing during this window.', date: '2026-03-08' },
          { from: IDS.ciso, text: 'Engineering team has designed an event-driven consent propagation using Apache Kafka. The consent event will be published to a dedicated topic and consumed by all services in near real-time (target: < 5 minutes).', date: '2026-03-10' },
          { from: IDS.assessor2, text: 'The proposed architecture looks sound. When will implementation be complete?', date: '2026-03-11' },
          { from: IDS.ciso, text: 'Sprint planning done. Kafka consent topic deployed. Three services migrated. Remaining services by April 15. Current propagation delay already reduced to 30 minutes.', date: '2026-03-20' },
          { from: IDS.dpo, text: 'Interim improvement to 30 minutes is acceptable. Marking as resolved with remediation to track full completion.', date: '2026-03-21' },
        ],
      },
      {
        ref: 'Q-20260310-004', subject: 'Employee data protection awareness training coverage gap',
        desc: 'Mandatory DPDPA awareness training reached only 72% of staff. Contractors and third-party on-site personnel were not included.',
        priority: 'low', status: 'closed', escalation: 0,
        controlIdx: Math.min(12, controls.length - 1),
        messages: [
          { from: IDS.assessor1, text: 'Training records show 1,440 of 2,000 employees completed the mandatory DPDPA module. No records found for 350 contractors. HR confirmed third-party personnel were not included in the training program.', date: '2026-03-10' },
          { from: IDS.executive, text: 'HR has expanded the training mandate to include all contractors with system access. Training sessions scheduled for April 2026 batch. Updated policy document attached.', date: '2026-03-14' },
          { from: IDS.dpo, text: 'Accepted. Training gap is a low-risk item but must be closed before H2 audit. Closing query.', date: '2026-03-16' },
        ],
      },
      {
        ref: 'Q-20260312-005', subject: 'Cross-border data transfer to non-notified jurisdiction',
        desc: 'Backup data replication to AWS us-east-1 (Virginia, USA). USA is not yet on the list of notified countries under DPDPA Section 16(1). Need assessment of legal basis.',
        priority: 'high', status: 'closed', escalation: 0,
        controlIdx: Math.min(6, controls.length - 1),
        messages: [
          { from: IDS.leadAssessor, text: 'Infrastructure review shows nightly database backups replicate to AWS us-east-1. Disaster recovery failover also configured to us-west-2. Neither region is in a jurisdiction notified by the Central Government under Section 16(1).', date: '2026-03-12' },
          { from: IDS.ciso, text: 'We have reviewed the situation with external counsel (Cyril Amarchand Mangaldas). Legal opinion attached. Two options: (1) Move backups to AWS Mumbai (ap-south-1) exclusively, or (2) Rely on standard contractual clauses pending government notification. Recommending option 1 as the lower-risk path.', date: '2026-03-15' },
          { from: IDS.dpo, text: 'Agreeing with option 1. Please initiate migration of backup infrastructure to ap-south-1 and ap-south-2 (Hyderabad).', date: '2026-03-16' },
          { from: IDS.ciso, text: 'Migration complete. All backups now replicate to ap-south-1 (primary) and ap-south-2 (DR). US regions removed from replication. Config change verified by DevOps. CloudTrail logs attached as evidence.', date: '2026-03-24' },
          { from: IDS.leadAssessor, text: 'Verified the AWS configuration change. Cross-border transfer risk mitigated. Closing query.', date: '2026-03-25' },
        ],
      },
    ];

    for (const qDef of queryDefs) {
      const slaDate = new Date(qDef.messages[0].date);
      slaDate.setDate(slaDate.getDate() + (qDef.priority === 'high' ? 7 : qDef.priority === 'medium' ? 14 : 30));

      const queryId = randomUUID();
      await Query.create({
        id: queryId, tenantId: IDS.org,
        queryRef: qDef.ref, auditId: IDS.audit,
        controlId: controls[qDef.controlIdx]?.id || null,
        raisedBy: qDef.messages[0].from,
        subject: qDef.subject, description: qDef.desc,
        priority: qDef.priority,
        slaDeadline: slaDate,
        status: qDef.status,
        escalationLevel: qDef.escalation,
        closedBy: IDS.dpo,
        closedAt: new Date(qDef.messages[qDef.messages.length - 1].date),
        createdAt: new Date(qDef.messages[0].date),
      }, { transaction });

      for (const msg of qDef.messages) {
        await QueryMessage.create({
          tenantId: IDS.org, queryId, senderId: msg.from,
          message: msg.text,
          createdAt: new Date(msg.date),
        }, { transaction });
      }
    }
    console.log(`   ${queryDefs.length} queries with ${queryDefs.reduce((s, q) => s + q.messages.length, 0)} messages.`);

    // ── 4j. Remediation Items ─────────────────────────────────────
    const nonCompliantResponses = responseMap.filter((r) => r.status === 'non_compliant');
    const partiallyCompliantResponses = responseMap.filter((r) => r.status === 'partially_compliant');

    const remediations = [
      ...nonCompliantResponses.map((r, i) => ({
        resp: r,
        action: i === 0
          ? 'Implement verifiable parental consent mechanism using DigiLocker integration for all children\'s data processing touchpoints'
          : 'Update all third-party Data Processing Agreements to include DPDPA-mandated clauses (breach notification, data localization, right to audit)',
        status: i === 0 ? 'in_progress' : 'resolved',
        target: i === 0 ? '2026-06-30' : '2026-04-15',
        resolution: i === 1 ? 'All 18 DPAs updated and executed. Legal team verified compliance.' : null,
        resolvedAt: i === 1 ? new Date('2026-04-10') : null,
      })),
      ...partiallyCompliantResponses.slice(0, 3).map((r, i) => ({
        resp: r,
        action: [
          'Implement Kafka-based event-driven consent withdrawal propagation to achieve < 5 minute latency across all microservices',
          'Extend automated data retention purge jobs to cover remaining 40% of data stores including legacy databases',
          'Complete DPDPA awareness training for all contractors and third-party on-site personnel',
        ][i],
        status: ['in_progress', 'open', 'resolved'][i],
        target: ['2026-05-15', '2026-07-31', '2026-04-30'][i],
        resolution: i === 2 ? 'Training completed for 350 contractors in April 2026 batch. 100% coverage achieved.' : null,
        resolvedAt: i === 2 ? new Date('2026-04-28') : null,
      })),
    ];

    for (const rem of remediations) {
      await RemediationItem.create({
        tenantId: IDS.org, auditId: IDS.audit,
        controlId: rem.resp.controlId, auditResponseId: rem.resp.id,
        actionDescription: rem.action,
        assignedTo: IDS.executive,
        targetDate: rem.target,
        status: rem.status,
        resolutionNotes: rem.resolution,
        resolvedAt: rem.resolvedAt,
        createdBy: IDS.dpo,
      }, { transaction });
    }
    console.log(`   ${remediations.length} remediation items.`);

    // ── 4k. Audit Schedule ────────────────────────────────────────
    await AuditSchedule.create({
      tenantId: IDS.org, organizationId: IDS.org, frameworkId: IDS.framework,
      frequency: 'annual',
      titleTemplate: 'NovaTech DPDPA Annual Compliance Audit — FY {period}',
      assigneeUserIds: [IDS.leadAssessor, IDS.assessor1],
      isActive: true,
      nextDueDate: '2027-04-01',
      createdBy: IDS.dpo,
    }, { transaction });
    console.log('   1 audit schedule configured.');

    // ── 4l. Notifications ─────────────────────────────────────────
    const notifs = [
      { userId: IDS.dpo, type: 'audit_status_changed', title: 'Audit completed: FY 2025-26', msg: 'The annual DPDPA compliance audit has been completed with a score of 78%.', refType: 'audit', refId: IDS.audit, read: true },
      { userId: IDS.dpo, type: 'query_raised', title: '5 queries raised during audit', msg: 'All queries have been addressed and closed during the audit period.', refType: 'audit', refId: IDS.audit, read: true },
      { userId: IDS.leadAssessor, type: 'review_requested', title: 'All responses reviewed by DPO', msg: 'DPO has completed review of all audit responses. All accepted.', refType: 'audit', refId: IDS.audit, read: true },
      { userId: IDS.executive, type: 'sla_warning', title: '2 remediation items pending', msg: 'You have 2 remediation items in progress. Target dates approaching.', refType: 'audit', refId: IDS.audit, read: false },
      { userId: IDS.ciso, type: 'audit_status_changed', title: 'Sign-off request for FY 2025-26 audit', msg: 'Your sign-off is required to complete the annual audit.', refType: 'audit', refId: IDS.audit, read: true },
    ];
    for (const n of notifs) {
      await Notification.create({
        tenantId: IDS.org, userId: n.userId, type: n.type,
        title: n.title, message: n.msg,
        referenceType: n.refType, referenceId: n.refId,
        isRead: n.read,
      }, { transaction });
    }
    console.log('   5 notifications created.');

    // ── 4m. Tenant Settings ───────────────────────────────────────
    const settings = [
      { key: 'audit.autoAssignDpo', value: { enabled: true, dpoUserId: IDS.dpo }, desc: 'Auto-assign DPO to new audits' },
      { key: 'audit.requireSignoff', value: { enabled: true, roles: ['org_admin', 'lead_assessor'], minSignoffs: 2 }, desc: 'Require dual sign-off' },
      { key: 'audit.sdfInclusionDefault', value: { enabled: true }, desc: 'Include SDF controls by default' },
      { key: 'notifications.slaWarningDays', value: { days: 5 }, desc: 'SLA warning threshold' },
      { key: 'notifications.digestFrequency', value: { frequency: 'daily', time: '09:00' }, desc: 'Notification digest time' },
      { key: 'evidence.maxFileSize', value: { bytes: 10485760 }, desc: 'Max evidence file size (10MB)' },
      { key: 'evidence.allowedMimeTypes', value: { types: ['application/pdf', 'image/png', 'image/jpeg', 'text/csv', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'] }, desc: 'Allowed evidence MIME types' },
      { key: 'reporting.complianceThreshold', value: { green: 80, amber: 60 }, desc: 'Compliance score thresholds' },
    ];
    for (const s of settings) {
      await TenantSetting.create({
        tenantId: IDS.org, settingKey: s.key, settingValue: s.value, updatedBy: IDS.dpo,
      }, { transaction });
    }
    console.log('   8 tenant settings configured.');

    // ── 4n. Tenant Branding ───────────────────────────────────────
    await TenantBranding.create({
      tenantId: IDS.org,
      primaryColor: '#1E3A5F',
      secondaryColor: '#4A90D9',
      displayName: 'NovaTech Solutions',
      emailHeaderText: 'NovaTech Solutions — Data Protection Compliance Portal',
      emailFooterText: '© 2026 NovaTech Solutions Pvt. Ltd. All rights reserved. CIN: U72200KA2019PTC098765',
    }, { transaction });
    console.log('   Tenant branding configured.');

    // ── 4o. Query Templates ───────────────────────────────────────
    const templates = [
      { name: 'Evidence Request', subject: 'Additional evidence required for {controlRef}', desc: 'Request supporting documentation for control assessment finding.', priority: 'medium', sla: 14 },
      { name: 'Clarification Needed', subject: 'Clarification needed on {controlRef} implementation', desc: 'Request clarification on how a specific control has been implemented.', priority: 'low', sla: 21 },
      { name: 'Non-Compliance Notice', subject: 'Non-compliance identified for {controlRef}', desc: 'Formal notice of non-compliance finding requiring remediation plan.', priority: 'high', sla: 7 },
      { name: 'Remediation Follow-up', subject: 'Remediation status update for {controlRef}', desc: 'Follow up on previously identified remediation items.', priority: 'medium', sla: 14 },
    ];
    for (const t of templates) {
      await TenantQueryTemplate.create({
        tenantId: IDS.org, name: t.name, subject: t.subject,
        description: t.desc, defaultPriority: t.priority, defaultSlaDays: t.sla,
        createdBy: IDS.dpo, isActive: true,
      }, { transaction });
    }
    console.log('   4 query templates created.');

    // ── 4p. Org Audit Log ─────────────────────────────────────────
    const orgLogs = [
      { action: 'org.created', date: '2026-01-10', by: IDS.admin },
      { action: 'org.settings_updated', date: '2026-01-12', by: IDS.dpo, old: { requireSignoff: false }, new: { requireSignoff: true } },
      { action: 'user.membership_added', date: '2026-01-14', by: IDS.admin },
      { action: 'audit.created', date: '2026-01-15', by: IDS.dpo },
      { action: 'audit.status_changed', date: '2026-01-20', by: IDS.dpo, old: { status: 'draft' }, new: { status: 'in_progress' } },
      { action: 'audit.completed', date: '2026-03-25', by: IDS.dpo },
      { action: 'org.branding_updated', date: '2026-03-28', by: IDS.dpo },
    ];
    for (const log of orgLogs) {
      await OrgAuditLog.create({
        tenantId: IDS.org, orgId: IDS.org, action: log.action,
        changedBy: log.by,
        oldValues: log.old || null, newValues: log.new || null,
        createdAt: new Date(log.date),
      }, { transaction });
    }
    console.log('   7 org audit log entries.');
  });

  // ─── 5. Notification Preferences (platform-level) ──────────────────
  const prefUsers = [IDS.dpo, IDS.leadAssessor, IDS.ciso];
  const notifTypes = ['query_raised', 'audit_status_changed', 'review_requested', 'sla_warning', 'query_resolved'];
  for (const userId of prefUsers) {
    for (const type of notifTypes) {
      await NotificationPreference.findOrCreate({
        where: { userId, notificationType: type },
        defaults: { emailEnabled: true, emailFrequency: 'immediate' },
      });
    }
  }
  console.log('   Notification preferences set for 3 users.');

  // ─── 6. Activity Logs (platform-level) ─────────────────────────────
  const activities = [
    { userId: IDS.admin, action: 'org.created', type: 'organization', desc: `${ORG_NAME} created`, date: '2026-01-10' },
    { userId: IDS.dpo, action: 'audit.created', type: 'audit', desc: 'FY 2025-26 annual audit created', date: '2026-01-15' },
    { userId: IDS.dpo, action: 'audit.started', type: 'audit', desc: 'FY 2025-26 audit started', date: '2026-01-20' },
    { userId: IDS.leadAssessor, action: 'response.submitted', type: 'audit_response', desc: 'Batch of responses submitted', date: '2026-02-05' },
    { userId: IDS.dpo, action: 'review.completed', type: 'audit_response', desc: 'All responses reviewed', date: '2026-03-10' },
    { userId: IDS.dpo, action: 'audit.completed', type: 'audit', desc: 'FY 2025-26 audit completed — 78% compliance', date: '2026-03-25' },
  ];
  for (const a of activities) {
    await ActivityLog.create({
      userId: a.userId, action: a.action, entityType: a.type,
      entityId: IDS.audit, orgId: IDS.org,
      details: { description: a.desc },
      ipAddress: '10.0.1.10',
      createdAt: new Date(a.date),
    });
  }
  console.log('   6 activity log entries.\n');

  console.log('═══════════════════════════════════════════════════════════');
  console.log('  SEED COMPLETE — NovaTech Solutions DPDPA Audit FY 2025-26');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
  console.log('  Organization:  NovaTech Solutions Pvt. Ltd.');
  console.log('  Audit:         FY 2025-26 Annual Compliance Audit (COMPLETED)');
  console.log('  Status:        Completed with 3 sign-offs');
  console.log('  Queries:       5 queries (all closed)');
  console.log('  Remediation:   5 items (2 resolved, 2 in-progress, 1 open)');
  console.log('');
  console.log('  Login accounts (OTP-based — check backend console for OTP):');
  console.log('    DPO / Org Admin:   meera.iyer@novatech.local');
  console.log('    CISO / Org Admin:  arjun.reddy@novatech.local');
  console.log('    Lead Assessor:     kavita.joshi@novatech.local');
  console.log('    Assessor:          rohan.patel@novatech.local');
  console.log('    Assessor:          sneha.das@novatech.local');
  console.log('    Executive (RW):    rahul.verma@novatech.local');
  console.log('');
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(() => sequelize.close());
