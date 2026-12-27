/* =========================================================================
   API 层：统一封装后端接口
   后端统一响应 { code, message, data, timestamp }，业务成功只看 code === 200
   ========================================================================= */

const BASE = '/api';

export class ApiError extends Error {
  constructor(message, code = 0) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

function buildUrl(path, query) {
  const url = new URL(`${BASE}${path}`, window.location.origin);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') return;
      url.searchParams.set(key, String(value));
    });
  }
  return url.toString();
}

async function request(path, options = {}) {
  const { method = 'GET', query, body, timeout = 20000 } = options;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeout);
  const init = {
    method,
    signal: controller.signal,
    headers: { Accept: 'application/json' },
  };
  if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json;charset=UTF-8';
    init.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(buildUrl(path, query), init);
  } catch (error) {
    window.clearTimeout(timer);
    if (error.name === 'AbortError') {
      throw new ApiError('请求超时，请稍后重试', -2);
    }
    throw new ApiError('无法连接后端服务，请确认 mall-backend 已在 8080 端口启动', -1);
  }
  window.clearTimeout(timer);

  let payload;
  try {
    payload = await response.json();
  } catch (error) {
    throw new ApiError(`后端返回了非 JSON 响应（HTTP ${response.status}）`, response.status);
  }
  if (!payload || typeof payload.code === 'undefined') {
    throw new ApiError('响应结构异常，缺少 code 字段', response.status);
  }
  if (payload.code !== 200) {
    throw new ApiError(payload.message || '业务处理失败', payload.code);
  }
  return payload.data;
}

/* ------------------------------- 用户 ------------------------------- */
export const userApi = {
  login: (username, password) => request('/users/login', { method: 'POST', body: { username, password } }),
  register: (dto) => request('/users/register', { method: 'POST', body: dto }),
  detail: (id) => request(`/users/${id}`),
  page: (query) => request('/users', { query }),
  changeStatus: (id, status) => request(`/users/${id}/status`, { method: 'PUT', query: { status } }),
};

/* ------------------------------- 商品 ------------------------------- */
export const productApi = {
  page: (query) => request('/products', { query }),
  all: async (status = 1) => {
    const data = await request('/products', { query: { pageNum: 1, pageSize: 200, status } });
    return data.records || [];
  },
  hot: (limit = 4) => request('/products/hot', { query: { limit } }),
  detail: (id) => request(`/products/${id}`),
  create: (dto) => request('/products', { method: 'POST', body: dto }),
  update: (id, dto) => request(`/products/${id}`, { method: 'PUT', body: dto }),
  changeStatus: (id, status) => request(`/products/${id}/status`, { method: 'PUT', query: { status } }),
  remove: (id) => request(`/products/${id}`, { method: 'DELETE' }),
};

/* ------------------------------- 购物车 ------------------------------- */
export const cartApi = {
  list: (userId) => request(`/cart/${userId}`),
  add: (userId, productId, quantity = 1) =>
    request('/cart', { method: 'POST', query: { userId, productId, quantity } }),
  update: (id, patch) => request(`/cart/${id}`, { method: 'PUT', query: patch }),
  remove: (id) => request(`/cart/${id}`, { method: 'DELETE' }),
};

/* ------------------------------- 订单 ------------------------------- */
export const orderApi = {
  create: (dto) => request('/orders', { method: 'POST', body: dto }),
  page: (query) => request('/orders', { query }),
  detail: (orderNo) => request(`/orders/${encodeURIComponent(orderNo)}`),
  pay: (id, payType = 1) => request(`/orders/${id}/pay`, { method: 'PUT', query: { payType } }),
  ship: (id, company, trackingNo) =>
    request(`/orders/${id}/ship`, { method: 'PUT', query: { company, trackingNo } }),
  confirm: (id) => request(`/orders/${id}/confirm`, { method: 'PUT' }),
  cancel: (id) => request(`/orders/${id}/cancel`, { method: 'PUT' }),
  stats: () => request('/orders/stat/summary'),
};

/* ------------------------------- 评价 ------------------------------- */
export const reviewApi = {
  create: (dto) => request('/reviews', { method: 'POST', body: dto }),
  byProduct: (productId, query) => request(`/reviews/product/${productId}`, { query }),
  audit: (id, status) => request(`/reviews/${id}/audit`, { method: 'PUT', query: { status } }),
};

/* ------------------------------- 优惠券 ------------------------------- */
export const couponApi = {
  available: () => request('/coupons'),
  receive: (couponId, userId) => request(`/coupons/${couponId}/receive`, { method: 'POST', query: { userId } }),
  mine: (userId) => request(`/coupons/user/${userId}`),
  create: (dto) => request('/coupons', { method: 'POST', body: dto }),
};

export { request };