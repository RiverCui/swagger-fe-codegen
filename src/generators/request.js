/**
 * 通用请求封装生成器
 *
 * 生成 request.ts，提供：
 *   - axios 实例 (带 baseURL、超时、拦截器)
 *   - request<T>() 通用请求函数
 */

function generateRequestClient(baseUrl) {
  return `// ============================================================
// 通用请求封装 — 由 swagger-fe-codegen 自动生成
// ============================================================

import axios from 'axios';
import type { AxiosRequestConfig, AxiosResponse } from 'axios';

/** 创建 axios 实例 */
const instance = axios.create({
  baseURL: '${baseUrl}',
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
`;
}

module.exports = { generateRequestClient };
