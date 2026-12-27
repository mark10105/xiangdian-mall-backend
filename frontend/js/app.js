/* =========================================================================
   应用入口：Hash 路由 + 全局事件
   ========================================================================= */
import {
  renderHeader, renderFooter, updateHeader, initGlobalListeners, addToCart, errorBlock,
} from './components.js';
import {
  getUser, refreshCartCount, scrollTop, toast,
} from './store.js';
import * as home from './pages/home.js';
import * as products from './pages/products.js';
import * as productDetail from './pages/product-detail.js';
import * as cart from './pages/cart.js';
import * as checkout from './pages/checkout.js';
import * as orders from './pages/orders.js';
import * as orderDetail from './pages/order-detail.js';
import * as coupons from './pages/coupons.js';
import * as profile from './pages/profile.js';
import * as dashboard from './pages/dashboard.js';
import * as apiDocs from './pages/api-docs.js';
import * as login from './pages/login.js';
import * as register from './pages/register.js';

const ROUTES = [
  { path: '/', page: home, title: '首页', authLayout: false },
  { path: '/products', page: products, title: '全部好物' },
  { path: '/product/:id', page: productDetail, title: '商品详情' },
  { path: '/cart', page: cart, title: '购物车', auth: true },
  { path: '/checkout', page: checkout, title: '确认订单', auth: true },
  { path: '/orders', page: orders, title: '我的订单', auth: true },
  { path: '/order/:orderNo', page: orderDetail, title: '订单详情', auth: true },
  { path: '/coupons', page: coupons, title: '优惠券' },
  { path: '/profile', page: profile, title: '个人中心', auth: true },
  { path: '/dashboard', page: dashboard, title: '运营看板' },
  { path: '/api-docs', page: apiDocs, title: '接口文档' },
  { path: '/login', page: login, title: '登录', authLayout: true },
  { path: '/register', page: register, title: '注册', authLayout: true },
];

function parseHash() {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [pathPart, queryPart = ''] = raw.split('?');
  return {
    path: pathPart || '/',
    query: new URLSearchParams(queryPart),
    raw,
  };
}

function matchRoute(path) {
  const segments = path.split('/').filter(Boolean);
  for (const route of ROUTES) {
    const routeSegments = route.path.split('/').filter(Boolean);
    if (routeSegments.length !== segments.length) continue;
    const params = {};
    let matched = true;
    for (let index = 0; index < routeSegments.length; index += 1) {
      const expected = routeSegments[index];
      const actual = segments[index];
      if (expected.startsWith(':')) {
        params[expected.slice(1)] = decodeURIComponent(actual);
      } else if (expected !== actual) {
        matched = false;
        break;
      }
    }
    if (matched) return { route, params };
  }
  return null;
}

let renderToken = 0;

async function renderRoute() {
  const { path, query, raw } = parseHash();
  const matched = matchRoute(path);
  const page = document.getElementById('page');
  const token = ++renderToken;

  if (!matched) {
    document.title = '页面不存在 · 饷店';
    document.body.classList.remove('auth-mode');
    page.innerHTML = `
      <div class="container">
        <div class="empty-state" style="min-height:56vh;display:flex;flex-direction:column;justify-content:center">
          <div class="empty-icon">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1 1-1.1 1.8M12 17h.01"/></svg>
          </div>
          <h3>这个页面走丢了</h3>
          <p>地址可能输入有误，回首页继续逛逛吧。</p>
          <a class="btn btn-primary" href="#/">回到首页</a>
        </div>
      </div>`;
    updateHeader();
    return;
  }

  const { route, params } = matched;
  if (route.auth && !getUser()) {
    toast('请先登录', 'info');
    window.location.hash = `#/login?redirect=${encodeURIComponent(raw || '#/')}`;
    return;
  }

  document.body.classList.toggle('auth-mode', Boolean(route.authLayout));
  document.title = `${route.title} · 饷店`;
  updateHeader();
  page.innerHTML = '';
  const view = document.createElement('div');
  view.className = 'route-view';
  page.appendChild(view);
  scrollTop();

  try {
    await route.page.render(view, { params, query, path, raw });
  } catch (error) {
    if (token !== renderToken) return;
    view.innerHTML = `<div class="container" style="padding-top:48px">${errorBlock(error.message || '页面渲染失败')}</div>`;
  }
}

function bindGlobalEvents() {
  document.addEventListener('click', async (event) => {
    const addButton = event.target.closest('[data-add-cart]');
    if (addButton && !addButton.disabled) {
      event.preventDefault();
      addButton.disabled = true;
      const ok = await addToCart(Number(addButton.dataset.addCart), 1);
      addButton.disabled = false;
      if (ok) {
        addButton.style.background = 'var(--green)';
        addButton.style.borderColor = 'var(--green)';
        addButton.style.color = '#fff';
        window.setTimeout(() => {
          addButton.style.background = '';
          addButton.style.borderColor = '';
          addButton.style.color = '';
        }, 900);
      }
      return;
    }
    if (event.target.closest('[data-retry]')) {
      renderRoute();
    }
  });

  window.addEventListener('hashchange', renderRoute);
}

async function boot() {
  renderHeader();
  renderFooter();
  initGlobalListeners();
  bindGlobalEvents();
  if (!window.location.hash) window.location.hash = '#/';
  await renderRoute();
  await refreshCartCount();
}

boot();