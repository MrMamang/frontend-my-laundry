import { performance } from 'node:perf_hooks';
import { parseOrderListDTO } from '../src/types/dto';
import { bindLifecycleAndGpsSubscriptions } from '../src/services/offlineResilience';
import { DESIGN_TOKENS, getContrastRatio } from '../src/theme/designTokens';

function toMb(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(2);
}

async function main() {
  console.log('=== 1. WCAG 2.1 CONTRAST AUDIT (vs #0b1326) ===');
  const bg = DESIGN_TOKENS.colors.background;
  for (const [key, hex] of Object.entries(DESIGN_TOKENS.colors)) {
    if (key === 'background' || key === 'surface') continue;
    const ratio = getContrastRatio(hex, bg);
    console.log(`${key} (${hex}): ${ratio}:1 [${ratio >= 4.5 ? 'PASS AA' : 'FAIL'}]`);
  }

  console.log('\n=== 2. LISTENER LEAK STRESS TEST (100 mount/unmount cycles) ===');
  let activeGps = 0;
  let activeAppState = 0;
  for (let i = 0; i < 100; i += 1) {
    const cleanup = bindLifecycleAndGpsSubscriptions(
      () => {
        activeAppState += 1;
        return { remove: () => { activeAppState -= 1; } };
      },
      () => {
        activeGps += 1;
        return { remove: () => { activeGps -= 1; } };
      },
      () => {},
    );
    cleanup();
  }
  console.log(`Active GPS listeners after 100 cycles: ${activeGps}`);
  console.log(`Active AppState listeners after 100 cycles: ${activeAppState}`);

  console.log('\n=== 3. DTO PARSING LATENCY & HEAP FOOTPRINT (500 orders) ===');
  const sampleOrders = Array.from({ length: 500 }, (_, idx) => ({
    id: idx + 1,
    order_code: `ML-20261205-${String((idx % 999) + 1).padStart(3, '0')}`,
    customer_id: 2,
    service_id: 1,
    weight_or_qty: '3.50',
    total_price: '24500.00',
    status: 'processing',
    is_delivery: true,
    pickup_latitude: '-6.200000',
    pickup_longitude: '106.816666',
    address_notes: 'Blok B2',
    created_at: '2026-12-05T10:00:00.000Z',
    updated_at: '2026-12-05T10:00:00.000Z',
  }));

  const memBefore = process.memoryUsage().heapUsed;
  const t0 = performance.now();
  const parsed = parseOrderListDTO(sampleOrders);
  const parseMs = performance.now() - t0;
  const memPeak = process.memoryUsage().heapUsed;

  console.log(`Parsed records: ${parsed.length}`);
  console.log(`Parse duration: ${parseMs.toFixed(2)} ms`);
  console.log(`Heap before: ${toMb(memBefore)} MB | Heap after parse: ${toMb(memPeak)} MB | Delta: ${toMb(memPeak - memBefore)} MB`);
}

main();
