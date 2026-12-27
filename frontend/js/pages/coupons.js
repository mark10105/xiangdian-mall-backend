/* ------------------------------- 优惠券中心 ------------------------------- */
import { couponApi } from '../api.js';
import {
  getUser, isLoggedIn, escapeHtml, couponFace, formatDateOnly, moneyShort, toast,
  USER_COUPON_STATUS,
} from '../store.js';
import { icon, couponTile, myCouponTile, emptyState, errorBlock, loadingBlock } from '../components.js';

export async function render(root, ctx) {
  const tab = ctx.query.get('tab') === 'mine' ? 'mine' : 'center';
  root.innerHTML = `<div class="container">${loadingBlock('正在加载优惠券…')}</div>`;

  let available = [];
  let mine = [];
  let error = null;
  try {
    available = await couponApi.available();
    if (isLoggedIn()) mine = await couponApi.mine(getUser().id);
  } catch (err) {
    error = err;
  }

  const claimedIds = new Set((mine || []).map((item) => Number(item.couponId)));
  const unused = (mine || []).filter((item) => Number(item.status) === 0).length;
  const used = (mine || []).filter((item) => Number(item.status) === 1).length;
  const expired = (mine || []).filter((item) => Number(item.status) === 2).length;

  root.innerHTML = `
    <div class="container">
      <div class="page-head">
        <nav class="breadcrumb"><a href="#/">首页</a><span class="sep">/</span><span>优惠券</span></nav>
        <h1>领券中心</h1>
        <p>优惠券由后端校验有效期、使用门槛与剩余数量，结算时自动抵扣。</p>
      </div>
      <div class="tabs-bar" role="tablist">
        <button class="tab ${tab === 'center' ? 'active' : ''}" type="button" data-tab="center">可领取的券</button>
        <button class="tab ${tab === 'mine' ? 'active' : ''}" type="button" data-tab="mine">我的优惠券${isLoggedIn() ? ` · ${unused}` : ''}</button>
      </div>
      ${error ? errorBlock(`优惠券加载失败：${error.message}`) : tab === 'center' ? renderCenter(available, claimedIds) : renderMine(mine, { unused, used, expired })}
    </div>`;

  root.querySelectorAll('[data-tab]').forEach((button) => {
    button.addEventListener('click', () => {
      window.location.hash = button.dataset.tab === 'mine' ? '#/coupons?tab=mine' : '#/coupons';
    });
  });

  root.querySelectorAll('[data-receive]').forEach((button) => {
    button.addEventListener('click', async () => {
      if (!isLoggedIn()) {
        toast('登录后才能领取优惠券', 'info');
        window.location.hash = `#/login?redirect=${encodeURIComponent('#/coupons')}`;
        return;
      }
      const id = Number(button.dataset.receive);
      button.disabled = true;
      button.textContent = '领取中…';
      try {
        await couponApi.receive(id, getUser().id);
        toast('领取成功，结算时可用', 'success');
        await render(root, ctx);
      } catch (err) {
        toast(err.message, 'error');
        button.disabled = false;
        button.textContent = '立即领取';
      }
    });
  });

  root.querySelectorAll('[data-mine-status]').forEach((button) => {
    button.addEventListener('click', () => {
      root.querySelectorAll('[data-mine-status]').forEach((node) => node.classList.toggle('active', node === button));
      const status = button.dataset.mineStatus;
      root.querySelectorAll('[data-coupon-item]').forEach((card) => {
        card.hidden = status !== '' && card.dataset.couponItem !== status;
      });
    });
  });
}

function renderCenter(available, claimedIds) {
  if (!available || !available.length) {
    return emptyState({ iconName: 'ticket', title: '暂时没有可领取的券', desc: '活动开始后会在这里出现，先去看看商品吧。', actionLabel: '去逛逛', actionHref: '#/products' });
  }
  return `
    <div class="coupon-tip">${icon('spark', 16)} 每人每张券限领 1 次；已领取的券会显示为「已领取」。</div>
    <div class="coupon-grid">
      ${available.map((coupon) => couponTile(coupon, {
        claimed: claimedIds.has(Number(coupon.id)),
        actionAttr: `data-receive="${coupon.id}"`,
      })).join('')}
    </div>`;
}

function renderMine(mine, counts) {
  if (!isLoggedIn()) {
    return `<div class="panel">${emptyState({
      iconName: 'ticket',
      title: '登录后查看我的优惠券',
      desc: '登录账号即可领取优惠券，并在结算时抵扣。',
      actionLabel: '去登录',
      actionHref: '#/login?redirect=%23%2Fcoupons%3Ftab%3Dmine',
    })}</div>`;
  }
  if (!mine || !mine.length) {
    return `<div class="panel">${emptyState({
      iconName: 'ticket',
      title: '还没有领取优惠券',
      desc: '领券中心的满减券与折扣券都可以领取，结算时自动抵扣。',
      actionLabel: '去领券',
      actionHref: '#/coupons',
    })}</div>`;
  }
  return `
    <div class="toolbar" style="margin-bottom:18px">
      <div class="result-count">共 <strong>${mine.length}</strong> 张券，未使用 ${counts.unused} 张</div>
      <div class="sort-tabs">
        <button class="sort-tab active" type="button" data-mine-status="">全部</button>
        <button class="sort-tab" type="button" data-mine-status="0">未使用</button>
        <button class="sort-tab" type="button" data-mine-status="1">已使用</button>
        <button class="sort-tab" type="button" data-mine-status="2">已过期</button>
      </div>
    </div>
    <div class="coupon-grid">
      ${mine.map((item) => `<div data-coupon-item="${item.status}">${myCouponTile(item)}</div>`).join('')}
    </div>`;
}