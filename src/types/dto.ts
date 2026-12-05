import { z } from 'zod';

export type UserRole = 'customer' | 'admin';
export type ServiceUnit = 'kg' | 'pcs';
export type OrderStatus = 'queued' | 'processing' | 'ready' | 'completed';

const numericField = z.union([z.number(), z.string()]).transform((val) => {
  const parsed = typeof val === 'number' ? val : Number.parseFloat(val);
  if (Number.isNaN(parsed)) {
    throw new Error(`Invalid numeric value: ${String(val)}`);
  }
  return parsed;
});

const isoDateField = z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
  message: 'Invalid ISO-8601 timestamp',
});

export const UserDTOSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1),
  phone_number: z.string().min(8),
  role: z.enum(['customer', 'admin']),
  expo_push_token: z.string().nullable().optional(),
});

export const ServiceDTOSchema = z.object({
  id: z.number().int().positive(),
  service_name: z.string().min(1),
  unit: z.enum(['kg', 'pcs']),
  price_per_unit: numericField,
  estimated_hours: z.number().int().positive(),
});

export const StatusLogDTOSchema = z.object({
  id: z.number().int().positive(),
  order_id: z.number().int().positive(),
  status: z.enum(['queued', 'processing', 'ready', 'completed']),
  changed_by: z.number().int().positive(),
  changed_by_name: z.string().optional(),
  created_at: isoDateField,
});

export const OrderDTOSchema = z.object({
  id: z.number().int().positive(),
  order_code: z.string().regex(/^ML-\d{8}-\d{3}$/),
  customer_id: z.number().int().positive(),
  service_id: z.number().int().positive(),
  weight_or_qty: numericField,
  total_price: numericField,
  status: z.enum(['queued', 'processing', 'ready', 'completed']),
  is_delivery: z.boolean(),
  pickup_latitude: numericField.nullable().optional(),
  pickup_longitude: numericField.nullable().optional(),
  address_notes: z.string().nullable().optional(),
  created_at: isoDateField,
  updated_at: isoDateField,
  service: ServiceDTOSchema.optional(),
  customer: UserDTOSchema.optional(),
  status_logs: z.array(StatusLogDTOSchema).optional(),
});

export type UserDTO = z.infer<typeof UserDTOSchema>;
export type ServiceDTO = z.infer<typeof ServiceDTOSchema>;
export type StatusLogDTO = z.infer<typeof StatusLogDTOSchema>;
export type OrderDTO = z.infer<typeof OrderDTOSchema>;

export interface CreateOrderPayload {
  service_id: number;
  weight_or_qty: number;
  is_delivery: boolean;
  pickup_latitude?: number | null;
  pickup_longitude?: number | null;
  address_notes?: string | null;
}

export interface UpdateOrderStatusPayload {
  status: OrderStatus;
}

export interface ApiResponse<T> {
  status: 'success' | 'error';
  message: string;
  data: T;
  errors?: Record<string, string[]>;
}

/** Parses and validates a raw API order object using Zod DTO schema. */
export function parseOrderDTO(raw: unknown): OrderDTO {
  return OrderDTOSchema.parse(raw);
}

/** Parses and validates an array of raw API order objects. */
export function parseOrderListDTO(rawList: unknown): OrderDTO[] {
  return z.array(OrderDTOSchema).parse(rawList);
}
