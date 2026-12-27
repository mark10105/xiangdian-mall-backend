/* ------------------------------- 登录 ------------------------------- */
import { userApi, productApi } from '../api.js';
import {
  getUser, setUser, toast, refreshCartCount, navigate, escapeHtml,
} from '../store.js';
import { icon } from '../components.js';

export async function render(root, ctx) {
  const redirect = ctx.query.get('redirect') || '#/';
  const current = getUser();

  root.innerHTML = `
    <div class="auth-page">
      <aside class="auth-visual">
        <a class="auth-brand" href="#/">
          <span class="brand-mark">饷</span>
          <span class="brand-text"><strong>饷店</strong><small>XIANGDIAN</small></span>
        </a>
        <div class="auth-copy">
          <h1>好物不必贵，<br />产地<em>直接发</em>。</h1>
          <p>登录后即可把喜欢的商品加入购物车、使用优惠券下单，并在订单里跟踪从出库到签收的每一步。</p>
          <ul class="auth-points">
            <li><span class="ico">${icon('shield', 14)}</span>正品保障，价格透明</li>
            <li><span class="ico">${icon('truck', 14)}</span>48 小时内出库，物流可查</li>
            <li><span class="ico">${icon('ticket', 14)}</span>满减券、折扣券结算自动抵扣</li>
          </ul>
        </div>
        <img class="auth-visual-img" src="assets/img/hero.webp" alt="饷店好物" />
        <div class="auth-visual-foot">软件体系结构 · 实验九 · 前端页面实现与前后端联调</div>
      </aside>

      <section class="auth-main">
        <div class="auth-card">
          <a class="auth-back" href="#/">${icon('arrowLeft', 14)} 返回首页</a>
          <div class="eyebrow">WELCOME BACK</div>
          <h2>欢迎回到饷店</h2>
          <p class="lead">使用实验八的账号登录，密码会以 MD5 与数据库比对。</p>
          ${current ? `<p class="inline-hint" style="margin-bottom:14px">当前已登录为 ${escapeHtml(current.nickname || current.username)}，<a href="#/profile" style="color:var(--brand-dark)">进入个人中心 →</a></p>` : ''}

          <div class="auth-error" id="auth-error" role="alert"></div>

          <form class="auth-form" id="login-form" novalidate>
            <div class="field">
              <label for="username">用户名</label>
              <input class="input" id="username" name="username" autocomplete="username" placeholder="例如 zhangwei" />
            </div>
            <div class="field">
              <label for="password">密码</label>
              <div class="password-wrap">
                <input class="input" id="password" name="password" type="password" autocomplete="current-password" placeholder="请输入登录密码" />
                <button class="password-toggle" type="button" id="toggle-password" aria-label="显示密码">显示</button>
              </div>
            </div>
            <div class="auth-extras">
              <span class="backend-status" id="backend-status"><span class="dot"></span>正在检测后端连接…</span>
              <span>演示密码均为 123456</span>
            </div>
            <button class="btn btn-primary btn-lg btn-block auth-submit" type="submit" id="login-submit">登录</button>
          </form>

          <div class="auth-divider">演示账号，点击填入</div>
          <div class="demo-accounts">
            <button class="demo-account" type="button" data-demo="zhangwei">
              <span class="avatar">张</span><span>zhangwei / 123456</span><span class="role">正常账号</span>
            </button>
            <button class="demo-account" type="button" data-demo="lina">
              <span class="avatar">李</span><span>lina / 123456</span><span class="role">正常账号</span>
            </button>
            <button class="demo-account" type="button" data-demo="wangfang">
              <span class="avatar">王</span><span>wangfang / 123456</span><span class="role">禁用账号 · 1005</span>
            </button>
          </div>

          <div class="auth-switch">还没有账号？<a href="#/register">立即注册</a></div>
        </div>
      </section>
    </div>`;

  const form = root.querySelector('#login-form');
  const errorBox = root.querySelector('#auth-error');
  const submit = root.querySelector('#login-submit');
  const password = root.querySelector('#password');
  const toggle = root.querySelector('#toggle-password');

  toggle.addEventListener('click', () => {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    toggle.textContent = show ? '隐藏' : '显示';
    toggle.setAttribute('aria-label', show ? '隐藏密码' : '显示密码');
  });

  root.querySelectorAll('[data-demo]').forEach((button) => {
    button.addEventListener('click', () => {
      form.username.value = button.dataset.demo;
      form.password.value = '123456';
      form.username.focus();
    });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.classList.remove('show');
    const username = form.username.value.trim();
    const pwd = form.password.value;
    if (!username || !pwd) {
      showError('请输入用户名和密码');
      return;
    }
    submit.disabled = true;
    submit.textContent = '登录中…';
    try {
      const user = await userApi.login(username, pwd);
      setUser(user);
      await refreshCartCount();
      toast(`欢迎回来，${user.nickname || user.username}`, 'success');
      navigate(redirect.startsWith('#') ? redirect : '#/');
    } catch (error) {
      showError(error.message);
      submit.disabled = false;
      submit.textContent = '登录';
    }
  });

  function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.add('show');
  }

  try {
    await productApi.hot(1);
    const status = root.querySelector('#backend-status');
    status.classList.add('ok');
    status.innerHTML = '<span class="dot"></span>后端已连接 · 8080';
  } catch (error) {
    const status = root.querySelector('#backend-status');
    status.classList.add('bad');
    status.innerHTML = '<span class="dot"></span>后端未连接，请先启动 mall-backend';
  }
}