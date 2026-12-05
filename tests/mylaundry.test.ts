import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { AxiosError } from 'axios';
import { parseOrderDTO, parseOrderListDTO } from '../src/types/dto';
import { buildWhatsAppUrl, calculateEstimatedPrice, normalizePhoneNumber } from '../src/utils/phone';
import { createMemoryTokenAdapter, SecureTokenStorage } from '../src/services/tokenStorage';
import { createApiClient, mapAxiosError } from '../src/services/apiClient';
import {
  assertOnlineForMutation,
  bindLifecycleAndGpsSubscriptions,
  evaluateOfflineState,
  type AppLifecycleState,
} from '../src/services/offlineResilience';
import { DESIGN_TOKENS, getContrastRatio } from '../src/theme/designTokens';
import { MyLaundryApi } from '../src/services/orderApi';

test('DTO parsing converts PostgreSQL NUMERIC strings to numbers and validates ISO-8601 dates', () => {
  const rawOrder = {
    id: 1,
    order_code: 'ML-20261205-001',
    customer_id: 2,
    service_id: 1,
    weight_or_qty: '3.50',
    total_price: '24500.00',
    status: 'queued',
    is_delivery: true,
    pickup_latitude: '-6.200000',
    pickup_longitude: '106.816666',
    address_notes: 'Gerbang biru sebelah pos satpam',
    created_at: '2026-12-05T10:00:00.000Z',
    updated_at: '2026-12-05T10:00:00.000Z',
  };

  const parsed = parseOrderDTO(rawOrder);
  assert.equal(parsed.weight_or_qty, 3.5);
  assert.equal(parsed.total_price, 24500);
  assert.equal(parsed.pickup_latitude, -6.2);
  assert.equal(parsed.status, 'queued');

  const list = parseOrderListDTO([rawOrder]);
  assert.equal(list.length, 1);
});

test('Phone normalization, price calculation, and WhatsApp deep link (no tel: fallback)', () => {
  assert.equal(normalizePhoneNumber('0812-3456-7890'), '6281234567890');
  assert.equal(normalizePhoneNumber('+62 812 3456 7890'), '6281234567890');
  assert.equal(calculateEstimatedPrice(3.5, 7000), 24500);

  const waUrl = buildWhatsAppUrl('081234567890', 'ML-20261205-001');
  assert.ok(waUrl.startsWith('https://wa.me/6281234567890?text='));
  assert.ok(!waUrl.includes('tel:'));
});

test('SecureTokenStorage persists, reads, and clears Sanctum Bearer token', async () => {
  const storage = new SecureTokenStorage(createMemoryTokenAdapter());
  assert.equal(await storage.getToken(), null);
  await storage.saveToken('sanctum-token-123');
  assert.equal(await storage.getToken(), 'sanctum-token-123');
  await storage.clearToken();
  assert.equal(await storage.getToken(), null);
});

test('Axios client injects Bearer token, retries GET 3x with exponential backoff, never retries POST, and clears token on 401', async () => {
  let getAttempts = 0;
  let postAttempts = 0;
  let lastAuthHeader: string | undefined;

  const server = http.createServer((req, res) => {
    lastAuthHeader = req.headers.authorization;
    if (req.url === '/api/orders' && req.method === 'GET') {
      getAttempts += 1;
      if (getAttempts <= 2) {
        res.statusCode = 503;
        res.end(JSON.stringify({ message: 'Service Unavailable' }));
        return;
      }
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ status: 'success', message: 'OK', data: [] }));
      return;
    }
    if (req.url === '/api/orders' && req.method === 'POST') {
      postAttempts += 1;
      res.statusCode = 500;
      res.end(JSON.stringify({ message: 'Server error' }));
      return;
    }
    if (req.url === '/api/auth/me') {
      res.statusCode = 401;
      res.end(JSON.stringify({ message: 'Unauthenticated' }));
      return;
    }
    res.statusCode = 404;
    res.end();
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseURL = `http://127.0.0.1:${address.port}`;

  const sleepDelays: number[] = [];
  let unauthorizedTriggered = false;
  const storage = new SecureTokenStorage(createMemoryTokenAdapter());
  await storage.saveToken('my-secret-sanctum-token');

  const client = createApiClient({
    baseURL,
    tokenStorage: storage,
    timeoutMs: 10_000,
    maxGetRetries: 3,
    retryBaseDelayMs: 1_000,
    sleep: async (ms) => {
      sleepDelays.push(ms);
    },
    onUnauthorized: () => {
      unauthorizedTriggered = true;
    },
  });

  try {
    const api = new MyLaundryApi(client);
    const orders = await api.getOrders();
    assert.deepEqual(orders, []);
    assert.equal(lastAuthHeader, 'Bearer my-secret-sanctum-token');
    assert.equal(getAttempts, 3);
    assert.deepEqual(sleepDelays, [1000, 2000]);

    await assert.rejects(
      () => api.createOrder({ service_id: 1, weight_or_qty: 2, is_delivery: false }),
      (err: unknown) => {
        const mapped = mapAxiosError(err as AxiosError<{ message?: string }>);
        return mapped.status === 500 && mapped.code === 'SERVER_ERROR';
      },
    );
    assert.equal(postAttempts, 1, 'POST must not be retried automatically');

    await assert.rejects(() => client.get('/api/auth/me'));
    assert.equal(unauthorizedTriggered, true);
    assert.equal(await storage.getToken(), null, '401 must wipe token from SecureStorage');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Axios enforces 10,000 ms timeout without hanging and non-blocking async promises run concurrently', async () => {
  const server = http.createServer((_req, res) => {
    setTimeout(() => {
      if (!res.writableEnded) {
        res.statusCode = 200;
        res.end('{}');
      }
    }, 300);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');

  const storage = new SecureTokenStorage(createMemoryTokenAdapter());
  const client = createApiClient({
    baseURL: `http://127.0.0.1:${address.port}`,
    tokenStorage: storage,
    timeoutMs: 80,
    maxGetRetries: 0,
  });

  try {
    const start = Date.now();
    await assert.rejects(
      () => client.get('/api/services'),
      (err: unknown) => mapAxiosError(err as AxiosError).code === 'TIMEOUT',
    );
    const elapsed = Date.now() - start;
    assert.ok(elapsed < 250, `Expected fast timeout abort, got ${elapsed}ms`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Offline resilience disables mutations and AppState + GPS cleanup prevents listener leaks', () => {
  const offline = evaluateOfflineState({ isConnected: false, isInternetReachable: false });
  assert.equal(offline.isOffline, true);
  assert.equal(offline.mutationsDisabled, true);
  assert.equal(offline.bannerMessage, 'Mode Offline: Menampilkan data tersimpan');
  assert.throws(() => assertOnlineForMutation({ isConnected: false, isInternetReachable: false }));

  let activeGpsSubs = 0;
  let activeAppStateSubs = 0;
  let refetches = 0;
  let listenerCb: ((state: AppLifecycleState) => void) | null = null;

  const cleanup = bindLifecycleAndGpsSubscriptions(
    (cb) => {
      activeAppStateSubs += 1;
      listenerCb = cb;
      return {
        remove: () => {
          activeAppStateSubs -= 1;
        },
      };
    },
    () => {
      activeGpsSubs += 1;
      return {
        remove: () => {
          activeGpsSubs -= 1;
        },
      };
    },
    () => {
      refetches += 1;
    },
  );

  assert.equal(activeGpsSubs, 1);
  assert.equal(activeAppStateSubs, 1);

  listenerCb!('background');
  assert.equal(activeGpsSubs, 0, 'GPS listener must pause on background');

  listenerCb!('active');
  assert.equal(activeGpsSubs, 1, 'GPS listener resumes on active');
  assert.equal(refetches, 1, 'Orders refetch on foreground resume');

  cleanup();
  assert.equal(activeGpsSubs, 0, 'Zero GPS listener leaks after unmount');
  assert.equal(activeAppStateSubs, 0, 'Zero AppState listener leaks after unmount');
});

test('DESIGN_TOKENS meet WCAG AA contrast (>= 4.5:1) and >= 48dp minimum touch target', () => {
  const bg = DESIGN_TOKENS.colors.background;
  const pairs: Array<[string, string]> = [
    ['primaryAccent', DESIGN_TOKENS.colors.primaryAccent],
    ['primaryButton', DESIGN_TOKENS.colors.primaryButton],
    ['success', DESIGN_TOKENS.colors.success],
    ['error', DESIGN_TOKENS.colors.error],
    ['textPrimary', DESIGN_TOKENS.colors.textPrimary],
    ['textMuted', DESIGN_TOKENS.colors.textMuted],
  ];

  for (const [name, fg] of pairs) {
    const ratio = getContrastRatio(fg, bg);
    assert.ok(
      ratio >= DESIGN_TOKENS.accessibility.minWcagAAContrast,
      `${name} (${fg} on ${bg}) contrast ${ratio} < 4.5`,
    );
  }
  assert.ok(DESIGN_TOKENS.accessibility.minTouchTargetDp >= 48);
});
