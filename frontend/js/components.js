/* =========================================================================
   公共组件：图标、页头页脚、商品卡、分页、空态、支付/评价弹窗
   ========================================================================= */
import {
  CART_CHANGED, USER_CHANGED, events, getUser, isLoggedIn, clearUser,
  money, moneyShort, escapeHtml, productImage, shopName, orderStatusText,
  orderStatusClass, formatDate, toast, openModal, confirmAction, navigate,
  state, couponFace, formatDateOnly,
} from './store.js';
import { orderApi, reviewApi } from './api.js';

/* ------------------------------- 图标 ------------------------------- */
const ICON_PATHS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/>',
  cart: '<path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 2-1.6L21 8H6"/><circle cx="10" cy="20" r="1.3"/><circle cx="18" cy="20" r="1.3"/>',
  user: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowLeft: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
  package: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
  truck: '<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.6"/><circle cx="17.5" cy="18" r="1.6"/>',
  shield: '<path d="M12 3 5 6v5.5c0 4.4 3 8 7 9.5 4-1.5 7-5.1 7-9.5V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',
  leaf: '<path d="M20 4C10 4 4 9 4 17c0 1.2.2 2.2.6 3C8 12 13 9 20 8"/><path d="M4.6 20C8 14 13 11 20 10"/>',
  headphones: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><path d="M4 14h3v6H5a1 1 0 0 1-1-1v-5ZM20 14h-3v6h2a1 1 0 0 0 1-1v-5Z"/>',
  watch: '<rect x="7" y="6" width="10" height="12" rx="3"/><path d="M9 6V3h6v3M9 18v3h6v-3M12 10v2l1.5 1"/>',
  food: '<path d="M4 10h16a8 8 0 0 1-16 0ZM12 3v4M8 21h8"/>',
  grain: '<path d="M12 21V9M12 9c0-3 2-5 5-5 0 3-2 5-5 5ZM12 9C12 6 10 4 7 4c0 3 2 5 5 5ZM12 15c0-3 2-5 5-5 0 3-2 5-5 5ZM12 15c0-3-2-5-5-5 0 3 2 5 5 5Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9L12 3Z"/>',
  ticket: '<path d="M4 8a2 2 0 0 0 2-2h12a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H6a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4V8Z"/><path d="M13 6v2M13 11v2M13 16v2"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  home: '<path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 4v7h-7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 14h2"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12Z"/><path d="M8 11h.01M12 11h.01M16 11h.01"/>',
  coins: '<circle cx="9" cy="8" r="5"/><path d="M4 9a5 5 0 0 0 9 4"/><circle cx="15" cy="16" r="5"/>',
  spark: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8L3 5Z"/>',
  eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.6"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 6.2A10.9 10.9 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3 3.6M6.7 6.7A16.6 16.6 0 0 0 2 12s3.5 6 10 6a11 11 0 0 0 4.3-.9"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  boxOpen: '<path d="m4 9 8-4 8 4-8 4-8-4Z"/><path d="M4 9v8l8 4 8-4V9M12 13v8"/>',
};

export function icon(name, size = 18, strokeWidth = 1.7) {
  const path = ICON_PATHS[name] || ICON_PATHS.spark;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

/* ------------------------------- 页头 ------------------------------- */
const NAV_LINKS = [
  { href: '#/', label: '首页', match: ['/'] },
  { href: '#/products', label: '全部好物', match: ['/products', '/product'] },
  { href: '#/coupons', label: '领券中心', match: ['/coupons'] },
  { href: '#/orders', label: '我的订单', match: ['/orders', '/order/'] },
  { href: '#/dashboard', label: '运营看板', match: ['/dashboard'] },
  { href: '#/api-docs', label: '接口文档', match: ['/api-docs'] },
];

function userSlotHtml() {
  const user = getUser();
  if (!user) {
    return `<div class="login-actions">
      <a class="btn btn-ghost btn-sm" href="#/login">登录</a>
      <a class="btn btn-primary btn-sm" href="#/register">注册</a>
    </div>`;
  }
  const name = user.nickname || user.username;
  return `<button class="user-chip" type="button" data-user-toggle aria-haspopup="true" aria-expanded="false">
      <span class="avatar">${escapeHtml(String(name).slice(0, 1))}</span>
      <span class="name">${escapeHtml(name)}</span>
      ${icon('chevronDown', 14)}
    </button>
    <div class="user-menu" data-user-menu>
      <a href="#/profile">${icon('user', 15)}个人中心</a>
      <a href="#/orders">${icon('package', 15)}我的订单</a>
      <a href="#/coupons?tab=mine">${icon('ticket', 15)}我的优惠券</a>
      <a href="#/dashboard">${icon('chart', 15)}运营看板</a>
      <div class="divider"></div>
      <button type="button" class="danger" data-logout>${icon('logout', 15)}退出登录</button>
    </div>`;
}

export function renderHeader() {
  const header = document.getElementById('site-header');
  if (!header) return;
  header.innerHTML = `
    <div class="announce">
      <div class="container announce-inner">
        <span>产地直供 · 48 小时内发货 · 满 99 元包邮</span>
        <span class="announce-right">
          <span>软件体系结构 · 实验九</span>
          <a href="http://127.0.0.1:8080/api/products/hot?limit=1" target="_blank" rel="noopener">后端接口</a>
        </span>
      </div>
    </div>
    <header class="site-header">
      <div class="container header-inner">
        <a class="brand" href="#/" aria-label="饷店首页">
          <span class="brand-mark">饷</span>
          <span class="brand-text"><strong>饷店</strong><small>XIANGDIAN</small></span>
        </a>
        <nav class="main-nav" aria-label="主导航">
          ${NAV_LINKS.map((item) => `<a class="nav-link" href="${item.href}" data-nav="${item.href}">${item.label}</a>`).join('')}
        </nav>
        <form class="header-search" id="header-search" role="search">
          ${icon('search', 17)}
          <input type="search" name="q" placeholder="搜索耳机、蜂蜜、手环…" aria-label="搜索商品" autocomplete="off" />
          <button type="submit">搜索</button>
        </form>
        <div class="header-actions">
          <a class="icon-btn cart-link" href="#/cart" aria-label="购物车">
            ${icon('cart', 19)}
            <span class="cart-badge" id="cart-badge">0</span>
          </a>
          <div class="user-slot" id="user-slot">${userSlotHtml()}</div>
        </div>
      </div>
      <nav class="mobile-nav container" aria-label="移动端导航">
        ${NAV_LINKS.map((item) => `<a class="nav-link" href="${item.href}" data-nav="${item.href}">${item.label}</a>`).join('')}
        <a class="nav-link" href="#/cart">购物车</a>
      </nav>
    </header>`;

  const search = header.querySelector('#header-search');
  search.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = search.querySelector('input').value.trim();
    navigate(`#/products${value ? `?q=${encodeURIComponent(value)}` : ''}`);
  });

  header.addEventListener('click', async (event) => {
    const toggle = event.target.closest('[data-user-toggle]');
    if (toggle) {
      const menu = header.querySelector('[data-user-menu]');
      const open = menu.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
      return;
    }
    if (event.target.closest('[data-logout]')) {
      const ok = await confirmAction({
        title: '退出登录',
        message: '退出后购物车、订单等页面需要重新登录才能查看，确定退出吗？',
        confirmText: '退出登录',
        danger: true,
      });
      if (ok) {
        clearUser();
        toast('已退出登录', 'success');
        navigate('#/');
      }
      return;
    }
    if (!event.target.closest('.user-slot')) {
      const menu = header.querySelector('[data-user-menu]');
      if (menu) menu.classList.remove('open');
    }
    const link = event.target.closest('a[href^="#/"]');
    if (link) {
      const menu = header.querySelector('[data-user-menu]');
      if (menu) menu.classList.remove('open');
    }
  });

  document.addEventListener('click', (event) => {
    if (!event.target.closest('.user-slot')) {
      const menu = header.querySelector('[data-user-menu]');
      if (menu) menu.classList.remove('open');
    }
  });

  updateHeader();
}

export function updateHeader() {
  const header = document.getElementById('site-header');
  if (!header) return;
  const slot = header.querySelector('#user-slot');
  if (slot) slot.innerHTML = userSlotHtml();
  const badge = header.querySelector('#cart-badge');
  if (badge) {
    badge.textContent = state.cartCount > 99 ? '99+' : String(state.cartCount);
    badge.classList.toggle('show', state.cartCount > 0);
  }
  const path = window.location.hash.replace(/^#/, '').split('?')[0] || '/';
  header.querySelectorAll('[data-nav]').forEach((link) => {
    const href = link.dataset.nav.replace(/^#/, '');
    const active = href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`);
    link.classList.toggle('active', active);
  });
}

export function renderFooter() {
  const footer = document.getElementById('site-footer');
  if (!footer) return;
  footer.innerHTML = `
    <footer class="site-footer">
      <div class="container footer-main">
        <div class="footer-brand">
          <a class="brand" href="#/">
            <span class="brand-mark">饷</span>
            <span class="brand-text"><strong>饷店</strong><small>XIANGDIAN</small></span>
          </a>
          <p class="footer-desc">把产地的好物，直接送到家。数码配件、智能穿戴、生鲜食品与粮油副食，一件也发，全程可查。</p>
        </div>
        <div class="footer-col">
          <h4>逛饷店</h4>
          <a href="#/">首页</a>
          <a href="#/products">全部商品</a>
          <a href="#/coupons">领券中心</a>
          <a href="#/cart">购物车</a>
        </div>
        <div class="footer-col">
          <h4>我的</h4>
          <a href="#/orders">我的订单</a>
          <a href="#/coupons?tab=mine">我的优惠券</a>
          <a href="#/profile">个人中心</a>
          <a href="#/dashboard">运营看板</a>
        </div>
        <div class="footer-col">
          <h4>关于本实验</h4>
          <a href="http://127.0.0.1:8080/api/products/hot?limit=1" target="_blank" rel="noopener">后端接口（8080）</a>
          <a href="#/api-docs">接口文档</a>
          <a href="#/login">登录 / 注册</a>
          <span class="tiny" style="display:block;padding:5px 0;color:rgba(247,243,236,.45)">Spring Boot 2.7 · MyBatis-Plus</span>
        </div>
      </div>
    </footer>`;
}

/* ------------------------------- 商品卡 ------------------------------- */
export function productCard(product, options = {}) {
  const { compact = false } = options;
  const soldOut = Number(product.stock) <= 0;
  const offShelf = Number(product.status) === 0;
  const disabled = soldOut || offShelf;
  return `
    <article class="product-card${compact ? ' compact' : ''}">
      <a class="product-media" href="#/product/${product.id}" aria-label="${escapeHtml(product.productName)}">
        <img src="${productImage(product)}" alt="${escapeHtml(product.productName)}" loading="lazy" />
        ${offShelf ? '<span class="product-tag soldout">已下架</span>' : soldOut ? '<span class="product-tag soldout">暂时售罄</span>' : `<span class="product-tag">${escapeHtml(product.category || '饷店优选')}</span>`}
      </a>
      <div class="product-body">
        <span class="product-cat">${escapeHtml(product.category || '饷店优选')}</span>
        <a class="product-name" href="#/product/${product.id}">${escapeHtml(product.productName)}</a>
        <div class="product-meta">
          <span class="price"><span class="cur">¥</span><span class="num">${moneyShort(product.price)}</span></span>
          <span class="product-sales">已售 ${Number(product.sales || 0)}</span>
        </div>
        <div class="product-foot">
          <span class="stock-tag ${Number(product.stock) <= 10 ? 'low' : ''}">${offShelf ? '已下架' : soldOut ? '库存 0' : `库存 ${Number(product.stock)}`}</span>
          <button class="add-mini" type="button" data-add-cart="${product.id}" ${disabled ? 'disabled' : ''} aria-label="加入购物车">
            ${icon('plus', 15)}
          </button>
        </div>
      </div>
    </article>`;
}

export function skeletonGrid(count = 4) {
  return `<div class="product-grid">${Array.from({ length: count }, () => '<div class="skeleton skeleton-card"></div>').join('')}</div>`;
}

export function sectionHead({ eyebrow, title, desc = '', moreHref = '', moreLabel = '查看全部' }) {
  return `<div class="section-head">
    <div>
      <div class="section-eyebrow">${escapeHtml(eyebrow)}</div>
      <h2 class="section-title">${escapeHtml(title)}</h2>
      ${desc ? `<p class="section-desc">${escapeHtml(desc)}</p>` : ''}
    </div>
    ${moreHref ? `<a class="section-more" href="${moreHref}">${escapeHtml(moreLabel)} ${icon('arrowRight', 14)}</a>` : ''}
  </div>`;
}

/* ------------------------------- 状态组件 ------------------------------- */
export function emptyState({ iconName = 'boxOpen', title = '这里空空如也', desc = '', actionLabel = '', actionHref = '#/' } = {}) {
  return `<div class="empty-state">
    <div class="empty-icon">${icon(iconName, 30, 1.4)}</div>
    <h3>${escapeHtml(title)}</h3>
    ${desc ? `<p>${escapeHtml(desc)}</p>` : ''}
    ${actionLabel ? `<a class="btn btn-primary" href="${actionHref}">${escapeHtml(actionLabel)}</a>` : ''}
  </div>`;
}

export function loadingBlock(text = '正在加载…') {
  return `<div class="loading-block"><div class="spinner"></div>${escapeHtml(text)}</div>`;
}

export function errorBlock(message, { retry = true } = {}) {
  return `<div class="error-box">
    <p>${escapeHtml(message)}</p>
    ${retry ? `<button class="btn btn-ghost btn-sm" type="button" data-retry>${icon('refresh', 15)}重新加载</button>` : ''}
  </div>`;
}

export function stars(rating, size = 13) {
  const value = Math.round(Number(rating || 0));
  return `<span class="stars" aria-label="${value} 星" style="display:inline-flex;gap:2px;color:var(--gold)">${
    Array.from({ length: 5 }, (_, index) => `<span style="opacity:${index < value ? 1 : 0.22};display:inline-flex">${icon('star', size, 1.6)}</span>`).join('')
  }</span>`;
}

export function statusBadge(status) {
  return `<span class="status-badge ${orderStatusClass(status)}">${orderStatusText(status)}</span>`;
}

export function pagination(current, pages, total) {
  const page = Number(current) || 1;
  const max = Number(pages) || 1;
  if (max <= 1) return '';
  const items = [];
  const push = (value) => items.push(`<button class="page-btn ${value === page ? 'active' : ''}" type="button" data-page="${value}" ${value === page ? 'aria-current="page"' : ''}>${value}</button>`);
  const ellipsis = () => items.push('<span class="page-ellipsis">…</span>');
  const windowStart = Math.max(2, page - 1);
  const windowEnd = Math.min(max - 1, page + 1);
  push(1);
  if (windowStart > 2) ellipsis();
  for (let index = windowStart; index <= windowEnd; index += 1) push(index);
  if (windowEnd < max - 1) ellipsis();
  if (max > 1) push(max);
  return `<nav class="pagination" aria-label="分页">
    <button class="page-btn" type="button" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>上一页</button>
    ${items.join('')}
    <button class="page-btn" type="button" data-page="${page + 1}" ${page >= max ? 'disabled' : ''}>下一页</button>
    <span class="small muted" style="margin-left:8px">共 ${Number(total) || 0} 条</span>
  </nav>`;
}

/* ------------------------------- 支付弹窗 ------------------------------- */
export function openPayModal(order, onSuccess) {
  const amount = money(order.payAmount);
  openModal({
    title: '收银台',
    subtitle: `订单号 ${order.orderNo}`,
    body: `
      <div class="pay-amount"><small>¥</small>${amount}</div>
      <div class="pay-methods" role="radiogroup" aria-label="支付方式">
        <label class="pay-method"><input type="radio" name="payType" value="1" checked /><span>${icon('wallet', 20)}支付宝</span></label>
        <label class="pay-method"><input type="radio" name="payType" value="2" /><span>${icon('chat', 20)}微信支付</span></label>
        <label class="pay-method"><input type="radio" name="payType" value="3" /><span>${icon('coins', 20)}余额支付</span></label>
      </div>
      <p class="check-line">${icon('shield', 14)} 演示环境不产生真实扣款，点击确认即调用支付接口。</p>`,
    footer: `<button class="btn btn-ghost btn-sm" type="button" data-modal-close>取消</button>
      <button class="btn btn-primary btn-sm" type="button" data-pay-submit>确认支付 ¥${amount}</button>`,
    onMount: (modal, close) => {
      const submit = modal.querySelector('[data-pay-submit]');
      submit.addEventListener('click', async () => {
        const payType = Number(modal.querySelector('input[name="payType"]:checked').value);
        submit.disabled = true;
        submit.textContent = '支付中…';
        try {
          await orderApi.pay(order.id, payType);
          close();
          toast('支付成功', 'success');
          if (typeof onSuccess === 'function') await onSuccess();
        } catch (error) {
          toast(error.message, 'error');
          submit.disabled = false;
          submit.textContent = `确认支付 ¥${amount}`;
        }
      });
    },
  });
}

/* ------------------------------- 评价弹窗 ------------------------------- */
export function openReviewModal(item, onSuccess) {
  let rating = 5;
  let anonymous = 0;
  openModal({
    title: '发表评价',
    subtitle: escapeHtml(item.productName || '这件商品'),
    body: `
      <form class="review-form" id="review-form" novalidate>
        <div class="field">
          <label>整体评分</label>
          <div class="star-picker" role="radiogroup" aria-label="评分">
            ${Array.from({ length: 5 }, (_, index) => `<button class="star-btn ${index < rating ? 'on' : ''}" type="button" data-star="${index + 1}" aria-label="${index + 1} 星">${icon('star', 26, 1.7)}</button>`).join('')}
          </div>
        </div>
        <div class="field">
          <label for="review-content">评价内容</label>
          <textarea class="textarea" id="review-content" maxlength="500" placeholder="说说商品的质量、发货速度或使用感受…"></textarea>
          <span class="tiny muted">最多 500 字，提交后立即发布。</span>
        </div>
        <label class="check-line"><input type="checkbox" class="checkbox" id="review-anonymous" /> 匿名评价（其他用户看不到你的昵称）</label>
      </form>`,
    footer: `<button class="btn btn-ghost btn-sm" type="button" data-modal-close>取消</button>
      <button class="btn btn-primary btn-sm" type="button" data-review-submit>提交评价</button>`,
    onMount: (modal, close) => {
      modal.querySelectorAll('[data-star]').forEach((button) => {
        button.addEventListener('click', () => {
          rating = Number(button.dataset.star);
          modal.querySelectorAll('[data-star]').forEach((node) => {
            node.classList.toggle('on', Number(node.dataset.star) <= rating);
          });
        });
      });
      modal.querySelector('[data-review-submit]').addEventListener('click', async (event) => {
        const submit = event.currentTarget;
        const content = modal.querySelector('#review-content').value.trim();
        anonymous = modal.querySelector('#review-anonymous').checked ? 1 : 0;
        if (!content) {
          toast('请填写评价内容', 'info');
          return;
        }
        submit.disabled = true;
        submit.textContent = '提交中…';
        try {
          await reviewApi.create({
            orderItemId: item.orderItemId,
            rating,
            content,
            anonymous,
          });
          close();
          toast('评价发布成功，感谢分享', 'success');
          if (typeof onSuccess === 'function') await onSuccess();
        } catch (error) {
          toast(error.message, 'error');
          submit.disabled = false;
          submit.textContent = '提交评价';
        }
      });
    },
  });
}

/* ------------------------------- 优惠券卡 ------------------------------- */
export function couponTile(coupon, { claimed = false, actionLabel = '立即领取', actionAttr = '', showProgress = true } = {}) {
  const face = couponFace(coupon);
  const total = Number(coupon.totalCount || 0);
  const remain = Number(coupon.remainCount || 0);
  const percent = total > 0 ? Math.max(4, Math.round((remain / total) * 100)) : 100;
  return `<article class="coupon-tile">
    <div class="coupon-tile-top">
      <div class="big">${face.kind === 'discount' ? `<span class="off">${face.main}</span>` : `<span class="sym">¥</span><span class="num">${moneyShort(coupon.discountAmount)}</span>`}</div>
      <div class="info">
        <h3>${escapeHtml(coupon.couponName)}</h3>
        <p>${escapeHtml(face.sub)}</p>
        <p>${formatDateOnly(coupon.startTime)} 至 ${formatDateOnly(coupon.endTime)}</p>
      </div>
    </div>
    ${showProgress ? `<div style="padding:0 20px 12px"><div class="progress"><i style="width:${percent}%"></i></div><div class="tiny muted" style="margin-top:5px">剩余 ${remain} / ${total} 张</div></div>` : ''}
    <div class="coupon-tile-bottom">
      <span>${claimed ? '已领取，可在结算时使用' : '每人限领 1 张'}</span>
      <button class="btn btn-soft btn-xs" type="button" ${claimed ? 'disabled' : ''} ${actionAttr}>${claimed ? '已领取' : escapeHtml(actionLabel)}</button>
    </div>
  </article>`;
}

export function myCouponTile(userCoupon) {
  const status = Number(userCoupon.status);
  const label = status === 0 ? '未使用' : status === 1 ? '已使用' : '已过期';
  const face = couponFace(userCoupon);
  return `<article class="coupon-tile ${status === 0 ? '' : 'used'}">
    <span class="stamp">${label}</span>
    <div class="coupon-tile-top">
      <div class="big">${face.kind === 'discount' ? `<span class="off">${face.main}</span>` : `<span class="sym">¥</span><span class="num">${moneyShort(userCoupon.discountAmount || 0)}</span>`}</div>
      <div class="info">
        <h3>${escapeHtml(userCoupon.couponName || '优惠券')}</h3>
        <p>${escapeHtml(face.sub)}</p>
        <p>领取于 ${formatDate(userCoupon.receiveTime)}</p>
      </div>
    </div>
    <div class="coupon-tile-bottom">
      <span>${status === 0 ? '结算时可抵扣' : status === 1 ? `使用时间 ${formatDate(userCoupon.useTime)}` : '已超出有效期'}</span>
      ${status === 0 ? '<a class="link-btn" href="#/products">去使用 →</a>' : `<span>${label}</span>`}
    </div>
  </article>`;
}

export function initGlobalListeners() {
  events.addEventListener(CART_CHANGED, () => updateHeader());
  events.addEventListener(USER_CHANGED, () => updateHeader());
}

export function addToCart(productId, quantity = 1, options = {}) {
  const { silent = false } = options;
  if (!isLoggedIn()) {
    toast('请先登录后再加入购物车', 'info');
    navigate(`#/login?redirect=${encodeURIComponent(window.location.hash || '#/')}`);
    return Promise.resolve(false);
  }
  return import('./api.js').then(async ({ cartApi }) => {
    try {
      await cartApi.add(getUser().id, productId, quantity);
      const { refreshCartCount } = await import('./store.js');
      await refreshCartCount();
      if (!silent) toast('已加入购物车', 'success');
      return true;
    } catch (error) {
      toast(error.message, 'error');
      return false;
    }
  });
}

export function openImage(src, alt = '') {
  openModal({
    title: '商品图片',
    body: `<img src="${src}" alt="${escapeHtml(alt)}" style="width:100%;border-radius:14px" />`,
    width: '560px',
  });
}