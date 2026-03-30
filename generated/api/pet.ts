// ============================================================
// pet 模块 — 由 swagger-fe-codegen 自动生成
// ============================================================

import { request } from '../request';
import type { ApiResponse, Pet } from '../types';

/**
 * Add a new pet to the store.
 * POST /pet
 */
export async function addPet(data: Pet): Promise<Pet> {
  return request<Pet>({
    method: 'POST',
    url: '/pet',
    data,
  });
}

/**
 * Update an existing pet.
 * PUT /pet
 */
export async function updatePet(data: Pet): Promise<Pet> {
  return request<Pet>({
    method: 'PUT',
    url: '/pet',
    data,
  });
}

/**
 * Finds Pets by status.
 * GET /pet/findByStatus
 */
export async function findPetsByStatus(params: {
  status: 'available' | 'pending' | 'sold';
}): Promise<Pet[]> {
  return request<Pet[]>({
    method: 'GET',
    url: '/pet/findByStatus',
    params: {
      status: params.status,
    },
  });
}

/**
 * Finds Pets by tags.
 * GET /pet/findByTags
 */
export async function findPetsByTags(params: {
  tags: any;
}): Promise<Pet[]> {
  return request<Pet[]>({
    method: 'GET',
    url: '/pet/findByTags',
    params: {
      tags: params.tags,
    },
  });
}

/**
 * Find pet by ID.
 * GET /pet/{petId}
 */
export async function getPetById(params: {
  petId: number;
}): Promise<Pet> {
  return request<Pet>({
    method: 'GET',
    url: `/pet/${params.petId}`,
  });
}

/**
 * Updates a pet in the store with form data.
 * POST /pet/{petId}
 */
export async function updatePetWithForm(params: {
  petId: number;
  name?: string;
  status?: string;
}): Promise<Pet> {
  return request<Pet>({
    method: 'POST',
    url: `/pet/${params.petId}`,
    params: {
      name: params.name,
      status: params.status,
    },
  });
}

/**
 * Deletes a pet.
 * DELETE /pet/{petId}
 */
export async function deletePet(params: {
  petId: number;
}): Promise<void> {
  return request<void>({
    method: 'DELETE',
    url: `/pet/${params.petId}`,
  });
}

/**
 * Uploads an image.
 * POST /pet/{petId}/uploadImage
 */
export async function uploadFile(params: {
  petId: number;
  additionalMetadata?: string;
}): Promise<ApiResponse> {
  return request<ApiResponse>({
    method: 'POST',
    url: `/pet/${params.petId}/uploadImage`,
    params: {
      additionalMetadata: params.additionalMetadata,
    },
  });
}

