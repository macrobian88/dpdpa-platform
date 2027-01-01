// CommonJS config required by sequelize-cli (does not support ESM config files)
require('dotenv').config();

module.exports = {
  development: {
    username: process.env.DB_USER_MIGRATOR || 'app_migrator',
    password: process.env.DB_PASS_MIGRATOR || '',
    database: process.env.DB_NAME || 'dpdpa_dev',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    dialect: 'postgres',
    define: {
      underscored: true,
      timestamps: true,
    },
  },
  test: {
    username: process.env.DB_USER_MIGRATOR || 'app_migrator',
    password: process.env.DB_PASS_MIGRATOR || 'test_password',
    database: process.env.DB_NAME || 'dpdpa_test',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    dialect: 'postgres',
    logging: false,
    define: {
      underscored: true,
      timestamps: true,
    },
  },
  production: {
    username: process.env.DB_USER_MIGRATOR,
    password: process.env.DB_PASS_MIGRATOR,
    database: process.env.DB_NAME,
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    dialect: 'postgres',
    logging: false,
    dialectOptions: {
      ssl: {
        require: true,
        rejectUnauthorized: true,
      },
    },
    define: {
      underscored: true,
      timestamps: true,
    },
  },
};
