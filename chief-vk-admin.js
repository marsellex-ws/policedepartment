(() => {
  'use strict';
  const panel = document.getElementById('pdChiefVk');
  const form = panel.querySelector('form');
  const fields = form.elements;
  const status = panel.querySelector('[role=status]');
  const state = panel.querySelector('[data-vk-state]');
  const reload = panel.querySelector('[data-chief-vk-reload]');
  const controls = form.querySelector('fieldset');
  let request;
  let accessToken;
  let version;
  let busy = false;

  function render(settings) {
    version = settings.version;
    fields.enabled.checked = settings.enabled;
    fields.recipients.value = settings.recipients.join('\n');
    fields.token.value = '';
    fields.token.placeholder = settings.configured ? 'Ключ сохранён' : 'Ключ доступа сообщества';
    const queue = settings.pending ? 'В очереди · ' + settings.pending : '';
    state.textContent = [settings.enabled ? 'Отправка включена' : 'Отправка выключена',
      queue,settings.last_error].filter(Boolean).join(' · ');
  }
  async function load() {
    if (busy) return;
    const token = accessToken;
    busy = true;
    controls.disabled = true;
    reload.disabled = true;
    status.textContent = 'Загрузка…';
    try {
      const settings = await PolicePublicData.chiefVkSettings();
      if (token !== accessToken || token !== window.PoliceSession.get()) return;
      render(settings);
      status.textContent = '';
    } catch (error) {
      if (token === accessToken) status.textContent = error.message;
    } finally {
      busy = false;
      controls.disabled = !version;
      reload.disabled = false;
      if (token !== accessToken && accessToken) load();
    }
  }
  reload.onclick = load;
  form.addEventListener('submit',async event => {
    event.preventDefault();
    if (busy || !version) return;
    const recipients = [];
    for (const entry of fields.recipients.value.split(/[\s,;]+/).filter(Boolean)) {
      const matched = /^(?:https:\/\/(?:m\.)?vk\.(?:com|ru)\/id)?([1-9][0-9]{0,14})\/?$/i.exec(entry);
      if (!matched) {
        status.textContent = 'Укажите числовой ID или ссылку вида https://vk.ru/id123456';
        return;
      }
      recipients.push(matched[1]);
    }
    const token = accessToken;
    const payload = {
      enabled:fields.enabled.checked,recipients:[...new Set(recipients)],token:fields.token.value.trim()||null,version
    };
    busy = true;
    controls.disabled = true;
    reload.disabled = true;
    try {
      const data = await request('/api/portal/admin/chiefs/vk','PUT',payload);
      if (token !== accessToken || token !== window.PoliceSession.get()) return;
      render(data.settings);
      status.textContent = 'Настройки ВК сохранены';
    } catch (error) {
      if (token === accessToken) status.textContent = error.message;
    } finally {
      controls.disabled = !version;
      reload.disabled = false;
      busy = false;
      if (token !== accessToken && accessToken) load();
    }
  });

  window.addEventListener('pd-session-changed',() => {
    accessToken = null;
    version = null;
    form.reset();
    controls.disabled = true;
    state.textContent = '';
    status.textContent = '';
    panel.hidden = true;
  });
  window.PoliceChiefVkAdmin = Object.freeze({init(send,role) {
    const allowed = ['admin','developer'].includes(role);
    panel.hidden = !allowed;
    if (!allowed) return;
    request = send;
    const token = window.PoliceSession.get();
    if (accessToken !== token) {
      accessToken = token;
      version = null;
      load();
    }
  }});
})();
