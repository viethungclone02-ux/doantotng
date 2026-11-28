import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export type UserRole = 'User' | 'Admin';

/**
 * Decorator phân quyền vai trò cho Controller / Endpoint
 * Ví dụ: @Roles('Admin') hoặc @Roles('Admin', 'User')
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
