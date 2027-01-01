import sequelize from '../config/db.js';

/**
 * Central model registry.
 * Import and register Sequelize models here as they are created.
 * @example
 *   import Organization from './Organization.js';
 *   const models = { Organization };
 */
const models = {};

// Wire up associations after all models are registered
Object.values(models).forEach((model) => {
  if (typeof model.associate === 'function') {
    model.associate(models);
  }
});

export { sequelize };
export default models;
