import mongoose from "mongoose";
import { Permission } from "../modules/permission/permission.model";
import { Role } from "../modules/role/role.model";
import connectDB from "../config/db";
import dotenv from "dotenv";

dotenv.config();

type PermissionAction = "create" | "read" | "update" | "delete" | "manage";

interface SeedTenantOptions {
  tenantId: string;
}

const createTenantPermissions = async (options: SeedTenantOptions) => {
  const { tenantId } = options;
  const tenantObjectId = new mongoose.Types.ObjectId(tenantId);

  const defaultPermissions: Array<{ name: string; resource: string; action: PermissionAction; description: string }> = [
    { name: "create-users", resource: "users", action: "create", description: "Create new users" },
    { name: "read-users", resource: "users", action: "read", description: "Read users" },
    { name: "update-users", resource: "users", action: "update", description: "Update users" },
    { name: "delete-users", resource: "users", action: "delete", description: "Delete users" },
    { name: "manage-users", resource: "users", action: "manage", description: "Full user management" },
    
    { name: "create-projects", resource: "projects", action: "create", description: "Create new projects" },
    { name: "read-projects", resource: "projects", action: "read", description: "Read projects" },
    { name: "update-projects", resource: "projects", action: "update", description: "Update projects" },
    { name: "delete-projects", resource: "projects", action: "delete", description: "Delete projects" },
    { name: "manage-projects", resource: "projects", action: "manage", description: "Full project management" },
    
    { name: "create-tasks", resource: "tasks", action: "create", description: "Create new tasks" },
    { name: "read-tasks", resource: "tasks", action: "read", description: "Read tasks" },
    { name: "update-tasks", resource: "tasks", action: "update", description: "Update tasks" },
    { name: "delete-tasks", resource: "tasks", action: "delete", description: "Delete tasks" },
    { name: "manage-tasks", resource: "tasks", action: "manage", description: "Full task management" },
  ];

  console.log(`Seeding permissions for tenant: ${tenantId}`);

  const permissionPromises = defaultPermissions.map(async (perm) => {
    const existing = await Permission.findOne({
      name: perm.name,
      resource: perm.resource,
      tenantId: tenantObjectId,
    });
    
    if (!existing) {
      const created = await Permission.create({
        ...perm,
        tenantId: tenantObjectId,
      });
      console.log(`Created permission: ${perm.name}`);
      return created;
    }
    console.log(`Permission already exists: ${perm.name}`);
    return existing;
  });

  return Promise.all(permissionPromises);
};

const createTenantRoles = async (options: SeedTenantOptions) => {
  const { tenantId } = options;
  const tenantObjectId = new mongoose.Types.ObjectId(tenantId);

  const permissions = await Permission.find({
    tenantId: tenantObjectId,
    isDeleted: false,
  });

  const permMap = (name: string): mongoose.Types.ObjectId | undefined => 
    (permissions as any[]).find((p: any) => p.name === name)?._id;

  const roles = [
    {
      name: "admin",
      description: "Administrator with full access",
      isDefault: true,
      permissions: [permMap("manage-users"), permMap("manage-projects"), permMap("manage-tasks")].filter(Boolean) as mongoose.Types.ObjectId[],
    },
    {
      name: "manager",
      description: "Manager with project and task management access",
      isDefault: true,
      permissions: [permMap("read-users"), permMap("create-users"), permMap("update-users"),
                    permMap("create-projects"), permMap("read-projects"), permMap("update-projects"),
                    permMap("create-tasks"), permMap("read-tasks"), permMap("update-tasks")].filter(Boolean) as mongoose.Types.ObjectId[],
    },
    {
      name: "employee",
      description: "Employee with limited access",
      isDefault: true,
      permissions: [permMap("read-projects"), permMap("read-tasks")].filter(Boolean) as mongoose.Types.ObjectId[],
    },
  ];

  console.log(`\nSeeding roles for tenant: ${tenantId}`);

  for (const roleData of roles) {
    const existing = await Role.findOne({
      name: roleData.name,
      tenantId: tenantObjectId,
    });

    if (!existing) {
      const created = await Role.create({
        ...roleData,
        tenantId: tenantObjectId,
      });
      console.log(`Created role: ${roleData.name}`);
    } else {
      console.log(`Role already exists: ${roleData.name}`);
    }
  }

  return Role.find({ tenantId: tenantObjectId, isDeleted: false });
};

export const seedTenantData = async (options: SeedTenantOptions) => {
  try {
    await connectDB();
    await createTenantPermissions(options);
    await createTenantRoles(options);
    console.log("\nTenant seeding completed successfully!");
    process.exit(0);
  } catch (error) {
    console.error("Tenant seeding failed:", error);
    process.exit(1);
  }
};

// Run if executed directly
if (require.main === module) {
  const tenantId = process.argv[2];
  if (!tenantId) {
    console.error("Please provide tenant ID: npm run seed:tenant <tenantId>");
    process.exit(1);
  }
  seedTenantData({ tenantId });
}