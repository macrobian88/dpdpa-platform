import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const TenantBranding = sequelize.define('TenantBranding', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  tenantId: { type: DataTypes.UUID, allowNull: false, unique: true, field: 'tenant_id' },
  logoUrl: { type: DataTypes.STRING(1000), field: 'logo_url' },
  faviconUrl: { type: DataTypes.STRING(1000), field: 'favicon_url' },
  primaryColor: { type: DataTypes.STRING(7), allowNull: false, defaultValue: '#1E40AF', field: 'primary_color' },
  secondaryColor: { type: DataTypes.STRING(7), allowNull: false, defaultValue: '#1E3A5F', field: 'secondary_color' },
  displayName: { type: DataTypes.STRING(255), field: 'display_name' },
  emailHeaderText: { type: DataTypes.TEXT, field: 'email_header_text' },
  emailFooterText: { type: DataTypes.TEXT, field: 'email_footer_text' },
}, {
  tableName: 'tenant_branding',
  underscored: true,
  timestamps: true,
});

TenantBranding.associate = (models) => {
  TenantBranding.belongsTo(models.Organization, { foreignKey: 'tenantId', as: 'tenant' });
};

export default TenantBranding;
