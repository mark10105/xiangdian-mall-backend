/* ------------------------------- 商品详情 ------------------------------- */
import { productApi, reviewApi, cartApi } from '../api.js';
import {
  escapeHtml, moneyShort, productImage, shopName, formatDate,
  getUser, isLoggedIn, toast, refreshCartCount, setCheckout, navigate, state,
} from '../store.js';
import {
  icon, stars, emptyState, errorBlock, loadingBlock, productCard, sectionHead,
} from '../components.js';

export async function render(root, ctx) {
  const id = Number(ctx.params.id);
  if (!id) {
    root.innerHTML = `<div class="container" style="padding-top:48px">${errorBlock('商品编号不合法', { retry: false })}</div>`;
    return;
  }
  root.innerHTML = `<div class="container">${loadingBlock('正在加载商品详情…')}</div>`;

  let product;
  let reviewPage;
  let related = [];
  try {
    [product, reviewPage] = await Promise.all([
      productApi.detail(id),
      reviewApi.byProduct(id, { pageNum: 1, pageSize: 50 }).catch(() => ({ records: [], total: 0, pages: 0 })),
    ]);
    if (!product) throw new Error('商品不存在');
    try {
      const all = await productApi.all(1);
      related = all.filter((item) => item.id !== product.id && item.category === product.category).slice(0, 4);
      if (!related.length) related = all.filter((item) => item.id !== product.id).slice(0, 4);
    } catch (error) { related = []; }
  } catch (error) {
    root.innerHTML = `<div class="container" style="padding-top:48px">
      ${errorBlock(`商品加载失败：${error.message}`)}
      <div style="text-align:center;margin-top:18px"><a class="btn btn-ghost" href="#/products">返回商品列表</a></div>
    </div>`;
    return;
  }

  const reviews = reviewPage.records || [];
  const totalReviews = Number(reviewPage.total || reviews.length);
  const avg = reviews.length
    ? reviews.reduce((sum, item) => sum + Number(item.rating || 0), 0) / reviews.length
    : 0;
  const distribution = [5, 4, 3, 2, 1].map((level) => ({
    level,
    count: reviews.filter((item) => Number(item.rating) === level).length,
  }));
  const soldOut = Number(product.stock) <= 0;
  const offShelf = Number(product.status) === 0;
  const disabled = soldOut || offShelf;
  const maxQty = Math.max(1, Number(product.stock || 0));

  root.innerHTML = `
    <div class="container">
      <div class="page-head" style="padding-bottom:18px">
        <nav class="breadcrumb">
          <a href="#/">首页</a><span class="sep">/</span>
          <a href="#/products">全部好物</a><span class="sep">/</span>
          <a href="#/products?cat=${encodeURIComponent(product.category || '')}">${escapeHtml(product.category || '商品')}</a><span class="sep">/</span>
          <span>${escapeHtml(product.productName)}</span>
        </nav>
      </div>

      <div class="detail-layout">
        <div>
          <div class="detail-media">
            <img src="${productImage(product)}" alt="${escapeHtml(product.productName)}" />
            <div class="badges">
              ${offShelf ? '<span class="badge">已下架</span>' : soldOut ? '<span class="badge">暂时售罄</span>' : Number(product.sales) > 300 ? '<span class="badge hot">热销</span>' : ''}
              <span class="badge">${escapeHtml(product.category || '饷店优选')}</span>
            </div>
          </div>
          <div class="detail-thumbs">
            <button class="detail-thumb active" type="button" aria-label="商品主图"><img src="${productImage(product)}" alt="" /></button>
            <button class="detail-thumb" type="button" data-thumb="2" aria-label="细节图 1"><img src="${productImage(product)}" alt="" style="object-position:center 35%;transform:scale(1.35)" /></button>
            <button class="detail-thumb" type="button" data-thumb="3" aria-label="细节图 2"><img src="${productImage(product)}" alt="" style="object-position:center 65%;transform:scale(1.6)" /></button>
          </div>
        </div>

        <div class="detail-info">
          <div class="cat">${escapeHtml(product.category || 'XIANGDIAN SELECT')}</div>
          <h1>${escapeHtml(product.productName)}</h1>
          <p class="detail-desc">${escapeHtml(product.description || '饷店精选好物，产地直供，品质可追溯。')}</p>
          <div class="detail-price-box">
            <div>
              <div class="price"><span class="cur">¥</span><span class="num">${moneyShort(product.price)}</span></div>
              <div class="tiny muted" style="margin-top:4px">含税价 · 满 99 元包邮</div>
            </div>
            <div class="detail-sales">
              累计销量 <strong>${Number(product.sales || 0)}</strong><br />
              当前库存 <strong>${Number(product.stock || 0)}</strong> 件
            </div>
          </div>

          <div class="spec-list">
            <div class="spec-row"><span class="k">商品编号</span><span class="v">XD-${String(product.id).padStart(4, '0')}</span></div>
            <div class="spec-row"><span class="k">所属店铺</span><span class="v">${escapeHtml(shopName(product.shopId))}</span></div>
            <div class="spec-row"><span class="k">上架时间</span><span class="v">${formatDate(product.createTime)}</span></div>
            <div class="spec-row"><span class="k">库存状态</span><span class="v">${offShelf ? '商品已下架' : soldOut ? '暂时售罄，等待补货' : Number(product.stock) <= 10 ? `仅剩 ${product.stock} 件` : '库存充足'}</span></div>
          </div>

          <div class="buy-row">
            <div class="qty" role="group" aria-label="购买数量">
              <button type="button" data-qty="-1" ${disabled ? 'disabled' : ''} aria-label="减少">−</button>
              <input id="qty" type="text" inputmode="numeric" value="1" aria-label="数量" ${disabled ? 'disabled' : ''} />
              <button type="button" data-qty="1" ${disabled ? 'disabled' : ''} aria-label="增加">+</button>
            </div>
            <button class="btn btn-ghost btn-lg" type="button" id="add-cart" ${disabled ? 'disabled' : ''}>${icon('cart', 17)}加入购物车</button>
            <button class="btn btn-primary btn-lg" type="button" id="buy-now" ${disabled ? 'disabled' : ''}>立即购买</button>
          </div>
          ${disabled ? `<p class="inline-hint warn" style="margin-top:12px">${icon('clock', 14)} ${offShelf ? '该商品已下架，暂时无法购买。' : '该商品库存为 0，可先收藏等待补货。'}</p>` : ''}

          <div class="service-row">
            <span>${icon('shield', 15)}正品保障</span>
            <span>${icon('truck', 15)}48h 发货</span>
            <span>${icon('refresh', 15)}7 天无理由</span>
            <span>${icon('chat', 15)}售后无忧</span>
          </div>
        </div>
      </div>

      <div class="tabs" role="tablist">
        <button class="tab active" type="button" data-tab="detail" role="tab" aria-selected="true">商品详情</button>
        <button class="tab" type="button" data-tab="reviews" role="tab" aria-selected="false">用户评价 · ${totalReviews}</button>
      </div>

      <div class="tab-panel" id="panel-detail" role="tabpanel">
        <div class="detail-copy">
          <h3>${escapeHtml(product.productName)}</h3>
          <p>${escapeHtml(product.description || '暂无详细描述。')}</p>
          <p>下单后由${escapeHtml(shopName(product.shopId))}安排出库，48 小时内发出；支持顺丰、中通、圆通等物流，运单号可在订单详情中查看。</p>
          <p>收到商品后如有质量问题，可在订单完成后发表评价，或联系店铺处理退换。演示数据中的价格、库存与销量均实时读取自 MySQL 的 <code style="font-size:12px">t_product</code> 表。</p>
        </div>
      </div>

      <div class="tab-panel" id="panel-reviews" role="tabpanel" hidden>
        ${reviews.length ? `
          <div class="reviews-summary">
            <div class="review-score">
              <div class="score">${avg.toFixed(1)}<small> / 5</small></div>
              <div style="margin-top:6px">${stars(avg, 15)}</div>
              <div class="count">共 ${totalReviews} 条已发布评价</div>
            </div>
            <div class="rating-bars">
              ${distribution.map((row) => `
                <div class="rating-bar">
                  <span style="width:26px">${row.level} 星</span>
                  <span class="bar"><i style="width:${reviews.length ? Math.max(2, (row.count / reviews.length) * 100) : 2}%"></i></span>
                  <span style="width:22px;text-align:right">${row.count}</span>
                </div>`).join('')}
            </div>
          </div>
          <div class="review-list">
            ${reviews.map((review) => `
              <article class="review-item">
                <span class="avatar">${Number(review.anonymous) === 1 ? '匿' : '购'}</span>
                <div class="review-main">
                  <div class="review-head">
                    <span class="review-user">${Number(review.anonymous) === 1 ? '匿名用户' : '已购用户'}</span>
                    <span class="review-date">${formatDate(review.createTime)}</span>
                  </div>
                  <div>${stars(review.rating, 13)}</div>
                  <p class="review-content">${escapeHtml(review.content || '用户未填写文字评价。')}</p>
                  ${review.images ? `<img class="review-thumb" src="${productImage({ coverImg: review.images.split(',')[0] })}" alt="评价图片" />` : ''}
                </div>
              </article>`).join('')}
          </div>`
    : emptyState({ iconName: 'chat', title: '还没有评价', desc: '订单完成后即可发表评价，第一条就等你来写。' })}
      </div>

      ${related.length ? `<section class="related">
        ${sectionHead({ eyebrow: 'YOU MAY ALSO LIKE', title: '同类好物', moreHref: '#/products', moreLabel: '更多商品' })}
        <div class="product-grid">${related.map((item) => productCard(item)).join('')}</div>
      </section>` : ''}
    </div>`;

  bind(root, product, { maxQty, disabled });
}

function bind(root, product, { maxQty, disabled }) {
  const qtyInput = root.querySelector('#qty');
  const clamp = (value) => Math.min(maxQty, Math.max(1, Number(value) || 1));
  root.querySelectorAll('[data-qty]').forEach((button) => {
    button.addEventListener('click', () => {
      qtyInput.value = String(clamp(Number(qtyInput.value) + Number(button.dataset.qty)));
    });
  });
  qtyInput.addEventListener('change', () => { qtyInput.value = String(clamp(qtyInput.value)); });

  root.querySelectorAll('[data-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      root.querySelectorAll('[data-tab]').forEach((node) => {
        node.classList.toggle('active', node === tab);
        node.setAttribute('aria-selected', String(node === tab));
      });
      root.querySelector('#panel-detail').hidden = tab.dataset.tab !== 'detail';
      root.querySelector('#panel-reviews').hidden = tab.dataset.tab !== 'reviews';
    });
  });

  root.querySelectorAll('.detail-thumb').forEach((thumb) => {
    thumb.addEventListener('click', () => {
      root.querySelectorAll('.detail-thumb').forEach((node) => node.classList.toggle('active', node === thumb));
      const main = root.querySelector('.detail-media img');
      main.style.objectPosition = thumb.dataset.thumb === '2' ? 'center 35%' : thumb.dataset.thumb === '3' ? 'center 65%' : 'center';
      main.style.transform = thumb.dataset.thumb ? 'scale(1.25)' : '';
    });
  });

  const add = async (redirectAfter) => {
    if (!isLoggedIn()) {
      toast('请先登录后再购买', 'info');
      navigate(`#/login?redirect=${encodeURIComponent(`#/product/${product.id}`)}`);
      return;
    }
    const quantity = Number(qtyInput.value) || 1;
    const button = redirectAfter ? root.querySelector('#buy-now') : root.querySelector('#add-cart');
    const original = button.innerHTML;
    button.disabled = true;
    button.textContent = '处理中…';
    try {
      await cartApi.add(getUser().id, product.id, quantity);
      await refreshCartCount();
      if (redirectAfter) {
        const items = await cartApi.list(getUser().id);
        const item = (items || []).find((row) => Number(row.productId) === Number(product.id));
        if (!item) throw new Error('购物车中未找到该商品');
        setCheckout({ ids: [item.id], shopId: product.shopId, source: 'buy-now' });
        navigate('#/checkout');
      } else {
        toast('已加入购物车', 'success');
        button.disabled = false;
        button.innerHTML = `${icon('check', 17)}已加入`;
        window.setTimeout(() => { button.innerHTML = original; button.disabled = false; }, 1200);
      }
    } catch (error) {
      toast(error.message, 'error');
      button.disabled = false;
      button.innerHTML = original;
    }
  };

  if (!disabled) {
    root.querySelector('#add-cart').addEventListener('click', () => add(false));
    root.querySelector('#buy-now').addEventListener('click', () => add(true));
  }
}