import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

// Numeric compare of dotted versions ("1.10" > "1.9", "1.2" == "1.2.0")
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Blocks outdated mobile apps with 426 UPDATE_REQUIRED.
 * Off until MIN_APP_VERSION_ANDROID / MIN_APP_VERSION_IOS are set. App versions that predate the
 * X-App-Version header are blocked as soon as either minimum is set.
 */
@Injectable()
export class AppVersionMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const minVersions: Record<string, string | undefined> = {
      android: process.env.MIN_APP_VERSION_ANDROID,
      ios: process.env.MIN_APP_VERSION_IOS,
    };
    if (!minVersions.android && !minVersions.ios) return next();

    const version = req.header('x-app-version');
    const min = minVersions[req.header('x-platform') ?? ''];
    if (version && (!min || compareVersions(version, min) >= 0)) return next();

    res.status(426).json({
      statusCode: 426,
      code: 'UPDATE_REQUIRED',
      message: 'Please update the app to continue.',
    });
  }
}
