import { PUSH_URL, type PushDevice } from './device.types';

export const pushDevice: PushDevice = {
  receives: false,
  getToken: async () => ({ status: 'web' }),
  async post(body) {
    await fetch(PUSH_URL, {
      method: 'POST',
      mode: 'no-cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body,
    });
  },
};
