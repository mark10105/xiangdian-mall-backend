/* ------------------------------- 购物车 ------------------------------- */
import { cartApi, productApi } from '../api.js';
import {
  getUser, escapeHtml, money, imageUrl, shopName, shopInitial, toast,
  confirmAction, refreshCartCount, setCheckout, navigate, formatDate,
} from '../store.js';
import { icon, emptyState, errorBlock, loadingBlock } from '../components.js';

export async function render(root) {
  root.innerHTML = `<div class="container">${loadingBlock('正在读取购物车…')}</div>`;
  const user = getUser();
  let items = [];
  try {
    items = await cartApi.list(user.id);
  } catch (error) {
    root.innerHTML = `<div class="container" style="padding-top:40px">${errorBlock(`购物车加载失败：${error.message}`)}</div>`;
    return;
  }

  if (!items || !items.length) {
    root.innerHTML = `<div class="container">
      <div class="page-head">
        <nav class="breadcrumb"><a href="#/">首页</a><span class="sep">/</span><span>购物车</span></nav>
        <h1>购物车</h1>
      </div>
      <div class="panel">${emptyState({
        iconName: 'cart',
        title: '购物车还是空的',
        desc: '去挑几件产地好物吧，加入购物车后可以一起结算。',
        actionLabel: '去逛逛',
        actionHref: '#/products',
      })}</div>
    </div>`;
    return;
  }

  const productIds = [...new Set(items.map((item) => item.productId))];
  const details = await Promise.allSettled(productIds.map((id) => productApi.detail(id)));
  const productMap = new Map();
  details.forEach((result, index) => {
    if (result.status === 'fulfilled' && result.value) productMap.set(productIds[index], result.value);
  });
  items = items.map((item) => {
    const product = productMap.get(item.productId) || {};
    return { ...item, shopId: product.shopId ?? 0, category: product.category || '' };
  });

  const shops = [...new Set(items.map((item) => Number(item.shopId)))];
  const selected = new Set(
    items.filter((item) => Number(item.checked) === 1 && isSelectable(item) && Number(item.shopId) === shops[0])
      .map((item) => item.id),
  );

  root.innerHTML = `
    <div class="container">
      <div class="page-head">
        <nav class="breadcrumb"><a href="#/">首页</a><span class="sep">/</span><span>购物车</span></nav>
        <h1>购物车 <span class="muted" style="font-family:var(--sans);font-size:14px">共 ${items.length} 种商品 · ${items.reduce((sum, item) => sum + Number(item.quantity), 0)} 件</span></h1>
        <p>购物车按店铺分组；受后端「按店铺拆单」规则限制，一次只能结算同一家店铺的商品。</p>
      </div>
      <div class="cart-layout">
        <section class="cart-panel" id="cart-panel"></section>
        <aside class="summary-card">
          <h3>订单结算</h3>
          <div class="summary-row"><span>已选商品</span><span class="v" id="sum-count">0 件</span></div>
          <div class="summary-row"><span>商品总额</span><span class="v" id="sum-total">¥0.00</span></div>
          <div class="summary-row discount"><span>优惠预估</span><span class="v">结算页计算</span></div>
          <div class="summary-total"><span class="label">合计</span><span class="amount" id="sum-pay"><small>¥</small>0.00</span></div>
          <button class="btn btn-primary btn-block btn-lg" type="button" id="checkout">去结算</button>
          <a class="btn btn-ghost btn-block" href="#/products">继续购物</a>
          <p class="summary-note">${icon('shield', 13)} 库存与价格实时校验，提交订单时服务端会再次扣减库存。</p>
        </aside>
      </div>
    </div>`;

  const panel = root.querySelector('#cart-panel');

  const paint = () => {
    panel.innerHTML = `
      <div class="cart-head">
        <span class="cart-head-title">商品清单</span>
        <span>单价 · 数量 · 小计</span>
      </div>
      ${shops.map((shopId) => {
        const shopItems = items.filter((item) => Number(item.shopId) === shopId);
        const selectable = shopItems.filter(isSelectable);
        const allSelected = selectable.length > 0 && selectable.every((item) => selected.has(item.id));
        return `<div class="cart-group">
          <div class="cart-shop">
            <span class="shop-ico">${escapeHtml(shopInitial(shopId))}</span>
            <span>${escapeHtml(shopName(shopId))}</span>
            <span class="hint">${allSelected ? '已全选本店商品' : `本店 ${selectable.length} 件可选`}</span>
            <label class="inline-hint" style="margin-left:14px;cursor:pointer">
              <input type="checkbox" class="checkbox" data-shop-check="${shopId}" ${allSelected ? 'checked' : ''} />
              全选本店
            </label>
          </div>
          ${shopItems.map((item) => {
            const valid = isSelectable(item);
            return `<div class="cart-item ${valid ? '' : 'is-invalid'}" data-item="${item.id}">
              <input type="checkbox" class="checkbox" data-select="${item.id}" ${selected.has(item.id) ? 'checked' : ''} ${valid ? '' : 'disabled'} aria-label="选择 ${escapeHtml(item.productName)}" />
              <a class="cart-item-media" href="#/product/${item.productId}">
                <img src="${imageUrl(item.coverImg)}" alt="${escapeHtml(item.productName)}" loading="lazy" />
              </a>
              <div class="cart-item-info">
                <a class="cart-item-name" href="#/product/${item.productId}">${escapeHtml(item.productName || '商品已删除')}</a>
                <div class="cart-item-meta">
                  ${Number(item.productStatus) === 0 ? '<span style="color:var(--danger)">商品已下架 · </span>' : ''}
                  ${Number(item.stock) <= 0 ? '<span style="color:var(--danger)">库存不足 · </span>' : `库存 ${item.stock} 件 · `}
                  加入于 ${formatDate(item.createTime)}
                </div>
              </div>
              <div class="cart-item-price">¥${money(item.price)}</div>
              <div class="qty" role="group" aria-label="数量">
                <button type="button" data-qty="${item.id}" data-delta="-1" aria-label="减少" ${valid ? '' : 'disabled'}>−</button>
                <input type="text" value="${item.quantity}" readonly aria-label="当前数量" />
                <button type="button" data-qty="${item.id}" data-delta="1" aria-label="增加" ${valid && item.quantity < item.stock ? '' : 'disabled'}>+</button>
              </div>
              <div class="cart-item-sub">¥${money(Number(item.price) * Number(item.quantity))}</div>
              <button class="remove" type="button" data-remove="${item.id}" aria-label="删除">${icon('trash', 15)}</button>
            </div>`;
          }).join('')}
        </div>`;
      }).join('')}`;
    sync();
  };

  const sync = () => {
    panel.querySelectorAll('[data-select]').forEach((box) => {
      box.checked = selected.has(Number(box.dataset.select));
    });
    panel.querySelectorAll('[data-shop-check]').forEach((box) => {
      const shopId = Number(box.dataset.shopCheck);
      const selectable = items.filter((item) => Number(item.shopId) === shopId && isSelectable(item));
      box.checked = selectable.length > 0 && selectable.every((item) => selected.has(item.id));
    });
    const chosen = items.filter((item) => selected.has(item.id));
    const count = chosen.reduce((sum, item) => sum + Number(item.quantity), 0);
    const total = chosen.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
    root.querySelector('#sum-count').textContent = `${count} 件`;
    root.querySelector('#sum-total').textContent = `¥${money(total)}`;
    root.querySelector('#sum-pay').innerHTML = `<small>¥</small>${money(total)}`;
    const checkout = root.querySelector('#checkout');
    checkout.disabled = chosen.length === 0;
    checkout.textContent = chosen.length ? `去结算（${count}）` : '请选择商品';
  };

  const selectedShop = () => {
    const first = items.find((item) => selected.has(item.id));
    return first ? Number(first.shopId) : null;
  };

  panel.addEventListener('change', async (event) => {
    const box = event.target.closest('[data-select]');
    if (box) {
      const id = Number(box.dataset.select);
      const item = items.find((row) => row.id === id);
      if (box.checked) {
        const current = selectedShop();
        if (current !== null && current !== Number(item.shopId)) {
          selected.clear();
          toast('同一订单只能结算同一店铺的商品，已为你切换店铺', 'info');
        }
        selected.add(id);
      } else {
        selected.delete(id);
      }
      paint();
      try { await cartApi.update(id, { checked: box.checked ? 1 : 0 }); } catch (error) { /* 勾选状态仅作辅助 */ }
      return;
    }
    const shopBox = event.target.closest('[data-shop-check]');
    if (shopBox) {
      const shopId = Number(shopBox.dataset.shopCheck);
      if (shopBox.checked) {
        selected.clear();
        items.filter((item) => Number(item.shopId) === shopId && isSelectable(item)).forEach((item) => selected.add(item.id));
        toast(`已选择 ${shopName(shopId)} 的商品`, 'info');
      } else {
        items.filter((item) => Number(item.shopId) === shopId).forEach((item) => selected.delete(item.id));
      }
      paint();
    }
  });

  panel.addEventListener('click', async (event) => {
    const qtyButton = event.target.closest('[data-qty]');
    if (qtyButton) {
      const id = Number(qtyButton.dataset.qty);
      const item = items.find((row) => row.id === id);
      const delta = Number(qtyButton.dataset.delta);
      const next = Number(item.quantity) + delta;
      if (next < 1 || next > Number(item.stock)) return;
      qtyButton.disabled = true;
      try {
        await cartApi.update(id, { quantity: next });
        item.quantity = next;
        paint();
        refreshCartCount();
      } catch (error) {
        toast(error.message, 'error');
        qtyButton.disabled = false;
      }
      return;
    }

    const removeButton = event.target.closest('[data-remove]');
    if (removeButton) {
      const id = Number(removeButton.dataset.remove);
      const item = items.find((row) => row.id === id);
      const ok = await confirmAction({
        title: '移出购物车',
        message: `确定把「${escapeHtml(item.productName)}」移出购物车吗？`,
        confirmText: '移出',
        danger: true,
      });
      if (!ok) return;
      try {
        await cartApi.remove(id);
        items = items.filter((row) => row.id !== id);
        selected.delete(id);
        await refreshCartCount();
        toast('已移出购物车', 'success');
        if (!items.length) render(root);
        else paint();
      } catch (error) {
        toast(error.message, 'error');
      }
    }
  });

  root.querySelector('#checkout').addEventListener('click', () => {
    const chosen = items.filter((item) => selected.has(item.id));
    if (!chosen.length) {
      toast('请先选择要结算的商品', 'info');
      return;
    }
    const shopIds = [...new Set(chosen.map((item) => Number(item.shopId)))];
    if (shopIds.length > 1) {
      toast('同一订单只能结算同一店铺的商品', 'info');
      return;
    }
    setCheckout({ ids: chosen.map((item) => item.id), shopId: shopIds[0], source: 'cart' });
    navigate('#/checkout');
  });

  paint();
}

function isSelectable(item) {
  return Number(item.productStatus) !== 0 && Number(item.stock) >= Number(item.quantity) && Number(item.stock) > 0;
}