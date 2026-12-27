/* ------------------------------- 个人中心 ------------------------------- */
import { userApi, orderApi, couponApi, cartApi } from '../api.js';
import {
  getUser, setUser, escapeHtml, formatDate, toast, confirmAction, clearUser, navigate,
  USER_COUPON_STATUS,
} from '../store.js';
import { icon, errorBlock, loadingBlock } from '../components.js';

export async function render(root) {
  root.innerHTML = `<div class="container">${loadingBlock('正在加载个人信息…')}</div>`;
  const cached = getUser();

  let user = cached;
  let orderTotal = 0;
  let couponUnused = 0;
  let cartCount = 0;
  try {
    const [profile, orders, coupons, cart] = await Promise.all([
      userApi.detail(cached.id),
      orderApi.page({ userId: cached.id, pageNum: 1, pageSize: 1 }),
      couponApi.mine(cached.id).catch(() => []),
      cartApi.list(cached.id).catch(() => []),
    ]);
    user = profile || cached;
    setUser(user);
    orderTotal = Number(orders.total || 0);
    couponUnused = (coupons || []).filter((item) => Number(item.status) === 0).length;
    cartCount = (cart || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  } catch (error) {
    root.innerHTML = `<div class="container" style="padding-top:40px">${errorBlock(`个人信息加载失败：${error.message}`)}</div>`;
    return;
  }

  const name = user.nickname || user.username;
  const normal = Number(user.status) === 1;

  root.innerHTML = `
    <div class="container">
      <div class="page-head">
        <nav class="breadcrumb"><a href="#/">首页</a><span class="sep">/</span><span>个人中心</span></nav>
        <h1>个人中心</h1>
      </div>

      <section class="profile-hero">
        <span class="avatar avatar-lg">${escapeHtml(String(name).slice(0, 1))}</span>
        <div class="who">
          <h1>${escapeHtml(name)}</h1>
          <div class="username">@${escapeHtml(user.username)} · 会员编号 XD-${String(user.id).padStart(4, '0')}</div>
          <div class="pills">
            <span class="pill ${normal ? 'ok' : ''}">${normal ? '账号正常' : '账号已禁用'}</span>
            <span class="pill">注册于 ${formatDate(user.createTime).slice(0, 10)}</span>
            <span class="pill">${escapeHtml(user.email || '未填写邮箱')}</span>
          </div>
        </div>
        <div class="order-actions">
          <a class="btn btn-primary" href="#/products">继续购物</a>
          <button class="btn btn-ghost" type="button" id="logout">退出登录</button>
        </div>
      </section>

      <div class="stats-grid">
        <a class="stat-card" href="#/orders"><span>我的订单</span><strong>${orderTotal}</strong><small>全部状态订单数</small></a>
        <a class="stat-card" href="#/coupons?tab=mine"><span>可用优惠券</span><strong>${couponUnused}</strong><small>未使用</small></a>
        <a class="stat-card" href="#/cart"><span>购物车</span><strong>${cartCount}</strong><small>件商品</small></a>
        <div class="stat-card"><span>账号状态</span><strong style="font-size:26px">${normal ? '正常' : '禁用'}</strong><small>status = ${user.status}</small></div>
      </div>

      <div class="profile-grid">
        <section class="panel">
          <div class="panel-title"><h2>账号资料</h2><span class="hint">数据来自 GET /api/users/${user.id}</span></div>
          <div class="info-list">
            <div class="info-row"><span class="k">用户名</span><span class="v">${escapeHtml(user.username)}</span></div>
            <div class="info-row"><span class="k">昵称</span><span class="v">${escapeHtml(user.nickname || '—')}</span></div>
            <div class="info-row"><span class="k">手机号</span><span class="v">${escapeHtml(user.phone || '—')}</span></div>
            <div class="info-row"><span class="k">邮箱</span><span class="v">${escapeHtml(user.email || '—')}</span></div>
            <div class="info-row"><span class="k">注册时间</span><span class="v">${formatDate(user.createTime, true)}</span></div>
            <div class="info-row"><span class="k">更新时间</span><span class="v">${formatDate(user.updateTime, true)}</span></div>
          </div>
          <p class="summary-note" style="margin-top:14px">${icon('shield', 13)} 密码使用 MD5 存储，接口响应不会回传密码字段。</p>
        </section>

        <section class="panel">
          <div class="panel-title"><h2>快捷入口</h2><span class="hint">常用页面</span></div>
          <div class="quick-grid">
            <a class="quick-link" href="#/orders"><span class="ico">${icon('package', 18)}</span><div><strong>我的订单</strong><span>查看物流与状态</span></div></a>
            <a class="quick-link" href="#/coupons?tab=mine"><span class="ico">${icon('ticket', 18)}</span><div><strong>我的优惠券</strong><span>未使用 ${couponUnused} 张</span></div></a>
            <a class="quick-link" href="#/cart"><span class="ico">${icon('cart', 18)}</span><div><strong>购物车</strong><span>${cartCount} 件待结算</span></div></a>
            <a class="quick-link" href="#/dashboard"><span class="ico">${icon('chart', 18)}</span><div><strong>运营看板</strong><span>订单状态统计</span></div></a>
            <a class="quick-link" href="#/products"><span class="ico">${icon('boxOpen', 18)}</span><div><strong>全部好物</strong><span>按分类挑选</span></div></a>
            <a class="quick-link" href="#/coupons"><span class="ico">${icon('spark', 18)}</span><div><strong>领券中心</strong><span>先领券再下单</span></div></a>
          </div>
          <div class="divider-line"></div>
          <p class="small muted">演示账号：zhangwei / 123456、lina / 123456。账号 wangfang 已被禁用，登录会返回业务码 1005。</p>
        </section>
      </div>
    </div>`;

  root.querySelector('#logout').addEventListener('click', async () => {
    const ok = await confirmAction({
      title: '退出登录',
      message: '退出后需要重新登录才能查看订单与购物车，确定退出吗？',
      confirmText: '退出登录',
      danger: true,
    });
    if (!ok) return;
    clearUser();
    toast('已退出登录', 'success');
    navigate('#/');
  });
}