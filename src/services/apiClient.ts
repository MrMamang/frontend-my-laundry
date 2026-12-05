import axios, { type AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import type { SecureTokenStorage } from './tokenStorage';

export interface HttpClientOptions {
  baseURL: string;
  tokenStorage: SecureTokenStorage;
  timeoutMs?: number;
  maxGetRetries?: number;
  retryBaseDelayMs?: number;
  onUnauthorized?: () => void | Promise<void>;
  sleep?: (ms: number) => Promise<void>;
}

export interface NormalizedHttpError {
  status: number | null;
  code: 'OFFLINE_OR_NETWORK' | 'TIMEOUT' | 'VALIDATION' | 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND' | 'SERVER_ERROR' | 'UNKNOWN';
  message: string;
  fieldErrors?: Record<string, string[]>;
}

interface RetryableConfig extends InternalAxiosRequestConfig {
  __retryCount?: number;
}

const defaultSleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Maps raw Axios errors to user-friendly Indonesian messages and typed error codes. */
export function mapAxiosError(error: AxiosError<unknown>): NormalizedHttpError {
  const data = error.response?.data as { message?: string; errors?: Record<string, string[]> } | undefined;
  if (error.code === 'ECONNABORTED') {
    return {
      status: null,
      code: 'TIMEOUT',
      message: 'Koneksi habis waktu (>10 detik). Silakan coba lagi.',
    };
  }
  if (!error.response) {
    return {
      status: null,
      code: 'OFFLINE_OR_NETWORK',
      message: 'Tidak ada koneksi internet atau server tidak dapat dijangkau.',
    };
  }

  const { status } = error.response;
  if (status === 422 || status === 400) {
    return {
      status,
      code: 'VALIDATION',
      message: data?.message ?? 'Data input tidak valid.',
      fieldErrors: data?.errors,
    };
  }
  if (status === 401) {
    return { status, code: 'UNAUTHORIZED', message: 'Sesi berakhir. Silakan login kembali.' };
  }
  if (status === 403) {
    return { status, code: 'FORBIDDEN', message: 'Anda tidak memiliki akses untuk aksi ini.' };
  }
  if (status === 404) {
    return { status, code: 'NOT_FOUND', message: 'Data pesanan atau layanan tidak ditemukan.' };
  }
  if (status >= 500) {
    return { status, code: 'SERVER_ERROR', message: 'Server sedang gangguan sementara. Coba lagi nanti.' };
  }
  return { status, code: 'UNKNOWN', message: data?.message ?? error.message };
}

/**
 * Creates configured Axios client per TDD:
 * - 10,000 ms timeout (NFR-01)
 * - Automatic Bearer token injection from SecureTokenStorage
 * - 3x Exponential Backoff retry (1s, 2s, 4s) strictly on idempotent GET requests
 * - Automatic 401 token wipe + session callback
 */
export function createApiClient(options: HttpClientOptions): AxiosInstance {
  const timeoutMs = options.timeoutMs ?? 10_000;
  const maxRetries = options.maxGetRetries ?? 3;
  const baseDelay = options.retryBaseDelayMs ?? 1_000;
  const sleep = options.sleep ?? defaultSleep;

  const client = axios.create({
    baseURL: options.baseURL,
    timeout: timeoutMs,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
  });

  client.interceptors.request.use(async (config) => {
    const token = await options.tokenStorage.getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    async (error: AxiosError<{ message?: string; errors?: Record<string, string[]> }>) => {
      const config = error.config as RetryableConfig | undefined;
      const status = error.response?.status;

      if (status === 401) {
        await options.tokenStorage.clearToken();
        if (options.onUnauthorized) {
          await options.onUnauthorized();
        }
        return Promise.reject(error);
      }

      const method = config?.method?.toUpperCase();
      const isTransientFailure = !error.response || error.code === 'ECONNABORTED' || (status !== undefined && status >= 500);
      const retryCount = config?.__retryCount ?? 0;

      if (config && method === 'GET' && isTransientFailure && retryCount < maxRetries) {
        config.__retryCount = retryCount + 1;
        const delayMs = baseDelay * 2 ** retryCount;
        await sleep(delayMs);
        return client(config);
      }

      return Promise.reject(error);
    },
  );

  return client;
}
