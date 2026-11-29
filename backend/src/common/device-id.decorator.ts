import { createParamDecorator, ExecutionContext } from '@nestjs/common';

// Random per-install ID sent by the mobile apps in X-Device-Id (the apps have no login)
export const DeviceId = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): string | undefined => {
    const value = ctx.switchToHttp().getRequest().headers['x-device-id'];
    return typeof value === 'string' && /^[A-Za-z0-9-]{16,64}$/.test(value) ? value : undefined;
  },
);
