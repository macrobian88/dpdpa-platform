/**
 * Seeds a platform admin user for local development.
 * Usage: node src/seeds/seedPlatformAdmin.js
 */
import '../config/env.js';
import { sequelize } from '../config/db.js';
import User from '../models/User.js';

const EMAIL = process.argv[2] || 'admin@dpdpa.local';

async function seed() {
  try {
    await sequelize.authenticate();

    const [user, created] = await User.findOrCreate({
      where: { email: EMAIL },
      defaults: {
        name: 'Platform Admin',
        isPlatformAdmin: true,
        status: 'active',
      },
    });

    if (created) {
      console.log(`Platform admin created: ${user.email} (${user.id})`);
    } else {
      if (!user.isPlatformAdmin) {
        await user.update({ isPlatformAdmin: true, status: 'active' });
        console.log(`Existing user promoted to platform admin: ${user.email}`);
      } else {
        console.log(`Platform admin already exists: ${user.email}`);
      }
    }
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exit(1);
  } finally {
    await sequelize.close();
  }
}

seed();
