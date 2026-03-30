// ============================================================
// 通用请求封装 — 由 swagger-fe-codegen 自动生成
// ============================================================

import axios from 'axios';
import type { AxiosRequestConfig, AxiosResponse } from 'axios';

/** 创建 axios 实例 */
const instance = axios.create({
  baseURL: 'https://petstore3.swagger.io/api/v3',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

/** 响应拦截器：统一错误处理 */
instance.interceptors.response.use(
  (res: AxiosResponse) => res,
  (error) => {
    // 可在此处做全局错误提示、登录过期跳转等
    return Promise.reject(error);
  },
);

/**
 * 通用请求函数
 */
export async function request<T = any>(config: AxiosRequestConfig): Promise<T> {
  const res = await instance.request<T>(config);
  return res.data;
}

export default instance;
