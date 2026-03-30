// ============================================================
// user 模块 — 由 swagger-fe-codegen 自动生成
// ============================================================

import { request } from '../request';
import type { User } from '../types';

/**
 * Create user.
 * POST /user
 */
export async function createUser(data: User): Promise<User> {
  return request<User>({
    method: 'POST',
    url: '/user',
    data,
  });
}

/**
 * Creates list of users with given input array.
 * POST /user/createWithList
 */
export async function createUsersWithListInput(data: User[]): Promise<User> {
  return request<User>({
    method: 'POST',
    url: '/user/createWithList',
    data,
  });
}

/**
 * Logs user into the system.
 * GET /user/login
 */
export async function loginUser(params: {
  username?: string;
  password?: string;
}): Promise<void> {
  return request<void>({
    method: 'GET',
    url: '/user/login',
    params: {
      username: params.username,
      password: params.password,
    },
  });
}

/**
 * Logs out current logged in user session.
 * GET /user/logout
 */
export async function logoutUser(): Promise<void> {
  return request<void>({
    method: 'GET',
    url: '/user/logout',
  });
}

/**
 * Get user by user name.
 * GET /user/{username}
 */
export async function getUserByName(params: {
  username: string;
}): Promise<User> {
  return request<User>({
    method: 'GET',
    url: `/user/${params.username}`,
  });
}

/**
 * Update user resource.
 * PUT /user/{username}
 */
export async function updateUser(params: {
  username: string;
}, data: User): Promise<void> {
  return request<void>({
    method: 'PUT',
    url: `/user/${params.username}`,
    data,
  });
}

/**
 * Delete user resource.
 * DELETE /user/{username}
 */
export async function deleteUser(params: {
  username: string;
}): Promise<void> {
  return request<void>({
    method: 'DELETE',
    url: `/user/${params.username}`,
  });
}

