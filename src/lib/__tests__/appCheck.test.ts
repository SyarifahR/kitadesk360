import type { FirebaseApp } from 'firebase/app';
import { initializeAppCheck } from 'firebase/app-check';

import { startAppCheck } from '../appCheck';

jest.mock('firebase/app-check', () => ({
  initializeAppCheck: jest.fn(),
  ReCaptchaEnterpriseProvider: jest.fn(),
}));

const app = { name: 'test' } as FirebaseApp;

describe('startAppCheck', () => {
  beforeEach(() => jest.clearAllMocks());

  it('does nothing without a site key', () => {
    expect(startAppCheck(app, '')).toBe(false);
    expect(startAppCheck(app, '  ')).toBe(false);
    expect(initializeAppCheck).not.toHaveBeenCalled();
  });

  it('starts with a site key', () => {
    expect(startAppCheck(app, 'site-key')).toBe(true);
    expect(initializeAppCheck).toHaveBeenCalledWith(app, expect.objectContaining({ isTokenAutoRefreshEnabled: true }));
  });

  it('never stops the app from opening', () => {
    jest.mocked(initializeAppCheck).mockImplementationOnce(() => {
      throw new Error('blocked');
    });
    expect(startAppCheck(app, 'site-key')).toBe(false);
  });
});
