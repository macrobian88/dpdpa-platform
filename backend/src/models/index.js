import { sequelize } from '../config/db.js';
import User from './User.js';
import UserMembership from './UserMembership.js';
import OtpToken from './OtpToken.js';
import RefreshToken from './RefreshToken.js';
import UserSession from './UserSession.js';
import AuthEvent from './AuthEvent.js';
import Organization from './Organization.js';
import OrgAuditLog from './OrgAuditLog.js';
import OrgExport from './OrgExport.js';
import Framework from './Framework.js';
import FrameworkSection from './FrameworkSection.js';
import FrameworkControl from './FrameworkControl.js';
import ControlQuestion from './ControlQuestion.js';
import Audit from './Audit.js';
import AuditAssignee from './AuditAssignee.js';
import AuditResponse from './AuditResponse.js';
import AuditResponseAnswer from './AuditResponseAnswer.js';
import AuditEvidence from './AuditEvidence.js';
import AuditEvent from './AuditEvent.js';
import AuditSchedule from './AuditSchedule.js';
import AuditSectionDelegate from './AuditSectionDelegate.js';
import AuditSignoff from './AuditSignoff.js';
import Query from './Query.js';
import QueryMessage from './QueryMessage.js';
import QueryAttachment from './QueryAttachment.js';
import Notification from './Notification.js';
import PlatformQueryTemplate from './PlatformQueryTemplate.js';
import TenantQueryTemplate from './TenantQueryTemplate.js';
import NotificationPreference from './NotificationPreference.js';
import RemediationItem from './RemediationItem.js';
import ScheduledReport from './ScheduledReport.js';
import OutboxEvent from './OutboxEvent.js';
import ActivityLog from './ActivityLog.js';
import PlatformEvidenceTemplate from './PlatformEvidenceTemplate.js';
import TenantEvidenceTemplate from './TenantEvidenceTemplate.js';
import PlatformSetting from './PlatformSetting.js';
import TenantSetting from './TenantSetting.js';
import TenantBranding from './TenantBranding.js';

const models = {
  User,
  UserMembership,
  OtpToken,
  RefreshToken,
  UserSession,
  AuthEvent,
  Organization,
  OrgAuditLog,
  OrgExport,
  Framework,
  FrameworkSection,
  FrameworkControl,
  ControlQuestion,
  Audit,
  AuditAssignee,
  AuditResponse,
  AuditResponseAnswer,
  AuditEvidence,
  AuditEvent,
  AuditSchedule,
  AuditSectionDelegate,
  AuditSignoff,
  Query,
  QueryMessage,
  QueryAttachment,
  Notification,
  PlatformQueryTemplate,
  TenantQueryTemplate,
  NotificationPreference,
  RemediationItem,
  ScheduledReport,
  OutboxEvent,
  ActivityLog,
  PlatformEvidenceTemplate,
  TenantEvidenceTemplate,
  PlatformSetting,
  TenantSetting,
  TenantBranding,
};

Object.values(models).forEach((model) => {
  if (typeof model.associate === 'function') {
    model.associate(models);
  }
});

export { sequelize };
export default models;
