(() => {
  'use strict';

  const maxButtons = 8;
  const maxLinks = 12;
  const palette = ['#174e83', '#58417e', '#165b58', '#723949'];
  const tiles = {
    registry: 'Реестр наказаний',
    exams: 'Электронные экзамены',
    thefts: 'Угонки',
    handbook: 'Справочник полиции',
    news: 'Новости и обновления',
    leadership: 'Руководство полиции',
    chiefs: 'Активность шефов',
    employees: 'Топ сотрудников',
    quests: 'Система квестов для ст. состава',
    bonuses: 'Бонусы'
  };
  const tileIds = Object.keys(tiles);

  function create(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function httpsUrl(value) {
    try {
      const url = new URL(value);
      if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
    } catch {}
    return '';
  }

  function color(value, fallback) {
    return /^#[a-f0-9]{6}$/i.test(value) ? value : fallback;
  }

  function ink(background) {
    const [red, green, blue] = background.slice(1).match(/../g).map(pair => {
      const value = parseInt(pair, 16) / 255;
      return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
    });
    return .2126 * red + .7152 * green + .0722 * blue > .179 ? '#090c12' : '#fff';
  }

  function savedButtons(settings) {
    if (Array.isArray(settings.buttons)) return settings.buttons;
    return [{
      label: 'Скачать биндер', type: 'list',
      background_color: settings.background_color, background_url: settings.background_url,
      links: settings.links
    }];
  }

  function savedOrder(settings) {
    const valid = (settings.tile_order || []).filter(id => tileIds.includes(id));
    return [...new Set([...valid, ...tileIds])];
  }

  function appearance(node, item, fallback) {
    const background = color(item.background_color, fallback);
    const image = httpsUrl(item.background_url);
    node.style.setProperty('--binder-bg', background);
    node.style.setProperty('--binder-ink', image ? '#fff' : ink(background));
    if (image) node.style.setProperty('--binder-image', 'url(' + JSON.stringify(image) + ')');
  }

  function buttonLabel(node, item) {
    const label = create('span', 'binder-label', item.label);
    node.append(label);
    const src = httpsUrl(item.image_url);
    if (!src) return;
    const image = create('img', 'binder-image');
    image.alt = '';
    node.setAttribute('aria-label', item.label);
    label.hidden = true;
    image.addEventListener('error', () => {
      image.remove();
      label.hidden = false;
    }, {once: true});
    image.src = src;
    node.append(image);
  }

  function optionsList(links) {
    const list = create('ul', 'binder-options');
    links.forEach((link, index) => {
      const href = httpsUrl(link.url);
      if (!href || !link.label) return;
      const item = create('li', 'binder-option');
      appearance(item, link, palette[index % palette.length]);
      const anchor = create('a', 'binder-download');
      anchor.href = href;
      buttonLabel(anchor, link);
      item.append(anchor);

      const tutorial = httpsUrl(link.tutorial_url);
      if (tutorial) {
        const help = create('a', 'binder-tutorial');
        help.href = tutorial;
        help.setAttribute('aria-label', 'Как пользоваться биндером? ' + link.label);
        help.title = 'Как пользоваться биндером?';
        const icon = create('span', '', '?');
        icon.setAttribute('aria-hidden', 'true');
        help.append(icon);
        item.append(help);
      }
      list.append(item);
    });
    return list;
  }

  function panelButton(item, index) {
    if (!item.label) return null;
    const block = create('div', 'binder-entry');
    if (item.type === 'link') {
      const href = httpsUrl(item.url);
      if (!href) return null;
      const anchor = create('a', 'binder-trigger');
      anchor.href = href;
      appearance(anchor, item, '#185aab');
      buttonLabel(anchor, item);
      block.append(anchor);
      return block;
    }

    const list = optionsList(item.links || []);
    if (!list.childElementCount) return null;
    const trigger = create('button', 'binder-trigger');
    trigger.type = 'button';
    appearance(trigger, item, '#185aab');
    buttonLabel(trigger, item);
    const chevron = create('span', 'binder-chevron');
    chevron.setAttribute('aria-hidden', 'true');
    trigger.append(chevron);

    const reveal = create('div', 'binder-reveal');
    const clip = create('div', 'binder-reveal-clip');
    reveal.id = 'binderReveal-' + index;
    trigger.setAttribute('aria-controls', reveal.id);
    clip.append(list);
    reveal.append(clip);
    block.append(trigger, reveal);

    function setOpen(open) {
      trigger.setAttribute('aria-expanded', String(open));
      reveal.inert = !open;
    }
    setOpen(false);
    trigger.addEventListener('click', () => setOpen(reveal.inert));
    block.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || reveal.inert) return;
      setOpen(false);
      trigger.focus();
      event.stopPropagation();
    });
    return block;
  }

  const panel = document.getElementById('homeBinder');
  if (panel) {
    async function loadPanel() {
      try {
        const settings = await PolicePublicData.binder();
        panel.replaceChildren(...savedButtons(settings).map(panelButton).filter(Boolean));
        const order = savedOrder(settings);
        const services = document.getElementById('services');
        const cards = new Map(Array.from(services.querySelectorAll('[data-home-tile]'), card => [card.dataset.homeTile, card]));
        if (order.some((id, index) => cards.get(id) !== services.children[index])) {
          order.forEach(id => {
            if (cards.has(id)) services.append(cards.get(id));
          });
        }
      } catch {
        const retry = create('button', 'binder-trigger', 'Повторить загрузку');
        retry.type = 'button';
        retry.addEventListener('click', () => {
          retry.disabled = true;
          loadPanel();
        });
        panel.replaceChildren(retry);
      }
    }
    loadPanel();
  }

  const form = document.getElementById('binderSettings');
  if (!form) return;
  const buttons = form.querySelector('[data-panel-buttons]');
  const tileList = form.querySelector('[data-panel-tiles]');
  const fieldset = form.querySelector('fieldset');
  const status = form.querySelector('.binder-status');
  const add = form.querySelector('[data-binder-add]');
  const reload = form.querySelector('[data-binder-reload]');
  const template = document.getElementById('panelEditFields');
  let settings;
  let busy = false;
  let request;

  function control(label, icon) {
    const button = create('button', 'pd-admin-btn pd-admin-ghost binder-control', icon);
    button.type = 'button';
    button.setAttribute('aria-label', label);
    button.title = label;
    return button;
  }

  function sortControls(row, remove) {
    const controls = row.querySelector('.binder-sort-controls');
    const grip = create('span', 'binder-grip', '⠿');
    grip.draggable = true;
    grip.title = 'Перетащить';
    const up = control('Переместить выше', '↑');
    const down = control('Переместить ниже', '↓');
    up.addEventListener('click', () => {
      row.previousElementSibling?.before(row);
      up.focus();
    });
    down.addEventListener('click', () => {
      row.nextElementSibling?.after(row);
      down.focus();
    });
    controls.append(grip, up, down);
    if (remove) {
      const del = control('Удалить', '×');
      del.addEventListener('click', remove);
      controls.append(del);
    }
  }

  function sortable(list) {
    let moving = null;
    let marked = null;
    function rowAt(target) {
      const row = target.closest('[data-sort-item]');
      return row?.parentElement === list ? row : null;
    }
    function clearMarker() {
      marked?.removeAttribute('data-drop');
      marked = null;
    }
    function stopSorting() {
      clearMarker();
      moving?.classList.remove('binder-dragging');
      moving = null;
    }
    list.addEventListener('dragstart', event => {
      if (!event.target.matches('.binder-grip')) return;
      if (fieldset.disabled) {
        event.preventDefault();
        return;
      }
      moving = rowAt(event.target);
      if (!moving) return;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', 'panel-order');
      moving.classList.add('binder-dragging');
    });
    list.addEventListener('dragover', event => {
      if (!moving) return;
      const row = rowAt(event.target);
      clearMarker();
      if (!row || row === moving) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      const {top, height} = row.getBoundingClientRect();
      row.dataset.drop = event.clientY < top + height / 2 ? 'before' : 'after';
      marked = row;
    });
    list.addEventListener('dragleave', event => {
      if (!list.contains(event.relatedTarget)) clearMarker();
    });
    list.addEventListener('drop', event => {
      if (!moving || !marked || marked !== rowAt(event.target)) return;
      event.preventDefault();
      if (marked.dataset.drop === 'before') marked.before(moving);
      else marked.after(moving);
      stopSorting();
    });
    list.addEventListener('dragend', stopSorting);
  }

  function updateControls() {
    reload.disabled = busy;
    fieldset.disabled = busy || !settings;
    add.disabled = buttons.childElementCount >= maxButtons;
  }

  function fileData(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.addEventListener('load', () => resolve(reader.result.split(',')[1]));
      reader.addEventListener('error', () => reject(Error('Файл не читается')));
      reader.readAsDataURL(file);
    });
  }

  async function upload(input, url) {
    const file = input.files[0];
    if (!file || busy) return;
    input.value = '';
    if (file.size > 2 * 1024 * 1024) {
      status.textContent = 'Максимальный размер картинки — 2 МБ';
      return;
    }
    busy = true;
    updateControls();
    status.textContent = 'Загрузка картинки…';
    try {
      const result = await request('/api/portal/admin/homepage-panel/image', 'POST', {base64: await fileData(file)});
      url.value = result.image_url;
      status.textContent = 'Картинка загружена';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      busy = false;
      updateControls();
    }
  }

  const appearanceFields = ['label', 'background_color', 'image_url', 'background_url'];

  function addRow(list, item, isOption, onChange) {
    const row = template.content.firstElementChild.cloneNode(true);
    const fields = row.querySelector('.binder-edit-fields');
    const summary = row.querySelector('summary');
    const input = name => fields.querySelector('[name=' + name + ']');
    for (const name of [...appearanceFields, 'url', 'tutorial_url']) input(name).value = item[name] || '';
    const updateTitle = () => { summary.textContent = input('label').value.trim() || (isOption ? 'Новая ссылка' : 'Новая кнопка'); };
    input('label').addEventListener('input', updateTitle);
    updateTitle();
    input('background_color').value = color(item.background_color, isOption ? palette[list.childElementCount % palette.length] : '#185aab');
    input('image_file').addEventListener('change', () => upload(input('image_file'), input('image_url')));
    sortControls(row, () => {
      row.remove();
      onChange();
    });

    if (isOption) {
      fields.querySelector('[data-panel-type]').remove();
      row.querySelector('[data-panel-options]').remove();
    } else {
      fields.querySelector('[data-panel-tutorial]').remove();
      const options = row.querySelector('[data-panel-options]');
      const links = options.querySelector('[data-panel-links]');
      const addLink = options.querySelector('[data-panel-add-link]');
      const updateLinkLimit = () => { addLink.disabled = links.childElementCount >= maxLinks; };
      sortable(links);
      for (const link of item.links || []) addRow(links, link, true, updateLinkLimit);
      addLink.addEventListener('click', () => editRow(addRow(links, {}, true, updateLinkLimit)));
      input('type').value = item.type || 'link';

      function showType() {
        const isList = input('type').value === 'list';
        input('url').disabled = isList;
        fields.querySelector('[data-panel-url]').hidden = isList;
        options.hidden = !isList;
        links.querySelectorAll('input').forEach(field => { field.disabled = !isList; });
      }
      input('type').addEventListener('change', showType);
      showType();
      updateLinkLimit();
    }
    list.append(row);
    onChange();
    return row;
  }

  function editRow(row) {
    row.querySelector('details').open = true;
    row.querySelector('[name=label]').focus();
  }

  function readRow(row, isOption) {
    const fields = row.querySelector('.binder-edit-fields');
    const value = name => fields.querySelector('[name=' + name + ']').value.trim();
    const item = Object.fromEntries(appearanceFields.map(name => [name, value(name)]));
    if (isOption) return {...item, url: value('url'), tutorial_url: value('tutorial_url')};
    const type = value('type');
    if (type === 'link') return {...item, type, url: value('url')};
    const links = Array.from(row.querySelector('[data-panel-links]').children, link => readRow(link, true));
    return {...item, type, links};
  }

  function showSettings(value) {
    settings = value;
    buttons.replaceChildren();
    savedButtons(value).forEach(item => addRow(buttons, item, false, updateControls));
    tileList.replaceChildren();
    for (const id of savedOrder(value)) {
      const row = create('div', 'binder-tile-row');
      row.dataset.sortItem = '';
      row.dataset.tile = id;
      row.append(create('span', '', tiles[id]), create('div', 'binder-sort-controls'));
      sortControls(row);
      tileList.append(row);
    }
  }

  async function loadSettings() {
    if (busy) return;
    busy = true;
    updateControls();
    status.textContent = 'Загрузка…';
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

  sortable(buttons);
  sortable(tileList);
  add.addEventListener('click', () => editRow(addRow(buttons, {}, false, updateControls)));
  reload.addEventListener('click', loadSettings);
  form.addEventListener('invalid', event => {
    let details = event.target.closest('details');
    while (details) {
      details.open = true;
      details = details.parentElement.closest('details');
    }
  }, true);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !settings) return;
    const payload = {
      version: settings.version,
      buttons: Array.from(buttons.children, row => readRow(row, false)),
      tile_order: Array.from(tileList.children, row => row.dataset.tile)
    };
    busy = true;
    updateControls();
    status.textContent = 'Сохранение…';
    try {
      const result = await request('/api/portal/admin/homepage-panel', 'PUT', payload);
      settings = result.settings;
      status.textContent = 'Сохранено';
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
