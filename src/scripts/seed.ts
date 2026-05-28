import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { Permission } from "../modules/permission/permission.model";
import { Role } from "../modules/role/role.model";
import { User } from "../modules/user/user.model";
import connectDB from "../config/db";
import dotenv from "dotenv";

dotenv.config();

type PermissionAction = "create" | "read" | "update" | "delete" | "manage";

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
  
  { name: "read-dashboard", resource: "dashboard", action: "read", description: "Read dashboard" },
  { name: "manage-dashboard", resource: "dashboard", action: "manage", description: "Manage dashboard" },
];

const SUPER_ADMIN_EMAIL = process.env.SUPER_ADMIN_EMAIL || "superadmin@teamsphere.com";
const SUPER_ADMIN_PASSWORD = process.env.SUPER_ADMIN_PASSWORD || "SuperAdmin@123";
const SUPER_ADMIN_NAME = process.env.SUPER_ADMIN_NAME || "Super Admin";

const seedDefaultData = async () => {
  try {
    await connectDB();
    
    console.log("Seeding default permissions...");
    
    const permissionPromises = defaultPermissions.map(async (perm) => {
      const existing = await Permission.findOne({
        name: perm.name,
        resource: perm.resource,
        tenantId: { $exists: false },
      });
      
      if (!existing) {
        const created = await Permission.create({
          ...perm,
          tenantId: undefined,
        });
        console.log(`Created permission: ${perm.name}`);
        return created;
      }
      console.log(`Permission already exists: ${perm.name}`);
      return existing;
    });
    
    const permissions = await Promise.all(permissionPromises);
    
    console.log("\nSeeding default roles...");
    
    const permMap = (name: string): mongoose.Types.ObjectId | undefined => 
      (permissions as any[]).find((p: any) => p.name === name)?._id;
    
    const roles = [
      {
        name: "super-admin",
        description: "Super Administrator with all permissions",
        isDefault: true,
        isSystem: true,
        permissions: (permissions as any[]).map((p: any) => p._id),
      },
      {
        name: "admin",
        description: "Administrator with full access",
        isDefault: true,
        isSystem: true,
        permissions: [permMap("manage-users"), permMap("manage-projects"), permMap("manage-tasks"), permMap("read-dashboard"), permMap("manage-dashboard")].filter(Boolean) as mongoose.Types.ObjectId[],
      },
      {
        name: "manager",
        description: "Manager with project and task management access",
        isDefault: true,
        isSystem: true,
        permissions: [permMap("read-users"), permMap("create-users"), permMap("update-users"),
                      permMap("create-projects"), permMap("read-projects"), permMap("update-projects"),
                      permMap("create-tasks"), permMap("read-tasks"), permMap("update-tasks"),
                      permMap("read-dashboard")].filter(Boolean) as mongoose.Types.ObjectId[],
      },
      {
        name: "employee",
        description: "Employee with limited access",
        isDefault: true,
        isSystem: true,
        permissions: [permMap("read-projects"), permMap("read-tasks"), permMap("read-dashboard")].filter(Boolean) as mongoose.Types.ObjectId[],
      },
    ];
    
    for (const roleData of roles) {
      const existing = await Role.findOne({
        name: roleData.name,
        tenantId: { $exists: false },
      });
      
      if (!existing) {
        const created = await Role.create({
          ...roleData,
          permissions: roleData.permissions.filter(Boolean),
        });
        console.log(`Created role: ${roleData.name}`);
      } else {
        console.log(`Role already exists: ${roleData.name}`);
      }
    }
    
    console.log("\nSeeding completed successfully!");
    
    console.log("\nCreating super admin...");
    
    const hashedPassword = await bcrypt.hash(SUPER_ADMIN_PASSWORD, 10);
    
    const existingSuperAdmin = await User.findOne({
      email: SUPER_ADMIN_EMAIL,
    });
    
    if (!existingSuperAdmin) {
      const superAdmin = await User.create({
        name: SUPER_ADMIN_NAME,
        email: SUPER_ADMIN_EMAIL,
        password: hashedPassword,
        role: "super-admin",
        // roleId: undefined,
      });
      console.log(`Created super admin: ${SUPER_ADMIN_EMAIL}`);
    } else {
      console.log(`Super admin already exists: ${SUPER_ADMIN_EMAIL}`);
    }
    
    process.exit(0);
  } catch (error) {
    console.error("Seeding failed:", error);
    process.exit(1);
  }
};

seedDefaultData();