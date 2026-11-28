(() => {
  'use strict';

  function httpsUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return '';
    try {
      const url = new URL(value);
      if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
    } catch {}
    return '';
  }

  const maxLinks = 12;
  const binder = document.getElementById('homeBinder');
  if (binder) {
    const trigger = binder.querySelector('summary');
    const options = binder.querySelector('.binder-options');
    function message(text) {
      const item = document.createElement('li');
      item.textContent = text;
      options.replaceChildren(item);
    }
    async function load() {
      try {
        const settings = await PolicePublicData.binder();
        if (/^#[a-f0-9]{6}$/i.test(settings.background_color)) {
          trigger.style.setProperty('--binder-bg',settings.background_color);
        }
        const background = httpsUrl(settings.background_url);
        if (background) trigger.style.setProperty('--binder-image','url(' + JSON.stringify(background) + ')');
        const links = [];
        for (const link of settings.links) {
          const href = httpsUrl(link?.url);
          if (!href || !link.label?.trim()) continue;
          const item = document.createElement('li');
          const anchor = document.createElement('a');
          anchor.textContent = link.label;
          anchor.href = href;
          item.append(anchor);
          links.push(item);
        }
        if (links.length) options.replaceChildren(...links);
        else message('Ссылки пока не добавлены.');
      } catch {
        message('Ссылки не загрузились. Сверните и откройте список ещё раз.');
        binder.addEventListener('toggle',function retry() {
          if (!binder.open) return;
          binder.removeEventListener('toggle',retry);
          load();
        });
      }
    }
    binder.addEventListener('keydown',event=>{
      if (event.key === 'Escape' && binder.open) {
        binder.open = false;
        trigger.focus();
      }
    });
    load();
  }

  const form = document.getElementById('binderSettings');
  if (!form) return;
  const links = form.querySelector('.binder-links');
  const fieldset = form.querySelector('fieldset');
  const status = form.querySelector('.binder-status');
  const add = form.querySelector('[data-binder-add]');
  const reload = form.querySelector('[data-binder-reload]');
  const template = document.getElementById('binderLinkFields');
  let settings;
  let busy = false;
  let request;

  function updateControls() {
    reload.disabled = busy;
    fieldset.disabled = busy || !settings;
    add.disabled = links.childElementCount >= maxLinks;
  }

  function addRow(item = {}) {
    const row = template.content.firstElementChild.cloneNode(true);
    row.querySelector('[name=label]').value = item.label || '';
    row.querySelector('[name=url]').value = item.url || '';
    row.querySelector('button').addEventListener('click',()=>{
      row.remove();
      updateControls();
      add.focus();
    });
    links.append(row);
    updateControls();
    return row;
  }

  function showSettings(value) {
    settings = value;
    form.elements.background_color.value = value.background_color;
    form.elements.background_url.value = value.background_url;
    links.replaceChildren();
    value.links.forEach(addRow);
  }

  async function loadSettings() {
    if (busy) return;
    busy = true;
    updateControls();
    status.textContent = 'Загрузка настроек…';
    try {
      showSettings(await PolicePublicData.binder());
      status.textContent = '';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      busy = false;
      updateControls();
    }
  }

  add.addEventListener('click',()=>addRow().querySelector('input').focus());
  reload.addEventListener('click',loadSettings);
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if (busy || !settings) return;
    const rows = Array.from(links.children,row=>({
      label:row.querySelector('[name=label]').value.trim(),
      url:row.querySelector('[name=url]').value.trim()
    }));
    const payload = {
      background_color:form.elements.background_color.value,
      background_url:form.elements.background_url.value.trim(),
      version:settings.version,
      links:rows
    };
    busy = true;
    updateControls();
    status.textContent = 'Сохранение…';
    try {
      const reply = await request('/api/portal/admin/binder','PUT',payload);
      showSettings(reply.settings);
      status.textContent = 'Настройки сохранены.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      busy = false;
      updateControls();
    }
  });
  window.PoliceBinderAdmin = Object.freeze({
    init(send) {
      request = send;
      if (!settings && !busy) loadSettings();
    }
  });
})();
