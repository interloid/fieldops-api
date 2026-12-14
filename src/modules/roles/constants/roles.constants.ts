export const RESOURCE_MODULES = [
  'work_orders',
  'dispatch',
  'cases_requests',
  'technicians_skills',
  'customers_assets',
  'inventory_logistics',
  'commercial_billing',
  'sla_contracts',
  'administration',
] as const;

export type ResourceModule = (typeof RESOURCE_MODULES)[number];

export interface RolePermissionEntry {
  module: string;
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
  approve: boolean;
}

export const TENANT_VISIBLE_SYSTEM_ROLE_NAMES = new Set([
  'administrator',
  'admin',
  'field technician',
  'technician',
  'customer portal user',
  'user',
]);

export function buildDefaultPermissions(
  allGranted = false,
): RolePermissionEntry[] {
  return RESOURCE_MODULES.map((module) => ({
    module,
    view: allGranted,
    create: allGranted,
    edit: allGranted,
    delete: allGranted,
    approve: allGranted,
  }));
}
