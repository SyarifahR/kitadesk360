export type PushToken = { status: 'ready'; token: string } | { status: 'expoGo' | 'unavailable' | 'web' };

export type PushDevice = {
  receives: boolean;
  getToken: () => Promise<PushToken>;
  post: (body: string) => Promise<void>;
};

export const PUSH_URL = 'https://exp.host/--/api/v2/push/send';
