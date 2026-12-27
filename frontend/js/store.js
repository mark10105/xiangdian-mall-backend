/* =========================================================================
   全局状态、工具函数、Toast、Modal
   ========================================================================= */
import { cartApi } from './api.js';

const USER_KEY = 'xd_user';
const ADDRESS_KEY = 'xd_address';
const CHECKOUT_KEY = 'xd_checkout';

export const state = {
  user: readUser(),
  cartCount: 0,
  lastProducts: [],
};

export const events = new EventTarget();
export const CART_CHANGED = 'xd:cart-changed';
export const USER_CHANGED = 'xd:user-changed';

function readUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

export function getUser() {
  return state.user;
}

export function setUser(user) {
  state.user = user || null;
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  else localStorage.removeItem(USER_KEY);
  events.dispatchEvent(new CustomEvent(USER_CHANGED, { detail: state.user }));
}

export function clearUser() {
  setUser(null);
  state.cartCount = 0;
  events.dispatchEvent(new CustomEvent(CART_CHANGED, { detail: 0 }));
}

export function isLoggedIn() {
  return Boolean(state.user && state.user.id);
}

export function saveAddress(address) {
  try {
    localStorage.setItem(ADDRESS_KEY, JSON.stringify(address));
  } catch (error) { /* 忽略隐私模式下的写入失败 */ }
}

export function readAddress() {
  try {
    return JSON.parse(localStorage.getItem(ADDRESS_KEY) || '{}');
  } catch (error) {
    return {};
  }
}

export function setCheckout(payload) {
  sessionStorage.setItem(CHECKOUT_KEY, JSON.stringify(payload));
}

export function getCheckout() {
  try {
    return JSON.parse(sessionStorage.getItem(CHECKOUT_KEY) || 'null');
  } catch (error) {
    return null;
  }
}

export function clearCheckout() {
  sessionStorage.removeItem(CHECKOUT_KEY);
}

/* ------------------------------- 格式化 ------------------------------- */
export function money(value) {
  const num = Number(value || 0);
  const fixed = num.toFixed(2);
  const [int, dec] = fixed.split('.');
  return `${int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${dec}`;
}

export function moneyShort(value) {
  const num = Number(value || 0);
  return Number.isInteger(num) ? String(num) : num.toFixed(2);
}

export function formatDate(value, withSeconds = false) {
  if (!value) return '—';
  const text = String(value).replace('T', ' ');
  return withSeconds ? text : text.slice(0, 16);
}

export function formatDateOnly(value) {
  if (!value) return '—';
  return String(value).replace('T', ' ').slice(0, 10);
}

export function escapeHtml(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function truncate(text, length = 40) {
  const str = String(text || '');
  return str.length > length ? `${str.slice(0, length)}…` : str;
}

/* ------------------------------- 枚举文案 ------------------------------- */
export const ORDER_STATUS = {
  0: '待支付',
  1: '已支付',
  2: '已发货',
  3: '已完成',
  4: '已取消',
  5: '已退款',
};

export const ORDER_TABS = [
  { value: '', label: '全部订单' },
  { value: '0', label: '待支付' },
  { value: '1', label: '已支付' },
  { value: '2', label: '已发货' },
  { value: '3', label: '已完成' },
  { value: '4', label: '已取消' },
];

export const PAY_TYPES = {
  1: '支付宝',
  2: '微信支付',
  3: '余额支付',
};

export const PAYMENT_STATUS = { 0: '待支付', 1: '支付成功', 2: '支付失败', 3: '已退款' };

export const LOGISTICS_STATUS = { 0: '待揽收', 1: '运输中', 2: '派送中', 3: '已签收' };

export const USER_COUPON_STATUS = { 0: '未使用', 1: '已使用', 2: '已过期' };

export function orderStatusText(status) {
  return ORDER_STATUS[status] || '未知状态';
}

export function orderStatusClass(status) {
  return `status-${status}`;
}

export function payTypeText(type) {
  return PAY_TYPES[type] || '未选择';
}

/* ------------------------------- 图片 ------------------------------- */
const IMAGE_ALIAS = {
  'p1.png': 'p1.webp',
  'p2.png': 'p2.webp',
  'p3.png': 'p3.webp',
  'p4.png': 'p4.webp',
  'p5.png': 'p5.webp',
  'p6.png': 'p6.webp',
  'r1.png': 'p1.webp',
};

export function imageUrl(path, fallback = 'assets/img/placeholder.svg') {
  if (!path) return fallback;
  const value = String(path).trim();
  if (/^https?:\/\//i.test(value) || value.startsWith('data:')) return value;
  const name = value.split('/').pop();
  const mapped = IMAGE_ALIAS[name] || name.replace(/\.png$/i, '.webp');
  return `assets/img/${mapped}`;
}

export function productImage(product) {
  return imageUrl(product && product.coverImg);
}

const SHOP_NAMES = {
  1: '饷店官方旗舰店',
  2: '山货优选生活馆',
  3: '潮流数码专营店',
};

export function shopName(shopId) {
  return SHOP_NAMES[shopId] || `饷店优选店铺 #${shopId ?? '—'}`;
}

export function shopInitial(shopId) {
  return shopName(shopId).slice(0, 1);
}

/* ------------------------------- 优惠券 ------------------------------- */
export function couponFace(coupon) {
  if (!coupon) return { main: '—', sub: '', kind: 'cut' };
  const name = String(coupon.couponName || '');
  const isDiscount = Number(coupon.couponType) === 2
    || (!coupon.couponType && /折/.test(name) && !(Number(coupon.discountAmount) > 0));
  if (isDiscount) {
    const matched = /(\d+(?:\.\d+)?)\s*折/.exec(name);
    const zhe = matched ? matched[1] : Math.round(Number(coupon.discountRate || 0.9) * 100) / 10;
    return { main: `${zhe}折`, sub: `满 ${moneyShort(coupon.thresholdAmount)} 元可用`, kind: 'discount' };
  }
  return {
    main: `¥${moneyShort(coupon.discountAmount)}`,
    sub: `满 ${moneyShort(coupon.thresholdAmount)} 元可用`,
    kind: 'cut',
  };
}

/* ------------------------------- Toast ------------------------------- */
const TOAST_ICONS = {
  success: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  error: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.01"/></svg>',
  info: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.01"/></svg>',
};

export function toast(message, type = 'info', duration = 2800) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const node = document.createElement('div');
  node.className = `toast ${type}`;
  node.innerHTML = `<span class="ico">${TOAST_ICONS[type] || TOAST_ICONS.info}</span><span>${escapeHtml(message)}</span>`;
  root.appendChild(node);
  requestAnimationFrame(() => node.classList.add('show'));
  window.setTimeout(() => {
    node.classList.remove('show');
    window.setTimeout(() => node.remove(), 260);
  }, duration);
}

/* ------------------------------- Modal ------------------------------- */
let openModalCount = 0;

export function openModal(options = {}) {
  const {
    title = '',
    subtitle = '',
    body = '',
    footer = '',
    width = '',
    dismissible = true,
    onMount = null,
  } = options;
  const root = document.getElementById('modal-root');
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}" ${width ? `style="width:min(${width},100%)"` : ''}>
      <div class="modal-head">
        <div>
          <h3>${escapeHtml(title)}</h3>
          ${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}
        </div>
        <button class="modal-close" type="button" data-modal-close aria-label="关闭">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <div class="modal-body">${body}</div>
      ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
    </div>`;
  root.appendChild(overlay);
  openModalCount += 1;
  const previousOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';

  const close = () => {
    if (!overlay.isConnected) return;
    overlay.classList.remove('show');
    openModalCount = Math.max(0, openModalCount - 1);
    if (openModalCount === 0) document.body.style.overflow = previousOverflow;
    document.removeEventListener('keydown', onKey);
    window.setTimeout(() => overlay.remove(), 220);
    if (typeof options.onClose === 'function') options.onClose();
  };
  const onKey = (event) => {
    if (event.key === 'Escape' && dismissible) close();
  };
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay && dismissible) close();
    if (event.target.closest('[data-modal-close]')) close();
  });
  requestAnimationFrame(() => overlay.classList.add('show'));
  if (onMount) onMount(overlay.querySelector('.modal'), close);
  const firstInput = overlay.querySelector('input, textarea, button.btn');
  if (firstInput) window.setTimeout(() => firstInput.focus({ preventScroll: true }), 80);
  return close;
}

export function confirmAction({ title = '请确认', message = '', confirmText = '确定', cancelText = '取消', danger = false } = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const close = openModal({
      title,
      body: `<p class="confirm-msg">${message}</p>`,
      footer: `
        <button class="btn btn-ghost btn-sm" type="button" data-cancel>${escapeHtml(cancelText)}</button>
        <button class="btn ${danger ? 'btn-primary' : 'btn-dark'} btn-sm" type="button" data-ok>${escapeHtml(confirmText)}</button>`,
      onClose: () => { if (!settled) resolve(false); },
      onMount: (modal, closeFn) => {
        modal.querySelector('[data-cancel]').addEventListener('click', closeFn);
        modal.querySelector('[data-ok]').addEventListener('click', () => {
          settled = true;
          closeFn();
          resolve(true);
        });
      },
    });
    void close;
  });
}

/* ------------------------------- 其他 ------------------------------- */
export function navigate(hash) {
  if (window.location.hash === hash) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = hash;
  }
}

export function debounce(fn, wait = 300) {
  let timer = null;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), wait);
  };
}

export function updateQuery(params) {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [pathPart, queryPart = ''] = raw.split('?');
  const search = new URLSearchParams(queryPart);
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') search.delete(key);
    else search.set(key, String(value));
  });
  const queryString = search.toString();
  const next = `${pathPart}${queryString ? `?${queryString}` : ''}`;
  history.replaceState(null, '', `#${next}`);
}

export async function refreshCartCount() {
  if (!isLoggedIn()) {
    state.cartCount = 0;
    events.dispatchEvent(new CustomEvent(CART_CHANGED, { detail: 0 }));
    return 0;
  }
  try {
    const items = await cartApi.list(state.user.id);
    const count = (items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0);
    state.cartCount = count;
    events.dispatchEvent(new CustomEvent(CART_CHANGED, { detail: count }));
    return count;
  } catch (error) {
    return state.cartCount;
  }
}

export function scrollTop(smooth = false) {
  window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
}