(() => {
  'use strict';
  const panel = document.getElementById('panel-scratch');
  const button = panel.querySelector('button');
  const status = panel.querySelector('[role=status]');
  const result = panel.querySelector('[data-scratch-result]');
  const {node,read,write} = PoliceBonus;
  let active = false;
  let busy = false;
  let revision = 0;
  let owner;

  async function refresh() {
    if (!active || busy) return;
    const epoch = ++revision;
    const token = window.PoliceSession?.get();
    if (owner !== token) {
      owner = token;
      result.hidden = true;
      result.replaceChildren();
    }
    button.disabled = true;
    try {
      const state = await read('scratch');
      if (epoch !== revision || token !== window.PoliceSession?.get()) return;
      status.textContent = !state.ready ? 'Призы для скретча настраиваются'
        : !token ? 'Войдите на сайт, чтобы открыть скретч' : state.opened ? 'Следующий скретч в 00:00 МСК' : '';
      button.disabled = !state.ready || state.opened || !token;
    } catch (error) {
      if (epoch === revision) status.textContent = error.message;
    }
  }

  button.onclick = async () => {
    if (busy) return;
    const token = window.PoliceSession?.get();
    busy = true;
    button.disabled = true;
    status.textContent = '';
    try {
      const {result:reward} = await write('scratch');
      if (token !== window.PoliceSession?.get()) return;
      const link = node('a','Награды в профиле ↗');
      link.href = 'profile.html#settings';
      result.replaceChildren(node('strong',reward.prize.title),node('span','Приз №'+reward.id),link);
      if (reward.prize.description) result.insertBefore(node('p',reward.prize.description),link);
      result.hidden = false;
      status.textContent = 'Следующий скретч в 00:00 МСК';
    } catch (error) {
      if (token === window.PoliceSession?.get()) {
        status.textContent = error.message;
        button.disabled = false;
      }
    } finally {
      busy = false;
      if (token !== window.PoliceSession?.get()) refresh();
    }
  };
  for (const event of ['focus','pd-session-changed','storage']) window.addEventListener(event,refresh);
  setInterval(refresh,60000);
  window.PoliceScratch = Object.freeze({activate(on) {active = on;if (on) refresh();}});
})();
