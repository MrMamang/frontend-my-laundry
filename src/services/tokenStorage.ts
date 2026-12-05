export interface TokenStorageAdapter {
  setItemAsync(key: string, value: string): Promise<void>;
  getItemAsync(key: string): Promise<string | null>;
  deleteItemAsync(key: string): Promise<void>;
}

const TOKEN_KEY = 'mylaundry_sanctum_token';

/**
 * Wraps OS-level Secure Storage (expo-secure-store) so Sanctum Bearer tokens
 * are never persisted in unencrypted AsyncStorage.
 */
export class SecureTokenStorage {
  private readonly adapter: TokenStorageAdapter;

  constructor(adapter: TokenStorageAdapter) {
    this.adapter = adapter;
  }

  async saveToken(token: string): Promise<void> {
    await this.adapter.setItemAsync(TOKEN_KEY, token);
  }

  async getToken(): Promise<string | null> {
    return this.adapter.getItemAsync(TOKEN_KEY);
  }

  async clearToken(): Promise<void> {
    await this.adapter.deleteItemAsync(TOKEN_KEY);
  }
}

/** In-memory adapter used for isolated unit/integration testing outside Expo runtime. */
export function createMemoryTokenAdapter(): TokenStorageAdapter {
  const store = new Map<string, string>();
  return {
    async setItemAsync(key, value) {
      store.set(key, value);
    },
    async getItemAsync(key) {
      return store.get(key) ?? null;
    },
    async deleteItemAsync(key) {
      store.delete(key);
    },
  };
}
