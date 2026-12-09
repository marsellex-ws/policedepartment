/* Police Department: one site-wide 24-hour session from sign-in. */
(() => {
  'use strict';
  if (window.PoliceSession) return;
  const KEY = 'pd_site_token';
  const EXP = 'pd_site_token_expires_at';
  const DAY = 24 * 60 * 60 * 1000;
  function clear() {
    localStorage.removeItem(KEY);
    localStorage.removeItem(EXP);
    sessionStorage.removeItem(KEY);
    window.dispatchEvent(new Event('pd-session-changed'));
  }
  function get() {
    const value = localStorage.getItem(KEY);
    const expires = Number(localStorage.getItem(EXP) || 0);
    if (!value || !/^[0-9a-f]{64}$/i.test(value) || !Number.isFinite(expires) || expires <= Date.now()) {
      // Old tokens without a sign-in timestamp are not migrated with a new 24-hour clock.
      if (value || sessionStorage.getItem(KEY)) clear();
      return null;
    }
    if (sessionStorage.getItem(KEY) !== value) sessionStorage.setItem(KEY, value);
    return value;
  }
  function save(token) {
    if (typeof token !== 'string' || !/^[0-9a-f]{64}$/i.test(token)) throw new Error('Некорректная сессия');
    // The local timer uses the browser clock. The server independently enforces session expiry.
    localStorage.setItem(EXP, String(Date.now() + DAY));
    localStorage.setItem(KEY, token);
    sessionStorage.setItem(KEY, token);
    window.dispatchEvent(new Event('pd-session-changed'));
  }
  async function signIn(login,password) {
    const {session_token: token} = await window.PolicePublicData.login(login,password);
    let profile;
    try {
      profile = await window.PolicePublicData.session(token);
    } catch (error) {
      if (error.status === 401) throw new Error('Сервер не подтвердил новую сессию. Попробуйте войти ещё раз.');
      throw new Error('Не удалось загрузить профиль. Попробуйте войти ещё раз.');
    }
    if (!profile?.user) throw new Error('Не удалось загрузить профиль. Попробуйте войти ещё раз.');
    save(token);
    return {token,user:profile.user};
  }
  window.PoliceSession = Object.freeze({ get, save, signIn, clear, expiresAt: () => Number(localStorage.getItem(EXP) || 0) });
  // Keep the browser profile in sync across tabs. Don't blindly log out on network errors.
  window.addEventListener('pageshow', () => get());
})();
