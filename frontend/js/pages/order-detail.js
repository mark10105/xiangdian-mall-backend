/* ------------------------------- 订单详情 ------------------------------- */
import { orderApi, productApi, cartApi, reviewApi } from '../api.js';
import {
  escapeHtml, money, formatDate, toast, confirmAction, orderStatusText, payTypeText,
  PAYMENT_STATUS, LOGISTICS_STATUS, refreshCartCount, navigate, getUser, imageUrl,
} from '../store.js';
import {
  icon, errorBlock, loadingBlock, openPayModal, openReviewModal,
} from '../components.js';

export async function render(root, ctx) {
  const orderNo = ctx.params.orderNo;
  root.innerHTML = `<div class="container">${loadingBlock('正在加载订单详情…')}</div>`;

  let detail;
  try {
    detail = await orderApi.detail(orderNo);
  } catch (error) {
    root.innerHTML = `<div class="container" style="padding-top:40px">
      ${errorBlock(`订单详情加载失败：${error.message}`)}
      <div style="text-align:center;margin-top:18px"><a class="btn btn-ghost" href="#/orders">返回订单列表</a></div>
    </div>`;
    return;
  }

  const order = detail.order || {};
  const items = detail.items || [];
  const payment = detail.payment || null;
  const logistics = detail.logistics || null;
  const status = Number(order.status);

  const productResults = await Promise.allSettled(items.map((item) => productApi.detail(item.productId)));
  const productMap = new Map();
  productResults.forEach((result, index) => {
    if (result.status === 'fulfilled' && result.value) productMap.set(items[index].productId, result.value);
  });

  const reviewedItems = new Set();
  if (status === 3 && items.length) {
    const reviewResults = await Promise.allSettled(
      items.map((item) => reviewApi.byProduct(item.productId, { pageNum: 1, pageSize: 100 })),
    );
    reviewResults.forEach((result) => {
      if (result.status !== 'fulfilled' || !result.value) return;
      (result.value.records || []).forEach((review) => reviewedItems.add(Number(review.orderItemId)));
    });
  }

  const stepLabels = ['提交订单', '付款成功', '商品出库', '交易完成'];
  const doneCount = status === 0 ? 1 : status === 1 ? 2 : status === 2 ? 3 : status === 3 ? 4 : 1;
  const heroTitle = status === 4 ? '订单已取消' : status === 5 ? '订单已退款' : status === 3 ? '交易已完成' : orderStatusText(status);

  root.innerHTML = `
    <div class="container">
      <div class="page-head" style="padding-bottom:16px">
        <nav class="breadcrumb">
          <a href="#/">首页</a><span class="sep">/</span>
          <a href="#/orders">我的订单</a><span class="sep">/</span>
          <span>${escapeHtml(order.orderNo)}</span>
        </nav>
      </div>

      <section class="order-hero">
        <div>
          <h1>${heroTitle}</h1>
          <p class="no">订单号 ${escapeHtml(order.orderNo)} · 下单于 ${formatDate(order.createTime)}</p>
          <div class="order-actions" style="margin-top:14px">
            ${status === 0 ? `<button class="btn btn-primary btn-sm" type="button" data-pay>去支付</button><button class="btn btn-ghost btn-sm" type="button" data-cancel style="color:#f7f3ec;border-color:rgba(247,243,236,.4)">取消订单</button>` : ''}
            ${status === 2 ? '<button class="btn btn-primary btn-sm" type="button" data-confirm>确认收货</button>' : ''}
            ${status === 3 ? '<a class="btn btn-soft btn-sm" href="#/products">再逛逛</a>' : ''}
            <button class="btn btn-ghost btn-sm" type="button" data-reorder style="color:#f7f3ec;border-color:rgba(247,243,236,.4)">再次购买</button>
          </div>
        </div>
        <div class="amount">
          <span>实付金额</span>
          <strong>¥${money(order.payAmount)}</strong>
          <span style="display:block;margin-top:4px">共 ${items.reduce((sum, item) => sum + Number(item.quantity), 0)} 件</span>
        </div>
      </section>

      ${status === 4 || status === 5 ? `
        <div class="panel" style="margin-top:18px;display:flex;align-items:center;gap:12px">
          ${icon('clock', 20)}
          <span>${status === 4 ? '订单已取消，库存已归还，优惠券已退回。' : '订单已退款，款项将原路返回。'}</span>
        </div>` : `
        <div class="status-steps">
          ${stepLabels.map((label, index) => `<div class="status-step ${index < doneCount ? 'done' : ''} ${index === doneCount && status < 3 ? 'current' : ''}">
            <div class="dot"></div>${label}
          </div>`).join('')}
        </div>`}

      <div class="order-detail-grid">
        <div>
          <section class="panel">
            <div class="panel-title"><h2>商品清单</h2><span class="hint">价格与名称为下单时快照</span></div>
            ${items.map((item) => {
              const product = productMap.get(item.productId);
              const src = imageUrl(product && product.coverImg);
              return `<div class="order-item-row" data-item-row="${item.id}">
                <img src="${src}" alt="${escapeHtml(item.productName)}" loading="lazy" />
                <div class="info">
                  <div class="name">${escapeHtml(item.productName)}</div>
                  <div class="meta">¥${money(item.productPrice)} × ${item.quantity}</div>
                </div>
                <div class="sub">¥${money(item.subtotal)}</div>
                ${status === 3 ? (reviewedItems.has(Number(item.id))
                  ? '<span class="btn btn-ghost btn-xs reviewed" aria-disabled="true">已评价</span>'
                  : `<button class="btn btn-soft btn-xs" type="button" data-review="${item.id}" data-name="${escapeHtml(item.productName)}">评价</button>`) : ''}
              </div>`;
            }).join('') || '<p class="muted small">该订单没有明细记录。</p>'}
            <div style="margin-top:16px;padding-top:14px;border-top:1px dashed var(--line)">
              <div class="summary-row"><span>商品总额</span><span class="v">¥${money(order.totalAmount)}</span></div>
              <div class="summary-row discount"><span>优惠金额</span><span class="v">−¥${money(order.discountAmount)}</span></div>
              <div class="summary-row"><span>实付金额</span><span class="v" style="font-family:var(--serif);font-size:18px;color:var(--brand-dark)">¥${money(order.payAmount)}</span></div>
            </div>
          </section>

          <section class="panel">
            <div class="panel-title"><h2>收货信息</h2></div>
            <div class="info-list">
              <div class="info-row"><span class="k">收货人</span><span class="v">${escapeHtml(order.receiverName)} · ${escapeHtml(order.receiverPhone)}</span></div>
              <div class="info-row"><span class="k">收货地址</span><span class="v">${escapeHtml(order.receiverAddress)}</span></div>
              <div class="info-row"><span class="k">买家留言</span><span class="v">${escapeHtml(order.remark || '无')}</span></div>
            </div>
          </section>
        </div>

        <aside>
          <section class="panel">
            <div class="panel-title"><h2>支付信息</h2></div>
            ${payment ? `<div class="info-list">
              <div class="info-row"><span class="k">支付流水</span><span class="v">${escapeHtml(payment.paymentNo)}</span></div>
              <div class="info-row"><span class="k">支付方式</span><span class="v">${payTypeText(payment.payType)}</span></div>
              <div class="info-row"><span class="k">支付状态</span><span class="v">${PAYMENT_STATUS[payment.status] || '未知'}</span></div>
              <div class="info-row"><span class="k">支付金额</span><span class="v">¥${money(payment.payAmount)}</span></div>
              <div class="info-row"><span class="k">支付时间</span><span class="v">${formatDate(payment.payTime)}</span></div>
            </div>` : '<p class="muted small">尚未生成支付流水。</p>'}
          </section>

          <section class="panel">
            <div class="panel-title"><h2>物流信息</h2></div>
            ${logistics ? `
              <div class="info-list">
                <div class="info-row"><span class="k">物流公司</span><span class="v">${escapeHtml(logistics.logisticsCompany)}</span></div>
                <div class="info-row"><span class="k">运单号</span><span class="v">${escapeHtml(logistics.trackingNo)}</span></div>
                <div class="info-row"><span class="k">当前状态</span><span class="v">${LOGISTICS_STATUS[logistics.status] || '未知'}</span></div>
              </div>
              <div class="timeline" style="margin-top:16px">
                ${[0, 1, 2, 3].map((level) => `<div class="timeline-item ${Number(logistics.status) >= level ? 'active' : ''}">
                  <strong>${LOGISTICS_STATUS[level]}</strong>
                  <span>${level === 0 ? formatDate(logistics.createTime) : level === Number(logistics.status) ? '当前节点' : '等待更新'}</span>
                </div>`).join('')}
              </div>`
      : `<p class="muted small">商家尚未发货，发货后会生成物流单与运单号。</p>`}
          </section>
        </aside>
      </div>
    </div>`;

  const refresh = () => render(root, ctx);

  const payButton = root.querySelector('[data-pay]');
  if (payButton) payButton.addEventListener('click', () => openPayModal(order, refresh));

  const cancelButton = root.querySelector('[data-cancel]');
  if (cancelButton) {
    cancelButton.addEventListener('click', async () => {
      const ok = await confirmAction({
        title: '取消订单',
        message: '取消后库存会归还，已使用的优惠券会退回。确定取消吗？',
        confirmText: '取消订单',
        danger: true,
      });
      if (!ok) return;
      try {
        await orderApi.cancel(order.id);
        toast('订单已取消', 'success');
        await refresh();
      } catch (error) { toast(error.message, 'error'); }
    });
  }

  const confirmButton = root.querySelector('[data-confirm]');
  if (confirmButton) {
    confirmButton.addEventListener('click', async () => {
      const ok = await confirmAction({
        title: '确认收货',
        message: '确认已经收到商品了吗？确认后订单完成，可以发表评价。',
        confirmText: '确认收货',
      });
      if (!ok) return;
      try {
        await orderApi.confirm(order.id);
        toast('确认收货成功', 'success');
        await refresh();
      } catch (error) { toast(error.message, 'error'); }
    });
  }

  root.querySelector('[data-reorder]').addEventListener('click', async () => {
    const button = root.querySelector('[data-reorder]');
    button.disabled = true;
    button.textContent = '加入中…';
    let success = 0;
    for (const item of items) {
      try {
        await cartApi.add(getUser().id, item.productId, item.quantity);
        success += 1;
      } catch (error) { /* 下架或库存不足时跳过 */ }
    }
    await refreshCartCount();
    if (success) {
      toast(`已将 ${success} 种商品加入购物车`, 'success');
      navigate('#/cart');
    } else {
      toast('商品已下架或库存不足，无法再次购买', 'error');
      button.disabled = false;
      button.textContent = '再次购买';
    }
  });

  root.querySelectorAll('[data-review]').forEach((button) => {
    button.addEventListener('click', () => {
      openReviewModal(
        { orderItemId: Number(button.dataset.review), productName: button.dataset.name },
        () => {
          refresh();
        },
      );
    });
  });
}