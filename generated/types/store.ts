// ============================================================
// 此文件由 swagger-fe-codegen 自动生成，请勿手动修改
// 生成时间: 2026-04-01T09:33:32.640Z
// ============================================================

/** Order */
export interface Order {
  /** @format int64 */
  id?: number;
  /** @format int64 */
  petId?: number;
  /** @format int32 */
  quantity?: number;
  /** @format date-time */
  shipDate?: string;
  /** Order Status */
  status?: 'placed' | 'approved' | 'delivered';
  complete?: boolean;
}

