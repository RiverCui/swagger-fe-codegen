// ============================================================
// 此文件由 swagger-fe-codegen 自动生成，请勿手动修改
// 生成时间: 2026-04-01T09:33:32.640Z
// ============================================================

/** Category */
export interface Category {
  /** @format int64 */
  id?: number;
  name?: string;
}

/** Tag */
export interface Tag {
  /** @format int64 */
  id?: number;
  name?: string;
}

/** Pet */
export interface Pet {
  /** @format int64 */
  id?: number;
  name: string;
  category?: Category;
  photoUrls: string[];
  tags?: Tag[];
  /** pet status in the store */
  status?: 'available' | 'pending' | 'sold';
}

/** ApiResponse */
export interface ApiResponse {
  /** @format int32 */
  code?: number;
  type?: string;
  message?: string;
}

