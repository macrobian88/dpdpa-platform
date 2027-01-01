import { sequelize } from '../config/db.js';
import User from './User.js';
import UserMembership from './UserMembership.js';
import OtpToken from './OtpToken.js';
import RefreshToken from './RefreshToken.js';

const models = {
  User,
  UserMembership,
  OtpToken,
  RefreshToken,
};

Object.values(models).forEach((model) => {
  if (typeof model.associate === 'function') {
    model.associate(models);
  }
});

export { sequelize };
export default models;
