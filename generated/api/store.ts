// ============================================================
// store 模块 — 由 swagger-fe-codegen 自动生成
// ============================================================

import { request } from '../request';
import type { Order } from '../types';

/**
 * Returns pet inventories by status.
 * GET /store/inventory
 */
export async function getInventory(): Promise<{

}> {
  return request<{

}>({
    method: 'GET',
    url: '/store/inventory',
  });
}

/**
 * Place an order for a pet.
 * POST /store/order
 */
export async function placeOrder(data: Order): Promise<Order> {
  return request<Order>({
    method: 'POST',
    url: '/store/order',
    data,
  });
}

/**
 * Find purchase order by ID.
 * GET /store/order/{orderId}
 */
export async function getOrderById(params: {
  orderId: number;
}): Promise<Order> {
  return request<Order>({
    method: 'GET',
    url: `/store/order/${params.orderId}`,
  });
}

/**
 * Delete purchase order by identifier.
 * DELETE /store/order/{orderId}
 */
export async function deleteOrder(params: {
  orderId: number;
}): Promise<void> {
  return request<void>({
    method: 'DELETE',
    url: `/store/order/${params.orderId}`,
  });
}

