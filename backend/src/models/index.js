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
};

Object.values(models).forEach((model) => {
  if (typeof model.associate === 'function') {
    model.associate(models);
  }
});

export { sequelize };
export default models;
