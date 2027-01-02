/**
 * Comprehensive sample data seed for local development.
 *
 * Run: node src/seeds/seedSampleData.js
 * (from the backend/ directory)
 *
 * Seeds: organizations, users, memberships, frameworks, audits,
 * responses, queries, notifications, settings, branding, and more.
 *
 * Idempotent: checks for existing org before inserting.
 * Requires: seedPlatformAdmin.js to have been run first.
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
import AuditEvent from '../models/AuditEvent.js';
import AuditSchedule from '../models/AuditSchedule.js';
import AuditSectionDelegate from '../models/AuditSectionDelegate.js';
import Query from '../models/Query.js';
import QueryMessage from '../models/QueryMessage.js';
import Notification from '../models/Notification.js';
import NotificationPreference from '../models/NotificationPreference.js';
import RemediationItem from '../models/RemediationItem.js';
import OrgAuditLog from '../models/OrgAuditLog.js';
import TenantQueryTemplate from '../models/TenantQueryTemplate.js';
import TenantSetting from '../models/TenantSetting.js';
import TenantBranding from '../models/TenantBranding.js';
import PlatformSetting from '../models/PlatformSetting.js';
import PlatformQueryTemplate from '../models/PlatformQueryTemplate.js';
import ActivityLog from '../models/ActivityLog.js';

const { randomUUID } = await import('crypto');

// Pre-generate all UUIDs for cross-references
const IDS = {
  org1: randomUUID(),
  org2: randomUUID(),
  subOrg1: randomUUID(),
  admin: null, // fetched from DB
  user1: randomUUID(),
  user2: randomUUID(),
  user3: randomUUID(),
  user4: randomUUID(),
  user5: randomUUID(),
  framework: null, // fetched from DB after seeding
  audit1: randomUUID(),
  audit2: randomUUID(),
  audit3: randomUUID(),
};

async function seed() {
  await sequelize.authenticate();
  console.log('Connected to database.');

  // 1. Get existing platform admin
  const admin = await User.findOne({ where: { email: 'admin@dpdpa.local' } });
  if (!admin) {
    console.error('Platform admin not found. Run seedPlatformAdmin.js first.');
    process.exit(1);
  }
  IDS.admin = admin.id;

  // Check idempotency
  const existing = await Organization.findOne({ where: { id: IDS.org1 } });
  if (existing) {
    // Check by name instead since UUID changes each run
    console.log('UUIDs are random each run. Checking by org name...');
  }
  const existingByName = await Organization.findOne({ where: { name: 'TechCorp India Pvt. Ltd.' } });
  if (existingByName) {
    console.log('Sample data already exists (TechCorp India found). Skipping.');
    return;
  }

  // 2. Create users
  console.log('Creating users...');
  const users = await Promise.all([
    User.create({ id: IDS.user1, email: 'rajesh.kumar@techcorp.local', name: 'Rajesh Kumar', status: 'active', isPlatformAdmin: false }),
    User.create({ id: IDS.user2, email: 'priya.sharma@techcorp.local', name: 'Priya Sharma', status: 'active', isPlatformAdmin: false }),
    User.create({ id: IDS.user3, email: 'anil.mehta@techcorp.local', name: 'Anil Mehta', status: 'active', isPlatformAdmin: false }),
    User.create({ id: IDS.user4, email: 'deepa.nair@finserve.local', name: 'Deepa Nair', status: 'active', isPlatformAdmin: false }),
    User.create({ id: IDS.user5, email: 'vikram.singh@finserve.local', name: 'Vikram Singh', status: 'active', isPlatformAdmin: false }),
  ]);
  console.log(`  Created ${users.length} users.`);

  // 3. Create organizations (root orgs have tenantId = id)
  console.log('Creating organizations...');
  await Organization.create({
    id: IDS.org1, tenantId: IDS.org1,
    name: 'TechCorp India Pvt. Ltd.', industry: 'Information Technology', size: 'large',
    cin: 'U72200KA2015PTC079', gstin: '29ABCDE1234F1Z5',
    isSdf: true, sdfEffectiveDate: '2026-06-01',
    primaryContactName: 'Rajesh Kumar', primaryContactEmail: 'rajesh@techcorp.local', primaryContactPhone: '+919876543210',
    addressLine1: '100 Tech Park, Whitefield', city: 'Bengaluru', state: 'Karnataka', pincode: '560066',
    status: 'active',
  });

  await Organization.create({
    id: IDS.org2, tenantId: IDS.org2,
    name: 'FinServe Capital Ltd.', industry: 'Financial Services', size: 'medium',
    cin: 'U65100MH2018PLC321', gstin: '27FGHIJ5678K1Z3',
    isSdf: false,
    primaryContactName: 'Deepa Nair', primaryContactEmail: 'deepa@finserve.local', primaryContactPhone: '+919876543211',
    addressLine1: 'Tower A, BKC Complex', city: 'Mumbai', state: 'Maharashtra', pincode: '400051',
    status: 'active',
  });

  // Sub-org under TechCorp
  await Organization.create({
    id: IDS.subOrg1, tenantId: IDS.org1,
    name: 'TechCorp Cloud Division', industry: 'Cloud Computing', size: 'small',
    parentOrgId: IDS.org1,
    primaryContactName: 'Anil Mehta', primaryContactEmail: 'anil@techcorp.local',
    addressLine1: '200 Cloud Park', city: 'Hyderabad', state: 'Telangana', pincode: '500081',
    status: 'active',
  });
  console.log('  Created 3 organizations (2 root + 1 sub-org).');

  // 4. Create memberships
  console.log('Creating user memberships...');
  await Promise.all([
    UserMembership.create({ userId: IDS.user1, organizationId: IDS.org1, role: 'org_admin' }),
    UserMembership.create({ userId: IDS.user2, organizationId: IDS.org1, role: 'assessment_executive' }),
    UserMembership.create({ userId: IDS.user3, organizationId: IDS.org1, role: 'org_executive_rw' }),
    UserMembership.create({ userId: IDS.user3, organizationId: IDS.subOrg1, role: 'org_admin' }),
    UserMembership.create({ userId: IDS.user4, organizationId: IDS.org2, role: 'org_admin' }),
    UserMembership.create({ userId: IDS.user5, organizationId: IDS.org2, role: 'assessment_executive' }),
    // Platform admin also gets a membership
    UserMembership.create({ userId: IDS.admin, organizationId: IDS.org1, role: 'org_admin' }),
    UserMembership.create({ userId: IDS.admin, organizationId: IDS.org2, role: 'org_admin' }),
  ]);
  console.log('  Created 8 memberships.');

  // 5. Seed the DPDPA framework (if not already seeded)
  let framework = await Framework.findOne({ where: { name: 'DPDPA 2023 & DPDP Rules 2025' } });
  if (!framework) {
    console.log('Seeding DPDPA framework...');
    const seedFramework = (await import('./dpdpa-framework-v1.js')).default;
    await seedFramework();
    framework = await Framework.findOne({ where: { name: 'DPDPA 2023 & DPDP Rules 2025' } });
  }

  if (!framework) {
    // Create a minimal framework for the seed
    console.log('Creating minimal framework...');
    framework = await Framework.create({
      name: 'DPDPA 2023 Compliance', description: 'Digital Personal Data Protection Act 2023',
      type: 'regulatory', version: '1.0', status: 'published', isDefault: true, createdBy: IDS.admin,
    });
  }
  IDS.framework = framework.id;
  console.log(`  Framework: ${framework.name} (${framework.id})`);

  // Get sections and controls
  const sections = await FrameworkSection.findAll({ where: { frameworkId: IDS.framework }, order: [['displayOrder', 'ASC']] });
  const controls = await FrameworkControl.findAll({ where: { sectionId: sections.map(s => s.id) }, order: [['displayOrder', 'ASC']] });
  const questions = await ControlQuestion.findAll({ where: { controlId: controls.map(c => c.id) } });

  console.log(`  Found ${sections.length} sections, ${controls.length} controls, ${questions.length} questions.`);

  // 6. Seed tenant-scoped data for Org 1 (TechCorp)
  console.log('Seeding TechCorp tenant data...');
  await seedTenantData(IDS.org1, IDS.org1, 'TechCorp', {
    orgAdmin: IDS.user1,
    assessor: IDS.user2,
    executive: IDS.user3,
    admin: IDS.admin,
    framework, sections, controls, questions,
  });

  // 7. Seed tenant-scoped data for Org 2 (FinServe)
  console.log('Seeding FinServe tenant data...');
  await seedTenantData(IDS.org2, IDS.org2, 'FinServe', {
    orgAdmin: IDS.user4,
    assessor: IDS.user5,
    executive: IDS.user4,
    admin: IDS.admin,
    framework, sections, controls, questions,
  });

  // 8. Platform-level seeds
  console.log('Seeding platform-level data...');
  await seedPlatformData();

  console.log('\nSample data seeded successfully!');
  console.log('\nLogin credentials (OTP-based, check backend logs for OTP):');
  console.log('  Platform Admin:   admin@dpdpa.local');
  console.log('  TechCorp Admin:   rajesh.kumar@techcorp.local');
  console.log('  TechCorp DPO:     priya.sharma@techcorp.local');
  console.log('  TechCorp Staff:   anil.mehta@techcorp.local');
  console.log('  FinServe Admin:   deepa.nair@finserve.local');
  console.log('  FinServe Staff:   vikram.singh@finserve.local');
}

async function seedTenantData(tenantId, orgId, orgName, ctx) {
  await withTenantTransaction(tenantId, async (transaction) => {
    const { orgAdmin, assessor, executive, admin, framework, sections, controls, questions } = ctx;

    // --- Audits ---
    const auditStatuses = ['completed', 'in_progress', 'draft'];
    const auditIds = [randomUUID(), randomUUID(), randomUUID()];

    for (let i = 0; i < 3; i++) {
      const startDate = new Date();
      startDate.setMonth(startDate.getMonth() - (6 * (2 - i)));
      const endDate = new Date(startDate);
      endDate.setMonth(endDate.getMonth() + 6);

      await Audit.create({
        id: auditIds[i], tenantId, organizationId: orgId, frameworkId: framework.id,
        title: `${orgName} DPDPA Audit ${['H1 2026', 'H2 2026', 'H1 2027'][i]}`,
        description: `${['First half', 'Second half', 'First half'][i]} ${['2026', '2026', '2027'][i]} compliance assessment`,
        auditPeriodStart: startDate.toISOString().slice(0, 10),
        auditPeriodEnd: endDate.toISOString().slice(0, 10),
        status: auditStatuses[i],
        createdBy: orgAdmin,
      }, { transaction });
    }
    console.log(`  [${orgName}] Created 3 audits.`);

    // --- Audit Assignees ---
    for (const auditId of auditIds) {
      await AuditAssignee.create({ tenantId, auditId, userId: assessor, role: 'lead_assessor' }, { transaction });
      await AuditAssignee.create({ tenantId, auditId, userId: orgAdmin, role: 'assessor' }, { transaction });
    }

    // --- Audit Responses (for completed and in_progress audits) ---
    const responseStatuses = ['compliant', 'partially_compliant', 'non_compliant', 'not_applicable', 'in_progress'];
    const reviewStatuses = ['accepted', 'rejected', 'pending', null];
    const responseIds = [];

    for (let ai = 0; ai < 2; ai++) {
      const auditId = auditIds[ai];
      const isCompleted = ai === 0;

      for (let ci = 0; ci < Math.min(controls.length, 20); ci++) {
        const control = controls[ci];
        const status = isCompleted
          ? responseStatuses[ci % 4] // completed audit: cycle through final statuses
          : responseStatuses[ci % 5]; // in-progress audit: include in_progress
        const reviewStatus = isCompleted ? reviewStatuses[ci % 3] : (ci < 5 ? 'pending' : null);

        const responseId = randomUUID();
        responseIds.push({ id: responseId, auditId, controlId: control.id });

        await AuditResponse.create({
          id: responseId, tenantId, auditId, controlId: control.id,
          status, notes: `Assessment notes for ${control.controlRef}`,
          respondedBy: assessor,
          reviewedBy: isCompleted ? orgAdmin : null,
          reviewStatus,
          reviewNotes: reviewStatus === 'rejected' ? 'Needs more evidence' : null,
        }, { transaction });
      }
    }
    console.log(`  [${orgName}] Created ${responseIds.length} audit responses.`);

    // --- Audit Response Answers (for responses with questions) ---
    let answerCount = 0;
    for (const resp of responseIds.slice(0, 10)) {
      const relatedQuestions = questions.filter(q => q.controlId === resp.controlId);
      for (const q of relatedQuestions.slice(0, 3)) {
        await AuditResponseAnswer.create({
          tenantId, auditResponseId: resp.id, questionId: q.id,
          answerText: q.fieldType === 'yes_no' ? 'Yes' : `Sample answer for ${q.questionText?.slice(0, 30)}`,
          answerJson: q.fieldType === 'multi_choice' ? { selected: 'Option A' } : null,
        }, { transaction });
        answerCount++;
      }
    }
    if (answerCount > 0) console.log(`  [${orgName}] Created ${answerCount} response answers.`);

    // --- Audit Events ---
    const eventTypes = ['status_change', 'response_submitted', 'review_completed', 'assignee_added', 'comment_added'];
    for (const auditId of auditIds.slice(0, 2)) {
      for (let i = 0; i < 5; i++) {
        await AuditEvent.create({
          tenantId, auditId, eventType: eventTypes[i],
          description: `${eventTypes[i].replace(/_/g, ' ')} event`,
          metadata: { automated: false },
          createdBy: i % 2 === 0 ? assessor : orgAdmin,
        }, { transaction });
      }
    }

    // --- Audit Section Delegates ---
    if (sections.length >= 3) {
      await AuditSectionDelegate.create({
        tenantId, auditId: auditIds[1], sectionId: sections[0].id,
        userId: assessor, createdBy: orgAdmin,
      }, { transaction });
      await AuditSectionDelegate.create({
        tenantId, auditId: auditIds[1], sectionId: sections[1].id,
        userId: executive, createdBy: orgAdmin,
      }, { transaction });
    }

    // --- Audit Schedule ---
    await AuditSchedule.create({
      tenantId, organizationId: orgId, frameworkId: framework.id,
      frequency: 'semi_annual',
      titleTemplate: `${orgName} DPDPA Audit {period}`,
      assigneeUserIds: [assessor],
      isActive: true,
      nextDueDate: '2027-07-01',
      createdBy: orgAdmin,
    }, { transaction });

    // --- Queries ---
    const queryIds = [];
    const queryStatuses = ['open', 'in_progress', 'resolved', 'closed'];
    const priorities = ['low', 'medium', 'high', 'critical'];

    for (let i = 0; i < 4; i++) {
      const queryId = randomUUID();
      queryIds.push(queryId);
      const slaDate = new Date();
      slaDate.setDate(slaDate.getDate() + (7 * (i + 1)));

      await Query.create({
        id: queryId, tenantId,
        queryRef: `QRY-${orgName.slice(0, 2).toUpperCase()}-${String(i + 1).padStart(4, '0')}`,
        auditId: auditIds[1],
        controlId: controls.length > i ? controls[i].id : null,
        raisedBy: assessor,
        subject: [
          'Consent mechanism documentation required',
          'Data retention policy clarification needed',
          'Cross-border transfer safeguards missing',
          'Breach notification SOP review',
        ][i],
        description: `Detailed description for query ${i + 1}. This requires attention from the organization team.`,
        priority: priorities[i],
        slaDeadline: slaDate,
        status: queryStatuses[i],
        closedBy: queryStatuses[i] === 'closed' ? orgAdmin : null,
        closedAt: queryStatuses[i] === 'closed' ? new Date() : null,
      }, { transaction });
    }
    console.log(`  [${orgName}] Created ${queryIds.length} queries.`);

    // --- Query Messages ---
    for (const queryId of queryIds.slice(0, 2)) {
      await QueryMessage.create({
        tenantId, queryId, senderId: assessor,
        message: 'Please provide the requested documentation at your earliest convenience.',
      }, { transaction });
      await QueryMessage.create({
        tenantId, queryId, senderId: orgAdmin,
        message: 'We are gathering the documents. Will share by end of this week.',
      }, { transaction });
      await QueryMessage.create({
        tenantId, queryId, senderId: assessor,
        message: 'Thank you. Please ensure all annexures are included.',
      }, { transaction });
    }

    // --- Remediation Items ---
    const nonCompliantResponses = responseIds.filter((_, i) => i % 4 === 2).slice(0, 3);
    for (let i = 0; i < nonCompliantResponses.length; i++) {
      const resp = nonCompliantResponses[i];
      const targetDate = new Date();
      targetDate.setDate(targetDate.getDate() + 30 * (i + 1));

      await RemediationItem.create({
        tenantId, auditId: resp.auditId, controlId: resp.controlId, auditResponseId: resp.id,
        actionDescription: [
          'Implement consent management platform with granular opt-in/opt-out controls',
          'Draft and publish data retention policy aligned with DPDPA requirements',
          'Establish cross-border data transfer assessment framework',
        ][i] || 'Implement corrective action',
        assignedTo: executive,
        targetDate: targetDate.toISOString().slice(0, 10),
        status: ['open', 'in_progress', 'resolved'][i],
        resolutionNotes: i === 2 ? 'Framework implemented and documented' : null,
        resolvedAt: i === 2 ? new Date() : null,
        createdBy: assessor,
      }, { transaction });
    }
    if (nonCompliantResponses.length > 0) {
      console.log(`  [${orgName}] Created ${nonCompliantResponses.length} remediation items.`);
    }

    // --- Notifications ---
    const notifTypes = ['query_raised', 'audit_status_changed', 'review_requested', 'sla_warning', 'query_resolved'];
    for (let i = 0; i < 5; i++) {
      await Notification.create({
        tenantId, userId: orgAdmin, type: notifTypes[i],
        title: [
          'New query raised on your audit',
          'Audit status changed to In Progress',
          'Review requested for Section 1',
          'SLA deadline approaching for QRY-001',
          'Query resolved by assessor',
        ][i],
        message: `Notification detail for ${notifTypes[i].replace(/_/g, ' ')}`,
        referenceType: i < 2 ? 'audit' : 'query',
        referenceId: i < 2 ? auditIds[1] : queryIds[0],
        isRead: i < 2,
      }, { transaction });
    }

    // --- Tenant Query Template ---
    await TenantQueryTemplate.create({
      tenantId, name: 'Evidence Request',
      subject: 'Additional evidence required for control {controlRef}',
      description: 'Please provide supporting documentation for the control assessment.',
      defaultPriority: 'medium', defaultSlaDays: 14,
      createdBy: orgAdmin, isActive: true,
    }, { transaction });

    // --- Tenant Settings ---
    const settingsData = [
      { key: 'audit.autoAssignDpo', value: { enabled: true }, desc: 'Auto-assign DPO to new audits' },
      { key: 'notifications.slaWarningDays', value: { days: 3 }, desc: 'SLA warning threshold' },
      { key: 'audit.requireSignoff', value: { enabled: true, roles: ['org_admin'] }, desc: 'Require sign-off before completion' },
    ];
    for (const s of settingsData) {
      await TenantSetting.create({
        tenantId, settingKey: s.key, settingValue: s.value, updatedBy: orgAdmin,
      }, { transaction });
    }

    // --- Tenant Branding ---
    await TenantBranding.create({
      tenantId,
      primaryColor: orgName === 'TechCorp' ? '#2563EB' : '#059669',
      secondaryColor: orgName === 'TechCorp' ? '#1E40AF' : '#047857',
      displayName: orgName === 'TechCorp' ? 'TechCorp India' : 'FinServe Capital',
      emailHeaderText: `${orgName} Compliance Platform`,
      emailFooterText: `© 2027 ${orgName}. All rights reserved.`,
    }, { transaction });

    // --- Org Audit Log ---
    const actions = ['org.created', 'org.updated', 'user.invited', 'audit.created', 'settings.updated'];
    for (let i = 0; i < 5; i++) {
      await OrgAuditLog.create({
        tenantId, orgId, action: actions[i],
        changedBy: orgAdmin,
        oldValues: i === 1 ? { name: 'Old Name' } : null,
        newValues: i === 1 ? { name: orgName } : null,
      }, { transaction });
    }

    console.log(`  [${orgName}] Tenant data seeded.`);
  });
}

async function seedPlatformData() {
  // --- Platform Settings ---
  const platformSettings = [
    { key: 'platform.maxOrgsPerTenant', value: { limit: 50 }, desc: 'Max organizations per tenant' },
    { key: 'platform.sessionTimeout', value: { minutes: 30 }, desc: 'Session timeout in minutes' },
    { key: 'platform.otpExpiry', value: { minutes: 10 }, desc: 'OTP expiry in minutes' },
    { key: 'platform.maintenanceMode', value: { enabled: false, message: '' }, desc: 'Maintenance mode toggle' },
  ];
  for (const s of platformSettings) {
    await PlatformSetting.findOrCreate({
      where: { settingKey: s.key },
      defaults: { settingValue: s.value, description: s.desc, updatedBy: IDS.admin },
    });
  }

  // --- Platform Query Templates ---
  const templates = [
    { name: 'Compliance Evidence Request', subject: 'Evidence required for compliance assessment', description: 'Standard template for requesting compliance evidence from data fiduciaries.', priority: 'medium', sla: 14 },
    { name: 'Breach Notification Followup', subject: 'Follow-up on reported data breach', description: 'Template for following up on data breach notifications and response actions.', priority: 'critical', sla: 3 },
    { name: 'DPO Contact Verification', subject: 'DPO contact details verification', description: 'Template to verify and update DPO contact information.', priority: 'low', sla: 30 },
  ];
  for (const t of templates) {
    await PlatformQueryTemplate.findOrCreate({
      where: { name: t.name },
      defaults: { subject: t.subject, description: t.description, defaultPriority: t.priority, defaultSlaDays: t.sla, createdBy: IDS.admin, isActive: true },
    });
  }

  // --- Notification Preferences ---
  const notifTypes = ['query_raised', 'audit_status_changed', 'review_requested', 'sla_warning', 'query_resolved'];
  for (const type of notifTypes) {
    await NotificationPreference.findOrCreate({
      where: { userId: IDS.admin, notificationType: type },
      defaults: { emailEnabled: true, emailFrequency: 'immediate' },
    });
  }

  // --- Activity Logs ---
  const activities = [
    { action: 'user.login', entityType: 'user', desc: 'Platform admin logged in' },
    { action: 'org.created', entityType: 'organization', desc: 'TechCorp India created' },
    { action: 'org.created', entityType: 'organization', desc: 'FinServe Capital created' },
    { action: 'framework.published', entityType: 'framework', desc: 'DPDPA framework published' },
    { action: 'audit.created', entityType: 'audit', desc: 'First audit created' },
  ];
  for (const a of activities) {
    await ActivityLog.create({
      userId: IDS.admin, action: a.action, entityType: a.entityType,
      entityId: IDS.admin, orgId: null,
      details: { description: a.desc },
      ipAddress: '127.0.0.1',
    });
  }

  console.log('  Platform settings, templates, and activity logs seeded.');
}

// --- Run ---
seed()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(() => sequelize.close());
