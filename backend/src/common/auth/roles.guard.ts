import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, UserRole } from './roles.decorator';
import { AuthenticatedRequest } from './jwt-auth.guard';

/**
 * Guard kiểm tra vai trò người dùng (RBAC Guard)
 * Bắt buộc chạy sau JwtAuthGuard để request.user đã được giải mã từ JWT token.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // Nếu endpoint không khai báo @Roles(...) thì cho phép đi qua
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;

    if (!user || !user.role) {
      throw new ForbiddenException(
        'Yêu cầu xác thực: Không tìm thấy vai trò tài khoản hợp lệ để truy cập.'
      );
    }

    const hasRole = requiredRoles.includes(user.role as UserRole);
    if (!hasRole) {
      throw new ForbiddenException(
        `Truy cập bị từ chối (403 Forbidden): Yêu cầu vai trò [${requiredRoles.join(', ')}], nhưng tài khoản hiện tại mang vai trò [${user.role}].`
      );
    }

    return true;
  }
}
