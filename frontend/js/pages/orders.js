/* ------------------------------- 我的订单 ------------------------------- */
import { orderApi, productApi } from '../api.js';
import {
  getUser, escapeHtml, money, formatDate, toast, confirmAction, imageUrl, ORDER_TABS,
} from '../store.js';
import {
  icon, statusBadge, pagination, emptyState, errorBlock, loadingBlock, openPayModal,
} from '../components.js';

const PAGE_SIZE = 5;

export async function render(root, ctx) {
  const user = getUser();
  const activeStatus = ctx.query.get('status') ?? '';
  const pageNum = Math.max(1, Number(ctx.query.get('page') || 1));

  root.innerHTML = `<div class="container">${loadingBlock('正在加载订单…')}</div>`;

  let page;
  try {
    page = await orderApi.page({
      userId: user.id,
      status: activeStatus === '' ? undefined : Number(activeStatus),
      pageNum,
      pageSize: PAGE_SIZE,
    });
  } catch (error) {
    root.innerHTML = `<div class="container" style="padding-top:40px">${errorBlock(`订单加载失败：${error.message}`)}</div>`;
    return;
  }

  const records = page.records || [];
  const details = await Promise.allSettled(records.map((order) => orderApi.detail(order.orderNo)));
  const detailMap = new Map();
  details.forEach((result, index) => {
    if (result.status === 'fulfilled' && result.value) detailMap.set(records[index].orderNo, result.value);
  });

  const productIds = [...new Set(
    [...detailMap.values()].flatMap((detail) => (detail.items || []).map((item) => item.productId)),
  )];
  const productResults = await Promise.allSettled(productIds.map((id) => productApi.detail(id)));
  const productMap = new Map();
  productResults.forEach((result, index) => {
    if (result.status === 'fulfilled' && result.value) productMap.set(productIds[index], result.value);
  });

  root.innerHTML = `
    <div class="container">
      <div class="page-head">
        <nav class="breadcrumb"><a href="#/">首页</a><span class="sep">/</span><span>我的订单</span></nav>
        <h1>我的订单</h1>
        <p>订单状态由后端状态机驱动：待支付 → 已支付 → 已发货 → 已完成，取消后库存与优惠券会回滚。</p>
      </div>
      <div class="tabs-bar" role="tablist">
        ${ORDER_TABS.map((tab) => `<button class="tab ${String(tab.value) === String(activeStatus) ? 'active' : ''}" type="button" data-status="${tab.value}" role="tab">${tab.label}</button>`).join('')}
      </div>
      <div id="order-list">
        ${records.length ? records.map((order) => orderCard(order, detailMap.get(order.orderNo), productMap)).join('') : emptyState({
          iconName: 'package',
          title: activeStatus === '' ? '还没有订单' : '这个状态下没有订单',
          desc: '挑一件喜欢的好物，下单后就能在这里跟踪进度。',
          actionLabel: '去逛逛',
          actionHref: '#/products',
        })}
      </div>
      ${pagination(page.current || pageNum, page.pages || 1, page.total || 0)}
    </div>`;

  root.querySelectorAll('[data-status]').forEach((tab) => {
    tab.addEventListener('click', () => {
      const status = tab.dataset.status;
      window.location.hash = `#/orders${status === '' ? '' : `?status=${status}`}`;
    });
  });

  root.querySelectorAll('[data-page]').forEach((button) => {
    button.addEventListener('click', () => {
      const query = new URLSearchParams();
      if (activeStatus !== '') query.set('status', activeStatus);
      query.set('page', button.dataset.page);
      window.location.hash = `#/orders?${query.toString()}`;
    });
  });

  root.querySelectorAll('[data-pay]').forEach((button) => {
    button.addEventListener('click', () => {
      const order = records.find((item) => String(item.id) === button.dataset.pay);
      if (!order) return;
      openPayModal(order, async () => render(root, ctx));
    });
  });

  root.querySelectorAll('[data-cancel]').forEach((button) => {
    button.addEventListener('click', async () => {
      const order = records.find((item) => String(item.id) === button.dataset.cancel);
      if (!order) return;
      const ok = await confirmAction({
        title: '取消订单',
        message: `确定取消订单 ${escapeHtml(order.orderNo)} 吗？<br />取消后库存会归还，已使用的优惠券会退回。`,
        confirmText: '取消订单',
        danger: true,
      });
      if (!ok) return;
      try {
        await orderApi.cancel(order.id);
        toast('订单已取消，库存与优惠券已回滚', 'success');
        await render(root, ctx);
      } catch (error) {
        toast(error.message, 'error');
      }
    });
  });

  root.querySelectorAll('[data-confirm]').forEach((button) => {
    button.addEventListener('click', async () => {
      const order = records.find((item) => String(item.id) === button.dataset.confirm);
      if (!order) return;
      const ok = await confirmAction({
        title: '确认收货',
        message: `确认已经收到订单 ${escapeHtml(order.orderNo)} 的商品了吗？确认后订单将变为已完成，可以发表评价。`,
        confirmText: '确认收货',
      });
      if (!ok) return;
      try {
        await orderApi.confirm(order.id);
        toast('确认收货成功，去评价一下吧', 'success');
        await render(root, ctx);
      } catch (error) {
        toast(error.message, 'error');
      }
    });
  });
}

function orderCard(order, detail, productMap) {
  const items = (detail && detail.items) || [];
  const totalQty = items.reduce((sum, item) => sum + Number(item.quantity), 0);
  const names = items.map((item) => item.productName).join(' / ');
  const thumbs = items.slice(0, 3).map((item) => {
    const product = productMap.get(item.productId);
    const src = imageUrl(product && product.coverImg);
    return `<img src="${src}" alt="${escapeHtml(item.productName)}" loading="lazy" />`;
  }).join('');
  const more = items.length > 3 ? `<span class="more">+${items.length - 3}</span>` : '';
  const status = Number(order.status);
  const actions = [];
  if (status === 0) {
    actions.push(`<button class="btn btn-primary btn-sm" type="button" data-pay="${order.id}">去支付</button>`);
    actions.push(`<button class="btn btn-ghost btn-sm" type="button" data-cancel="${order.id}">取消订单</button>`);
  }
  if (status === 2) {
    actions.push(`<button class="btn btn-primary btn-sm" type="button" data-confirm="${order.id}">确认收货</button>`);
  }
  if (status === 3) {
    actions.push(`<a class="btn btn-soft btn-sm" href="#/order/${encodeURIComponent(order.orderNo)}">去评价</a>`);
  }
  actions.push(`<a class="btn btn-ghost btn-sm" href="#/order/${encodeURIComponent(order.orderNo)}">查看详情</a>`);

  return `<article class="order-card">
    <div class="order-card-head">
      <div style="display:flex;flex-wrap:wrap;align-items:center;gap:14px">
        <span class="no">订单号 ${escapeHtml(order.orderNo)}</span>
        <span>${formatDate(order.createTime)}</span>
      </div>
      <div class="right">${statusBadge(order.status)}</div>
    </div>
    <div class="order-card-body">
      <div class="order-thumbs">${thumbs}${more}</div>
      <div class="order-info">
        <div class="names">${escapeHtml(names || '订单商品')}</div>
        <div class="time">共 ${totalQty} 件商品${order.remark ? ` · 备注：${escapeHtml(order.remark)}` : ''}</div>
      </div>
    </div>
    <div class="order-card-foot">
      <span class="order-total">${items.length ? `商品 ${items.length} 种 · ` : ''}实付 <strong>¥${money(order.payAmount)}</strong></span>
      <div class="order-actions">${actions.join('')}</div>
    </div>
  </article>`;
}