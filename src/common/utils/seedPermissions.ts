import mongoose from "mongoose";
import { Permission } from "../../modules/permission/permission.model";
import { Role } from "../../modules/role/role.model";

interface SeedPermissionsOptions {
  tenantId?: mongoose.Types.ObjectId;
}

const defaultPermissions = [
  { name: "create-users", resource: "users", action: "create" as const, description: "Create new users" },
  { name: "read-users", resource: "users", action: "read" as const, description: "Read users" },
  { name: "update-users", resource: "users", action: "update" as const, description: "Update users" },
  { name: "delete-users", resource: "users", action: "delete" as const, description: "Delete users" },
  { name: "manage-users", resource: "users", action: "manage" as const, description: "Full user management" },
  
  { name: "create-projects", resource: "projects", action: "create" as const, description: "Create new projects" },
  { name: "read-projects", resource: "projects", action: "read" as const, description: "Read projects" },
  { name: "update-projects", resource: "projects", action: "update" as const, description: "Update projects" },
  { name: "delete-projects", resource: "projects", action: "delete" as const, description: "Delete projects" },
  { name: "manage-projects", resource: "projects", action: "manage" as const, description: "Full project management" },
  
  { name: "create-tasks", resource: "tasks", action: "create" as const, description: "Create new tasks" },
  { name: "read-tasks", resource: "tasks", action: "read" as const, description: "Read tasks" },
  { name: "update-tasks", resource: "tasks", action: "update" as const, description: "Update tasks" },
  { name: "delete-tasks", resource: "tasks", action: "delete" as const, description: "Delete tasks" },
  { name: "manage-tasks", resource: "tasks", action: "manage" as const, description: "Full task management" },
];

export const seedPermissions = async (options: SeedPermissionsOptions = {}) => {
  const { tenantId } = options;
  
  const permissionPromises = defaultPermissions.map(async (perm) => {
    const existing = await Permission.findOne({
      name: perm.name,
      resource: perm.resource,
      tenantId: tenantId || { $exists: false },
    });
    
    if (!existing) {
      return Permission.create({
        ...perm,
        tenantId,
      });
    }
    return existing;
  });
  
  const permissions = await Promise.all(permissionPromises);
  return permissions;
};

export const seedRoles = async (options: SeedPermissionsOptions = {}) => {
  const { tenantId } = options;
  
  const permissions = await Permission.find({
    tenantId: tenantId || { $exists: false },
    isDeleted: false,
  });
  
  const permMap = (name: string): mongoose.Types.ObjectId | undefined => 
    permissions.find((p: any) => p.name === name)?._id;
  
  const roles = [
    {
      name: "admin",
      description: "Administrator with full access",
      isDefault: true,
      permissions: [
        permMap("manage-users"),
        permMap("manage-projects"),
        permMap("manage-tasks"),
      ].filter((p): p is mongoose.Types.ObjectId => p !== undefined),
    },
    {
      name: "manager",
      description: "Manager with project and task management access",
      isDefault: true,
      permissions: [
        permMap("read-users"),
        permMap("create-users"),
        permMap("update-users"),
        permMap("create-projects"),
        permMap("read-projects"),
        permMap("update-projects"),
        permMap("create-tasks"),
        permMap("read-tasks"),
        permMap("update-tasks"),
      ].filter((p): p is mongoose.Types.ObjectId => p !== undefined),
    },
    {
      name: "employee",
      description: "Employee with limited access",
      isDefault: true,
      permissions: [
        permMap("read-projects"),
        permMap("read-tasks"),
      ].filter((p): p is mongoose.Types.ObjectId => p !== undefined),
    },
  ];
  
  for (const roleData of roles) {
    const existing = await Role.findOne({
      name: roleData.name,
      tenantId: tenantId || { $exists: false },
    });
    
    if (!existing) {
      await Role.create(roleData);
    }
  }
  
  return Role.find({ tenantId, isDeleted: false });
};