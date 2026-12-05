import type { AxiosInstance } from 'axios';
import {
  type ApiResponse,
  type CreateOrderPayload,
  type OrderDTO,
  type ServiceDTO,
  type UpdateOrderStatusPayload,
  type UserDTO,
  parseOrderDTO,
  parseOrderListDTO,
  ServiceDTOSchema,
  UserDTOSchema,
} from '../types/dto';
import { z } from 'zod';

export interface AuthSuccessPayload {
  user: UserDTO;
  token: string;
}

/** Typed REST API client covering MyLaundry endpoints defined in TDD. */
export class MyLaundryApi {
  private readonly client: AxiosInstance;

  constructor(client: AxiosInstance) {
    this.client = client;
  }

  async register(input: { name: string; phone_number: string; password: string }): Promise<AuthSuccessPayload> {
    const res = await this.client.post<ApiResponse<{ user: unknown; token: string }>>('/api/auth/register', input);
    return {
      user: UserDTOSchema.parse(res.data.data.user),
      token: res.data.data.token,
    };
  }

  async login(input: { phone_number: string; password: string; expo_push_token?: string }): Promise<AuthSuccessPayload> {
    const res = await this.client.post<ApiResponse<{ user: unknown; token: string }>>('/api/auth/login', input);
    return {
      user: UserDTOSchema.parse(res.data.data.user),
      token: res.data.data.token,
    };
  }

  async logout(): Promise<void> {
    await this.client.post('/api/auth/logout');
  }

  async getServices(): Promise<ServiceDTO[]> {
    const res = await this.client.get<ApiResponse<unknown[]>>('/api/services');
    return z.array(ServiceDTOSchema).parse(res.data.data);
  }

  async getOrders(): Promise<OrderDTO[]> {
    const res = await this.client.get<ApiResponse<unknown[]>>('/api/orders');
    return parseOrderListDTO(res.data.data);
  }

  async getOrderById(orderId: number): Promise<OrderDTO> {
    const res = await this.client.get<ApiResponse<unknown>>(`/api/orders/${orderId}`);
    return parseOrderDTO(res.data.data);
  }

  async createOrder(payload: CreateOrderPayload): Promise<OrderDTO> {
    const res = await this.client.post<ApiResponse<unknown>>('/api/orders', payload);
    return parseOrderDTO(res.data.data);
  }

  async updateOrderStatus(orderId: number, payload: UpdateOrderStatusPayload): Promise<OrderDTO> {
    const res = await this.client.patch<ApiResponse<unknown>>(`/api/orders/${orderId}/status`, payload);
    return parseOrderDTO(res.data.data);
  }
}
