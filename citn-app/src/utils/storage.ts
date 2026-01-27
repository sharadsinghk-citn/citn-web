import { Preferences } from '@capacitor/preferences';

// Onboarding
export const setOnboarded = async () => {
  await Preferences.set({
    key: 'onboarded',
    value: 'true',
  });
};

export const isOnboarded = async () => {
  const { value } = await Preferences.get({ key: 'onboarded' });
  return value === 'true';
};

// Login Token
export const setToken = async (token: string) => {
  await Preferences.set({
    key: 'token',
    value: token,
  });
};

export const getToken = async () => {
  const { value } = await Preferences.get({ key: 'token' });
  return value;
};

export const logout = async () => {
  await Preferences.remove({ key: 'token' });
};
