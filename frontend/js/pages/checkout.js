/* ------------------------------- 结算页 ------------------------------- */
import { cartApi, couponApi, orderApi, productApi } from '../api.js';
import {
  getUser, getCheckout, clearCheckout, readAddress, saveAddress, escapeHtml, money,
  imageUrl, shopName, couponFace, toast, refreshCartCount, navigate, formatDate,
} from '../store.js';
import { icon, emptyState, errorBlock, loadingBlock, openPayModal } from '../components.js';

export async function render(root) {
  const checkout = getCheckout();
  if (!checkout || !Array.isArray(checkout.ids) || !checkout.ids.length) {
    root.innerHTML = `<div class="container" style="padding-top:40px">
      <div class="panel">${emptyState({
        iconName: 'cart',
        title: '没有待结算的商品',
        desc: '请先在购物车勾选商品，再进入结算页。',
        actionLabel: '返回购物车',
        actionHref: '#/cart',
      })}</div>
    </div>`;
    return;
  }

  root.innerHTML = `<div class="container">${loadingBlock('正在准备订单…')}</div>`;
  const user = getUser();

  let cartItems = [];
  let coupons = [];
  let templates = [];
  try {
    const [cartList, mine, available] = await Promise.all([
      cartApi.list(user.id),
      couponApi.mine(user.id).catch(() => []),
      couponApi.available().catch(() => []),
    ]);
    cartItems = (cartList || []).filter((item) => checkout.ids.includes(Number(item.id)));
    coupons = (mine || []).filter((item) => Number(item.status) === 0);
    templates = available || [];
  } catch (error) {
    root.innerHTML = `<div class="container" style="padding-top:40px">${errorBlock(`结算信息加载失败：${error.message}`)}</div>`;
    return;
  }

  if (!cartItems.length) {
    root.innerHTML = `<div class="container" style="padding-top:40px">
      <div class="panel">${emptyState({
        iconName: 'cart',
        title: '商品已不在购物车',
        desc: '可能已在其他页面下单或被移除，请重新选择。',
        actionLabel: '返回购物车',
        actionHref: '#/cart',
      })}</div>
    </div>`;
    return;
  }

  const productIds = [...new Set(cartItems.map((item) => item.productId))];
  const details = await Promise.allSettled(productIds.map((id) => productApi.detail(id)));
  const productMap = new Map();
  details.forEach((result, index) => {
    if (result.status === 'fulfilled' && result.value) productMap.set(productIds[index], result.value);
  });
  cartItems = cartItems.map((item) => {
    const product = productMap.get(item.productId) || {};
    return { ...item, shopId: product.shopId ?? checkout.shopId ?? 0 };
  });

  const shopIds = [...new Set(cartItems.map((item) => Number(item.shopId)))];
  if (shopIds.length > 1) {
    root.innerHTML = `<div class="container" style="padding-top:40px">
      <div class="panel">${emptyState({
        title: '这些商品不属于同一店铺',
        desc: '后端要求同一订单只能结算同一店铺的商品，请回到购物车分组结算。',
        actionLabel: '返回购物车',
        actionHref: '#/cart',
      })}</div>
    </div>`;
    return;
  }

  const total = cartItems.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
  const templateMap = new Map(templates.map((item) => [Number(item.id), item]));
  const couponOptions = coupons.map((userCoupon) => {
    const template = templateMap.get(Number(userCoupon.couponId));
    const threshold = Number(template ? template.thresholdAmount : userCoupon.thresholdAmount || 0);
    const usable = Boolean(template) && total >= threshold;
    let discount = 0;
    if (template) {
      if (Number(template.couponType) === 2) {
        discount = total * (1 - Number(template.discountRate || 1));
      } else {
        discount = Number(template.discountAmount || 0);
      }
      discount = Math.min(discount, total);
    }
    return { ...userCoupon, template, threshold, usable, discount };
  }).sort((a, b) => Number(b.usable) - Number(a.usable) || b.discount - a.discount);

  const best = couponOptions.find((item) => item.usable);
  let selectedCouponId = best ? Number(best.id) : 0;
  const address = readAddress();

  root.innerHTML = `
    <div class="container">
      <div class="page-head">
        <nav class="breadcrumb"><a href="#/">首页</a><span class="sep">/</span><a href="#/cart">购物车</a><span class="sep">/</span><span>确认订单</span></nav>
        <h1>确认订单</h1>
        <p>本次结算来自「${escapeHtml(shopName(shopIds[0]))}」的 ${cartItems.length} 种商品，共 ${cartItems.reduce((sum, item) => sum + Number(item.quantity), 0)} 件。</p>
      </div>
      <div class="checkout-layout">
        <div>
          <section class="panel">
            <div class="panel-title"><h2>收货信息</h2><span class="hint">用于生成订单，不会用于其他用途</span></div>
            <form class="form-grid" id="address-form" novalidate>
              <div class="field" data-field="name">
                <label for="receiverName">收货人<span class="req">*</span></label>
                <input class="input" id="receiverName" name="receiverName" maxlength="50" placeholder="请输入真实姓名" value="${escapeHtml(address.receiverName || user.nickname || '')}" />
                <span class="error"></span>
              </div>
              <div class="field" data-field="phone">
                <label for="receiverPhone">手机号<span class="req">*</span></label>
                <input class="input" id="receiverPhone" name="receiverPhone" maxlength="20" inputmode="tel" placeholder="11 位手机号" value="${escapeHtml(address.receiverPhone || user.phone || '')}" />
                <span class="error"></span>
              </div>
              <div class="field col-span-2" data-field="address">
                <label for="receiverAddress">收货地址<span class="req">*</span></label>
                <textarea class="textarea" id="receiverAddress" name="receiverAddress" maxlength="255" placeholder="省 / 市 / 区 + 详细地址">${escapeHtml(address.receiverAddress || '')}</textarea>
                <span class="error"></span>
              </div>
              <div class="field col-span-2">
                <label for="remark">订单备注</label>
                <input class="input" id="remark" name="remark" maxlength="255" placeholder="选填，例如：放快递柜、工作日送达" />
              </div>
            </form>
          </section>

          <section class="panel">
            <div class="panel-title"><h2>商品清单</h2><span class="hint">单价与库存由商品接口实时返回</span></div>
            <div class="checkout-items">
              ${cartItems.map((item) => `<div class="checkout-item">
                <img src="${imageUrl(item.coverImg)}" alt="${escapeHtml(item.productName)}" />
                <div class="info">
                  <div class="name">${escapeHtml(item.productName)}</div>
                  <div class="meta">¥${money(item.price)} × ${item.quantity} · 库存 ${item.stock}</div>
                </div>
                <div class="sub">¥${money(Number(item.price) * Number(item.quantity))}</div>
              </div>`).join('')}
            </div>
          </section>

          <section class="panel">
            <div class="panel-title"><h2>优惠券</h2><span class="hint">共 ${couponOptions.length} 张未使用</span></div>
            <div class="coupon-options" id="coupon-options">
              <label class="coupon-option ${selectedCouponId === 0 ? 'selected' : ''}">
                <input type="radio" name="coupon" value="0" ${selectedCouponId === 0 ? 'checked' : ''} />
                <span class="val">不使用</span>
                <span class="meta"><strong>暂不使用优惠券</strong><span>保留到下次结算</span></span>
              </label>
              ${couponOptions.length ? couponOptions.map((option) => {
                const face = option.template ? couponFace(option.template) : { main: `¥${Number(option.discountAmount || 0).toFixed(0)}` };
                return `<label class="coupon-option ${selectedCouponId === Number(option.id) ? 'selected' : ''} ${option.usable ? '' : 'disabled'}">
                  <input type="radio" name="coupon" value="${option.id}" ${selectedCouponId === Number(option.id) ? 'checked' : ''} ${option.usable ? '' : 'disabled'} />
                  <span class="val">${escapeHtml(face.main)}</span>
                  <span class="meta">
                    <strong>${escapeHtml(option.couponName || '优惠券')}</strong>
                    <span>${option.usable ? `本单预计抵扣 ¥${money(option.discount)}` : `满 ¥${money(option.threshold)} 可用，当前差 ¥${money(Math.max(0, option.threshold - total))}`}</span>
                  </span>
                  ${option.usable ? `<span class="pill ok">可用</span>` : '<span class="pill">未达门槛</span>'}
                </label>`;
              }).join('') : '<div class="inline-hint" style="padding:8px 2px">还没有优惠券，<a href="#/coupons" style="color:var(--brand-dark)">去领券中心看看 →</a></div>'}
            </div>
          </section>
        </div>

        <aside class="summary-card">
          <h3>金额明细</h3>
          <div class="summary-row"><span>商品金额</span><span class="v">¥${money(total)}</span></div>
          <div class="summary-row discount"><span>优惠抵扣</span><span class="v" id="sum-discount">−¥0.00</span></div>
          <div class="summary-row"><span>运费</span><span class="v">包邮（演示）</span></div>
          <div class="summary-total"><span class="label">应付金额</span><span class="amount" id="sum-pay"><small>¥</small>${money(total)}</span></div>
          <button class="btn btn-primary btn-block btn-lg" type="button" id="submit-order">提交订单</button>
          <p class="summary-note">${icon('shield', 13)} 收货信息仅保存在本地浏览器；优惠金额最终以后端计算为准。</p>
        </aside>
      </div>
    </div>`;

  const selectedOption = () => couponOptions.find((option) => Number(option.id) === selectedCouponId);
  const currentDiscount = () => {
    const option = selectedOption();
    return option && option.usable ? option.discount : 0;
  };

  const updateTotals = () => {
    const discount = currentDiscount();
    root.querySelector('#sum-discount').textContent = `−¥${money(discount)}`;
    root.querySelector('#sum-pay').innerHTML = `<small>¥</small>${money(Math.max(0, total - discount))}`;
    root.querySelectorAll('.coupon-option').forEach((label) => {
      const input = label.querySelector('input[name="coupon"]');
      label.classList.toggle('selected', Number(input.value) === selectedCouponId);
    });
  };

  root.querySelectorAll('input[name="coupon"]').forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked) return;
      selectedCouponId = Number(input.value);
      updateTotals();
    });
  });
  updateTotals();

  const setError = (name, message) => {
    const field = root.querySelector(`[data-field="${name}"]`);
    if (!field) return;
    field.classList.toggle('invalid', Boolean(message));
    field.querySelector('.error').textContent = message || '';
  };

  const validate = () => {
    const name = root.querySelector('#receiverName').value.trim();
    const phone = root.querySelector('#receiverPhone').value.trim();
    const addressText = root.querySelector('#receiverAddress').value.trim();
    let ok = true;
    if (!name) { setError('name', '请填写收货人姓名'); ok = false; } else setError('name', '');
    if (!/^1[3-9]\d{9}$/.test(phone)) { setError('phone', '请填写 11 位有效手机号'); ok = false; } else setError('phone', '');
    if (addressText.length < 5) { setError('address', '请填写完整的省市区与详细地址'); ok = false; } else setError('address', '');
    return { ok, name, phone, addressText };
  };

  root.querySelector('#submit-order').addEventListener('click', async () => {
    const form = validate();
    if (!form.ok) {
      toast('请完善收货信息', 'info');
      return;
    }
    const button = root.querySelector('#submit-order');
    button.disabled = true;
    button.textContent = '正在提交订单…';
    try {
      const result = await orderApi.create({
        userId: user.id,
        cartItemIds: cartItems.map((item) => item.id),
        userCouponId: selectedCouponId || null,
        receiverName: form.name,
        receiverPhone: form.phone,
        receiverAddress: form.addressText,
        remark: root.querySelector('#remark').value.trim() || null,
      });
      saveAddress({ receiverName: form.name, receiverPhone: form.phone, receiverAddress: form.addressText });
      clearCheckout();
      await refreshCartCount();
      const detail = await orderApi.detail(result.order.orderNo).catch(() => null);
      showSuccess(root, detail || result);
    } catch (error) {
      toast(error.message, 'error');
      button.disabled = false;
      button.textContent = '提交订单';
    }
  });
}

function showSuccess(root, result) {
  const order = result.order || {};
  root.innerHTML = `
    <div class="container">
      <div class="success-box">
        <div class="success-icon">${icon('check', 36)}</div>
        <div class="section-eyebrow">ORDER CREATED</div>
        <h1>下单成功</h1>
        <p class="order-no">订单号 ${escapeHtml(order.orderNo)} · 下单时间 ${formatDate(order.createTime)}</p>
        <div class="amount"><small style="font-size:16px">¥</small>${money(order.payAmount)}</div>
        <p class="muted small">商品金额 ¥${money(order.totalAmount)}，优惠 ¥${money(order.discountAmount)}；订单当前状态：${Number(order.status) === 0 ? '待支付' : '已创建'}。</p>
        <div class="success-actions">
          <button class="btn btn-primary" type="button" id="success-pay">立即支付</button>
          <a class="btn btn-ghost" href="#/order/${encodeURIComponent(order.orderNo)}">查看订单</a>
          <a class="btn btn-ghost" href="#/products">继续购物</a>
        </div>
        <p class="summary-note" style="margin-top:20px">库存已扣减、待支付流水已生成，可在「我的订单」继续支付或取消。</p>
      </div>
    </div>`;

  const payButton = root.querySelector('#success-pay');
  payButton.addEventListener('click', () => {
    openPayModal(order, async () => {
      await refreshCartCount();
      navigate(`#/order/${encodeURIComponent(order.orderNo)}`);
    });
  });
}