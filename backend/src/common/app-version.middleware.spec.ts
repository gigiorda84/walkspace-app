import { AppVersionMiddleware, compareVersions } from './app-version.middleware';

describe('compareVersions', () => {
  it('compares numerically, segment by segment', () => {
    expect(compareVersions('1.10', '1.9')).toBeGreaterThan(0);
    expect(compareVersions('1.2.0', '1.2')).toBe(0);
    expect(compareVersions('1.1.13', '1.2.0')).toBeLessThan(0);
    expect(compareVersions('1.8', '1.7.1')).toBeGreaterThan(0);
  });
});

describe('AppVersionMiddleware', () => {
  const middleware = new AppVersionMiddleware();

  // Runs the middleware; returns 'next' or the HTTP status it answered with
  function run(headers: Record<string, string>): string | number {
    let result: string | number = 'next';
    const req: any = { header: (name: string) => headers[name.toLowerCase()] };
    const res: any = {
      status: (code: number) => {
        result = code;
        return { json: () => undefined };
      },
    };
    middleware.use(req, res, () => undefined);
    return result;
  }

  afterEach(() => {
    delete process.env.MIN_APP_VERSION_ANDROID;
    delete process.env.MIN_APP_VERSION_IOS;
  });

  it('lets everything through while no minimum is set', () => {
    expect(run({})).toBe('next');
  });

  describe('with minimums set', () => {
    beforeEach(() => {
      process.env.MIN_APP_VERSION_ANDROID = '1.2.0';
      process.env.MIN_APP_VERSION_IOS = '1.8';
    });

    it('blocks old apps that send no version header', () => {
      expect(run({})).toBe(426);
    });

    it('blocks versions below the minimum of their platform', () => {
      expect(run({ 'x-platform': 'android', 'x-app-version': '1.1.13' })).toBe(426);
      expect(run({ 'x-platform': 'ios', 'x-app-version': '1.7.1' })).toBe(426);
    });

    it('allows the minimum version and newer', () => {
      expect(run({ 'x-platform': 'android', 'x-app-version': '1.2.0' })).toBe('next');
      expect(run({ 'x-platform': 'ios', 'x-app-version': '1.10' })).toBe('next');
    });
  });

  it('only checks the platform that has a minimum', () => {
    process.env.MIN_APP_VERSION_ANDROID = '1.2.0';
    expect(run({ 'x-platform': 'ios', 'x-app-version': '1.0' })).toBe('next');
    expect(run({ 'x-platform': 'android', 'x-app-version': '1.0' })).toBe(426);
  });
});
