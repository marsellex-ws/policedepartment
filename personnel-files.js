(() => {
  'use strict';

  const ranks = ['Рядовой', 'Сержант', 'Ст. сержант', 'Лейтенант', 'Ст. лейтенант',
    'Капитан', 'Майор', 'Подполковник', 'Полковник', 'Генерал'];
  const byId = id => document.getElementById(id);
  const department = byId('personnelDepartment');
  const archive = byId('personnelArchive');
  const list = byId('personnelList');
  const editor = byId('personnelEditor');
  const fields = editor.elements;
  const fieldset = editor.querySelector('fieldset');
  const title = byId('personnelTitle');
  const history = byId('personnelHistory');
  const status = byId('personnelStatus');
  const create = byId('personnelNew');
  const previous = byId('personnelPrev');
  const next = byId('personnelNext');
  const reload = byId('personnelReload');
  const save = byId('personnelSave');
  const close = byId('personnelClose');
  const endpoint = '/api/portal/admin/personnel-files';
  const pageSize = 25;
  const textFields = ['division', 'nickname', 'account_number', 'birth_date', 'phone', 'contact'];
  let filter = {department: department.value, archived:false};
  let offset = 0;
  let loaded = false;
  let busy = false;
  let dirty = false;
  let selected;
  let newId;
  let request;

  function element(tag, text) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  }

  function recordTitle(record) {
    return '[' + record.division + '] ' + record.nickname + ' [' + record.account_number + ']';
  }

  function updateTitle() {
    const record = Object.fromEntries(textFields.slice(0, 3).map(name => [name, fields[name].value.trim()]));
    title.textContent = Object.values(record).every(Boolean) ? recordTitle(record) : 'Новое личное дело';
  }

  const promotions = ranks.map((name, index) => {
    const rank = index + 1;
    const label = '[' + rank + '] ' + name;
    fields.rank.add(new Option(label, rank));
    byId('personnelRulesRanks').append(element('li', name));

    const row = element('div');
    row.className = 'personnel-promotion';
    const dateLabel = element('label', 'Дата');
    const date = element('input');
    date.type = 'date';
    dateLabel.append(date);
    const screenshotLabel = element('label', 'Ссылка на скриншот');
    const screenshot = element('input');
    screenshot.type = 'url';
    screenshot.maxLength = 1500;
    screenshotLabel.append(screenshot);
    const link = element('a', 'Открыть скриншот ↗');
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.hidden = true;
    const refreshLink = () => {
      link.hidden = true;
      link.removeAttribute('href');
      try {
        const url = new URL(screenshot.value);
        if (url.protocol === 'https:' && !url.username && !url.password) {
          link.href = url.href;
          link.hidden = false;
        }
      } catch {}
    };
    screenshot.addEventListener('input', refreshLink);
    row.append(element('strong', label), dateLabel, screenshotLabel, link);
    byId('personnelPromotions').append(row);
    return {rank, date, screenshot, refreshLink};
  });

  function controls(value) {
    busy = value;
    for (const control of [department, archive, create, previous, next, reload, ...list.querySelectorAll('button')]) {
      control.disabled = value;
    }
    const archived = Boolean(selected?.archived_at);
    fieldset.disabled = value || archived;
    save.hidden = archived;
    close.hidden = !selected || archived;
  }

  function showEditor(item) {
    selected = item;
    editor.reset();
    if (!item) newId = crypto.randomUUID();
    fields.department.value = item?.department || filter.department;
    fields.rank.value = String(item?.rank || 1);
    for (const name of textFields) fields[name].value = item?.[name] || '';
    for (const entry of promotions) {
      const row = item?.promotions.find(row => row.rank === entry.rank);
      entry.date.value = row?.date || '';
      entry.screenshot.value = row?.screenshot || '';
      entry.refreshLink();
    }
    dirty = false;
    updateTitle();
    history.open = false;
    editor.hidden = false;
    for (const button of list.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.file === item?.id));
    }
    controls(busy);
  }

  function leaveEditor() {
    if (dirty && !window.confirm('Сбросить несохранённые изменения?')) return false;
    editor.hidden = true;
    dirty = false;
    selected = undefined;
    return true;
  }

  function renderList(items) {
    list.replaceChildren();
    if (!items.length) {
      list.append(element('p', filter.archived ? 'В архиве пока нет дел' : 'В департаменте пока нет личных дел'));
      return;
    }
    for (const item of items) {
      const button = element('button');
      button.type = 'button';
      button.dataset.file = item.id;
      button.setAttribute('aria-pressed', String(selected?.id === item.id));
      button.append(element('strong', recordTitle(item)), element('small', ranks[item.rank - 1]));
      button.addEventListener('click', () => openFile(item.id));
      list.append(button);
    }
  }

  async function loadList(target, notice = '') {
    controls(true);
    list.setAttribute('aria-busy', 'true');
    status.textContent = notice || 'Загрузка…';
    try {
      let {items} = await PolicePublicData.personnelFiles(filter.department, filter.archived, target);
      if (!items.length && target > 0) {
        target -= pageSize;
        ({items} = await PolicePublicData.personnelFiles(filter.department, filter.archived, target));
      }
      offset = target;
      loaded = true;
      previous.hidden = !offset;
      next.hidden = items.length <= pageSize;
      renderList(items.slice(0, pageSize));
      status.textContent = notice;
    } catch (error) {
      list.replaceChildren();
      previous.hidden = next.hidden = true;
      status.textContent = notice ? notice + ' Не удалось обновить список.' : error.message;
    } finally {
      list.setAttribute('aria-busy', 'false');
      controls(false);
    }
  }

  async function openFile(id) {
    if (!leaveEditor()) return;
    controls(true);
    status.textContent = 'Загрузка…';
    try {
      const {item} = await PolicePublicData.personnelFiles(filter.department, filter.archived, 0, id);
      showEditor(item);
      status.textContent = '';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      controls(false);
    }
  }

  function setFilter() {
    if (!leaveEditor()) {
      department.value = filter.department;
      archive.value = filter.archived ? 'archive' : 'active';
      return;
    }
    filter = {department:department.value, archived:archive.value === 'archive'};
    loadList(0);
  }

  function collectPromotions() {
    const entries = [];
    for (const {rank, date, screenshot} of promotions) {
      const url = screenshot.value.trim();
      if (!date.value && !url) continue;
      if (!date.value || !url || !url.startsWith('https://')) {
        history.open = true;
        (date.value ? screenshot : date).focus();
        throw Error('Для звания «' + ranks[rank - 1] + '» укажите дату и HTTPS-ссылку на скриншот');
      }
      entries.push({rank,date:date.value,screenshot:url});
    }
    return entries;
  }

  department.addEventListener('change', setFilter);
  archive.addEventListener('change', setFilter);
  previous.addEventListener('click', () => loadList(offset - pageSize));
  next.addEventListener('click', () => loadList(offset + pageSize));
  reload.addEventListener('click', () => { if (leaveEditor()) loadList(offset); });
  create.addEventListener('click', () => {
    if (!leaveEditor()) return;
    showEditor(null);
    status.textContent = '';
    fields.division.focus();
  });
  editor.addEventListener('input', () => {
    dirty = true;
    updateTitle();
  });
  editor.addEventListener('invalid', event => {
    if (history.contains(event.target)) history.open = true;
  }, true);
  editor.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || selected?.archived_at) return;
    try {
      const payload = Object.fromEntries(textFields.map(name => [name, fields[name].value.trim()]));
      payload.department = fields.department.value;
      payload.rank = Number(fields.rank.value);
      payload.promotions = collectPromotions();
      payload.id = selected?.id || newId;
      payload.version = selected?.version;
      controls(true);
      status.textContent = 'Сохранение…';
      const {item} = await request(endpoint, selected ? 'PUT' : 'POST', payload);
      department.value = item.department;
      archive.value = 'active';
      filter = {department:item.department, archived:false};
      showEditor(item);
      await loadList(0, 'Личное дело сохранено');
    } catch (error) {
      status.textContent = error.message;
    } finally {
      controls(false);
    }
  });

  close.addEventListener('click', async () => {
    if (busy || !selected || selected.archived_at) return;
    if (!window.confirm('Отправить дело «' + recordTitle(selected) + '» в архив?')) return;
    controls(true);
    status.textContent = 'Архивирование…';
    try {
      await request(endpoint, 'PATCH', {id:selected.id,version:selected.version});
      dirty = false;
      leaveEditor();
      await loadList(offset, 'Личное дело в архиве');
    } catch (error) {
      status.textContent = error.message;
    } finally {
      controls(false);
    }
  });

  window.addEventListener('beforeunload',event=>{
    if (!dirty) return;
    event.preventDefault();
    event.returnValue = true;
  });
  window.PolicePersonnelAdmin = Object.freeze({
    init(send) {
      request = send;
      if (!loaded && !busy) loadList(0);
    }
  });
})();
