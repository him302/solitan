/**
 * API base URL resolution (src/env.ts). expo-constants and react-native are mocked so the
 * logic runs in plain Node.
 */
type Setup = { hostUri?: string; extra?: string; os?: string; explicit?: string; dev?: boolean };

function load({ hostUri, extra, os = 'android', explicit, dev = true }: Setup): string {
  jest.resetModules();
  (globalThis as { __DEV__?: boolean }).__DEV__ = dev;
  if (explicit === undefined) delete process.env.EXPO_PUBLIC_API_BASE_URL;
  else process.env.EXPO_PUBLIC_API_BASE_URL = explicit;
  jest.doMock(
    'expo-constants',
    () => ({ __esModule: true, default: { expoConfig: { hostUri, extra: { apiBaseUrl: extra } } } }),
    { virtual: true },
  );
  jest.doMock('react-native', () => ({ Platform: { OS: os } }), { virtual: true });
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (require('./env') as typeof import('./env')).env.apiBaseUrl;
}

afterAll(() => {
  delete process.env.EXPO_PUBLIC_API_BASE_URL;
});

describe('env.apiBaseUrl', () => {
  it('uses the explicit override first, without a trailing slash', () => {
    expect(load({ explicit: 'https://api.example.test/', hostUri: '192.168.1.5:8081' })).toBe(
      'https://api.example.test',
    );
  });

  it('ignores an empty override', () => {
    expect(load({ explicit: '  ', hostUri: '192.168.1.5:8081' })).toBe('http://192.168.1.5:3000');
  });

  it('on a phone, points at the machine Metro serves from', () => {
    expect(load({ hostUri: '192.168.0.107:8081' })).toBe('http://192.168.0.107:3000');
  });

  it('does not use a tunnel host for the API', () => {
    expect(load({ hostUri: 'abc-anonymous-8081.exp.direct' })).toBe('http://10.0.2.2:3000');
  });

  it('falls back to 10.0.2.2 on the Android emulator when Metro is on localhost', () => {
    expect(load({ hostUri: 'localhost:8081' })).toBe('http://10.0.2.2:3000');
  });

  it('falls back to localhost on iOS / web', () => {
    expect(load({ os: 'ios' })).toBe('http://localhost:3000');
  });

  it('never guesses a dev host in a release build', () => {
    expect(load({ hostUri: '192.168.0.107:8081', dev: false })).toBe('http://localhost:3000');
  });
});

describe('ENABLE_MASCOT flag', () => {
  const loadParse = () => {
    jest.resetModules();
    jest.doMock('expo-constants', () => ({ __esModule: true, default: { expoConfig: {} } }), { virtual: true });
    jest.doMock('react-native', () => ({ Platform: { OS: 'ios' } }), { virtual: true });
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('./env') as typeof import('./env')).parseFlag;
  };

  it('is on unless explicitly switched off', () => {
    const parseFlag = loadParse();
    expect(parseFlag(undefined, true)).toBe(true);
    expect(parseFlag('', true)).toBe(true);
    expect(parseFlag('false', true)).toBe(false);
    expect(parseFlag(' 0 ', true)).toBe(false);
    expect(parseFlag('OFF', true)).toBe(false);
    expect(parseFlag('true', false)).toBe(true);
    expect(parseFlag('maybe', true)).toBe(true);
  });
});
