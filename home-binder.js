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
  const palette = ['#174e83','#58417e','#165b58','#723949'];
  const tutorialHint = 'Как пользоваться биндером?';
  function optionColor(value,index) {
    return /^#[a-f0-9]{6}$/i.test(value) ? value : palette[index % palette.length];
  }
  function optionInk(color) {
    const channels = color.slice(1).match(/../g).map(pair=>{
      const value = parseInt(pair,16) / 255;
      return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
    });
    const [red,green,blue] = channels;
    return .2126 * red + .7152 * green + .0722 * blue > .179 ? '#090c12' : '#fff';
  }

  const binder = document.getElementById('homeBinder');
  if (binder) {
    const trigger = binder.querySelector('.binder-trigger');
    const reveal = binder.querySelector('.binder-reveal');
    const options = binder.querySelector('.binder-options');
    let retry = false;

    function message(text) {
      const item = document.createElement('li');
      item.textContent = text;
      options.replaceChildren(item);
    }

    function appendOption(links, link, index) {
      const href = httpsUrl(link?.url);
      if (!href || !link.label?.trim()) return;
      const item = document.createElement('li');
      item.className = 'binder-option';
      const color = optionColor(link.background_color,index);
      item.style.setProperty('--option-bg',color);
      item.style.setProperty('--option-ink',optionInk(color));
      const anchor = document.createElement('a');
      anchor.className = 'binder-download';
      anchor.textContent = link.label;
      anchor.href = href;
      item.append(anchor);

      const tutorial = httpsUrl(link.tutorial_url);
      if (tutorial) {
        const help = document.createElement('a');
        help.className = 'binder-tutorial';
        help.href = tutorial;
        help.setAttribute('aria-label','Обучиться биндеру: ' + link.label);
        help.dataset.hint = tutorialHint;
        const icon = document.createElement('span');
        icon.setAttribute('aria-hidden','true');
        icon.textContent = '?';
        help.append(icon);
        item.append(help);
      }
      links.push(item);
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
        settings.links.forEach((link,index)=>appendOption(links,link,index));
        if (links.length) options.replaceChildren(...links);
        else message('Ссылки пока не добавлены.');
      } catch {
        retry = true;
        message('Ссылки не загрузились. Сверните и откройте список ещё раз.');
      }
    }

    function setOpen(open) {
      trigger.setAttribute('aria-expanded',String(open));
      reveal.inert = !open;
      if (open && retry) {
        retry = false;
        message('Загрузка ссылок…');
        load();
      }
    }
    trigger.addEventListener('click',()=>setOpen(trigger.getAttribute('aria-expanded')!=='true'));
    binder.addEventListener('keydown',event=>{
      if (event.key === 'Escape' && !reveal.inert) {
        trigger.focus();
        setOpen(false);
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
    row.querySelector('[name=tutorial_url]').value = item.tutorial_url || '';
    row.querySelector('[name=link_background]').value = optionColor(item.background_color,links.childElementCount);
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
      url:row.querySelector('[name=url]').value.trim(),
      tutorial_url:row.querySelector('[name=tutorial_url]').value.trim(),
      background_color:row.querySelector('[name=link_background]').value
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
