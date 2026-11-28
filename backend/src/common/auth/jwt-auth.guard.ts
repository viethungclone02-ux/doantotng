import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException
} from '@nestjs/common';
import { Request } from 'express';
import { verifyJwt, JwtPayload } from './jwt.util';

export interface AuthenticatedRequest extends Request {
  user: JwtPayload;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = request.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException(
        'Yêu cầu xác thực: Thiếu Bearer Token trong header Authorization.'
      );
    }

    const token = authHeader.substring(7).trim();
    const payload = verifyJwt(token);

    if (!payload || !payload.userId) {
      throw new UnauthorizedException(
        'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.'
      );
    }

    // Gắn thông tin User đã xác thực vào request để controller sử dụng
    request.user = payload;
    return true;
  }
}

/**
 * Guard tùy chọn (Optional): Nếu có Bearer token thì gán req.user, nếu không có thì cho qua
 */
@Injectable()
export class OptionalJwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = request.headers['authorization'];

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      const payload = verifyJwt(token);
      if (payload && payload.userId) {
        request.user = payload;
      }
    }

    return true;
  }
}
