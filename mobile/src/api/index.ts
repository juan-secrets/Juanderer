import * as SecureStore from 'expo-secure-store';
import { apiUrl } from '../config';
import { createApiClient, type SessionStore } from './client';

export { ApiError } from './client';

const REFRESH_TOKEN_KEY = 'juanderer.refreshToken';

// The refresh token is a password for the account: kept encrypted by the phone's keystore
const secureStore: SessionStore = {
  load: () => SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
  save: (refreshToken) => SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken),
  clear: () => SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
};

export const api = createApiClient({ baseUrl: apiUrl, store: secureStore });
