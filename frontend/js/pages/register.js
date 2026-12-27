/* ------------------------------- 注册 ------------------------------- */
import { userApi } from '../api.js';
import { setUser, toast, refreshCartCount, navigate } from '../store.js';
import { icon } from '../components.js';

export async function render(root) {
  root.innerHTML = `
    <div class="auth-page auth-register">
      <aside class="auth-visual">
        <a class="auth-brand" href="#/">
          <span class="brand-mark">饷</span>
          <span class="brand-text"><strong>饷店</strong><small>XIANGDIAN</small></span>
        </a>
        <div class="auth-copy">
          <h1>注册一个账号，<br />把好物<em>带回家</em>。</h1>
          <p>注册成功后会自动登录。用户名与手机号在数据库中有唯一索引，密码经 MD5 加密后落库，接口不会回传密码。</p>
          <ul class="auth-points">
            <li><span class="ico">${icon('check', 14)}</span>用户名 4~20 位，密码 6~20 位</li>
            <li><span class="ico">${icon('phone', 14)}</span>手机号需为 11 位有效号码</li>
            <li><span class="ico">${icon('spark', 14)}</span>注册即送新手优惠券（演示环境以领券中心为准）</li>
          </ul>
        </div>
        <img class="auth-visual-img" src="assets/img/hero.webp" alt="饷店好物" />
        <div class="auth-visual-foot">软件体系结构 · 实验九 · 前端页面实现与前后端联调</div>
      </aside>

      <section class="auth-main">
        <div class="auth-card">
          <a class="auth-back" href="#/">${icon('arrowLeft', 14)} 返回首页</a>
          <div class="eyebrow">CREATE ACCOUNT</div>
          <h2>加入饷店</h2>
          <p class="lead">填写下面的信息创建账号，注册成功后自动登录。</p>

          <div class="auth-error" id="auth-error" role="alert"></div>

          <form class="auth-form" id="register-form" novalidate>
            <div class="field" data-field="username">
              <label for="username">用户名 <span class="req">*</span></label>
              <input class="input" id="username" name="username" autocomplete="username" placeholder="4~20 位，登录时使用" />
              <span class="error"></span>
            </div>
            <div class="field" data-field="nickname">
              <label for="nickname">昵称 <span class="req">*</span></label>
              <input class="input" id="nickname" name="nickname" autocomplete="nickname" placeholder="显示在个人中心" />
              <span class="error"></span>
            </div>
            <div class="field" data-field="phone">
              <label for="phone">手机号 <span class="req">*</span></label>
              <input class="input" id="phone" name="phone" inputmode="tel" autocomplete="tel" placeholder="11 位手机号" />
              <span class="error"></span>
            </div>
            <div class="field" data-field="email">
              <label for="email">邮箱（选填）</label>
              <input class="input" id="email" name="email" type="email" autocomplete="email" placeholder="name@example.com" />
              <span class="error"></span>
            </div>
            <div class="field" data-field="password">
              <label for="password">密码 <span class="req">*</span></label>
              <div class="password-wrap">
                <input class="input" id="password" name="password" type="password" autocomplete="new-password" placeholder="6~20 位" />
                <button class="password-toggle" type="button" id="toggle-password" aria-label="显示密码">显示</button>
              </div>
              <span class="error"></span>
            </div>
            <div class="field" data-field="confirm">
              <label for="confirm">确认密码 <span class="req">*</span></label>
              <input class="input" id="confirm" name="confirm" type="password" autocomplete="new-password" placeholder="再次输入密码" />
              <span class="error"></span>
            </div>
            <button class="btn btn-primary btn-lg btn-block auth-submit" type="submit" id="register-submit">注册并登录</button>
          </form>

          <div class="auth-switch">已经有账号了？<a href="#/login">直接登录</a></div>
        </div>
      </section>
    </div>`;

  const form = root.querySelector('#register-form');
  const errorBox = root.querySelector('#auth-error');
  const submit = root.querySelector('#register-submit');
  const password = root.querySelector('#password');

  root.querySelector('#toggle-password').addEventListener('click', (event) => {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    event.currentTarget.textContent = show ? '隐藏' : '显示';
  });

  const setError = (name, message) => {
    const field = root.querySelector(`[data-field="${name}"]`);
    field.classList.toggle('invalid', Boolean(message));
    field.querySelector('.error').textContent = message || '';
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.classList.remove('show');
    const values = {
      username: form.username.value.trim(),
      nickname: form.nickname.value.trim(),
      phone: form.phone.value.trim(),
      email: form.email.value.trim(),
      password: form.password.value,
      confirm: form.confirm.value,
    };
    let ok = true;
    if (!/^[A-Za-z0-9_]{4,20}$/.test(values.username)) { setError('username', '用户名需为 4~20 位字母、数字或下划线'); ok = false; } else setError('username', '');
    if (!values.nickname) { setError('nickname', '请填写昵称'); ok = false; } else setError('nickname', '');
    if (!/^1[3-9]\d{9}$/.test(values.phone)) { setError('phone', '请填写 11 位有效手机号'); ok = false; } else setError('phone', '');
    if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) { setError('email', '邮箱格式不正确'); ok = false; } else setError('email', '');
    if (values.password.length < 6 || values.password.length > 20) { setError('password', '密码长度需为 6~20 位'); ok = false; } else setError('password', '');
    if (values.confirm !== values.password) { setError('confirm', '两次输入的密码不一致'); ok = false; } else setError('confirm', '');
    if (!ok) return;

    submit.disabled = true;
    submit.textContent = '注册中…';
    try {
      await userApi.register({
        username: values.username,
        password: values.password,
        nickname: values.nickname,
        phone: values.phone,
        email: values.email || null,
      });
      const user = await userApi.login(values.username, values.password);
      setUser(user);
      await refreshCartCount();
      toast('注册成功，已自动登录', 'success');
      navigate('#/');
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.classList.add('show');
      submit.disabled = false;
      submit.textContent = '注册并登录';
    }
  });
}