(() => {
  'use strict';
  const {node,read,write} = PoliceBonus;
  const panel = node('aside',null,'bonus-notices');
  panel.hidden = true;
  panel.setAttribute('aria-label','Уведомления о призах');
  document.body.append(panel);
  const title = node('strong','Уведомления о призах');
  const list = node('div');
  list.setAttribute('aria-live','polite');
  const dismiss = node('button','Прочитано','case-open');
  const close = node('button','Закрыть','case-open');
  close.type = 'button';
  close.onclick = () => { panel.hidden = true; };
  const link = node('a','Награды в профиле ↗');
  link.href = 'profile.html#settings';
  const actions = node('div',null,'bonus-tools');
  actions.append(dismiss,close,link);
  panel.append(title,list,actions);
  const messages = {issued:'Админ выдал вам приз!',pending:'Приз снова ожидает выдачи.',void:'Админ обнулил приз.'};
  let through;
  let previousToken;
  let busy = false;

  async function check(manual = false) {
    const token = window.PoliceSession?.get();
    if (token !== previousToken) {
      previousToken = token;
      panel.hidden = true;
      list.replaceChildren();
      through = null;
    }
    if (busy || document.hidden && !manual) return;
    if (!token) {
      if (manual) {
        dismiss.hidden = true;
        list.replaceChildren(node('p','Войдите на сайт, чтобы увидеть уведомления.'));
        panel.hidden = false;
      }
      return;
    }
    busy = true;
    try {
      const {items} = await read('notices');
      if (token !== window.PoliceSession.get()) return;
      const latest = items[0]?.id;
      if (!latest && !manual) panel.hidden = true;
      if (manual || latest && latest !== through) panel.hidden = false;
      dismiss.hidden = !latest;
      if (latest !== through && latest) window.PoliceBonusProfile?.load();
      through = latest;
      dismiss.textContent = 'Прочитано';
      list.replaceChildren(...items.map(item => {
        const message = node('p',`По вашему призу №${item.reward_id} изменён статус. ${messages[item.status]}`);
        message.dataset.notice = item.id;
        return message;
      }));
      if (!latest && manual) list.append(node('p','Новых уведомлений нет.'));
    } catch (error) {
      if (error.status === 401) panel.hidden = true;
    } finally {
      busy = false;
    }
  }

  dismiss.addEventListener('click',async () => {
    if (busy || !through) return;
    // Mark only the displayed page. Older unread notifications remain available.
    busy = true;
    dismiss.disabled = true;
    try {
      const ids = [...list.children].map(element => Number(element.dataset.notice)).filter(Boolean);
      await write('seen',{ids});
      panel.hidden = true;
    } catch {
      dismiss.textContent = 'Повторить';
    } finally {
      busy = false;
      dismiss.disabled = false;
      check();
    }
  });
  setInterval(check,25000);
  for (const event of ['focus','pageshow','storage','pd-session-changed']) window.addEventListener(event,() => check());
  document.addEventListener('visibilitychange',() => check());
  window.PoliceBonusNotices = Object.freeze({open:() => check(true)});
  check();
})();
