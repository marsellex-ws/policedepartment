(() => {
  'use strict';
  const root = document.getElementById('pdAdminPrizeCatalog');
  const {cases,node,read} = PoliceBonus;
  const form = root.querySelector('form');
  const fields = form.elements;
  const list = root.querySelector('ul');
  const more = root.querySelector('[data-prizes-more]');
  const status = root.querySelector('[role=status]');
  const remove = root.querySelector('[data-prize-remove]');
  const heading = root.querySelector('[data-prize-title]');
  const preview = root.querySelector('[data-prize-preview]');
  const choices = root.querySelector('[data-prize-cases]');
  const range = root.querySelector('[data-prize-range]');
  const cash = root.querySelector('[data-prize-amount]');
  const path = '/api/portal/admin/bonus/';
  let request;
  let current;
  let offset = 0;
  let loading = false;
  let saving = false;
  let generation = 0;

  for (const [key,label] of Object.entries(cases)) {
    const field = node('label');
    const box = node('input');
    box.type = 'checkbox';
    box.name = 'case_keys';
    box.value = key;
    field.append(box,document.createTextNode(label));
    choices.append(field);
  }
  function caseInputs() {
    return [...choices.querySelectorAll('input[name=case_keys]')];
  }

  function showImage() {
    try {
      const url = new URL(fields.image_url.value);
      if (url.protocol !== 'https:' || url.username || url.password) throw Error();
      preview.src = url.href;
      preview.hidden = false;
    } catch {
      preview.removeAttribute('src');
      preview.hidden = true;
    }
  }

  function syncFields() {
    const kind = fields.kind.value;
    cash.hidden = kind !== 'money';
    fields.amount.required = !cash.hidden;
    range.hidden = !fields.is_enabled.checked;
    choices.hidden = !fields.uses_cases.checked;
    for (const box of caseInputs()) {
      box.disabled = box.value === 'money' && kind !== 'money' ||
        box.value === 'loyal' && !['pardon','perk'].includes(kind);
      if (box.disabled) box.checked = false;
    }
  }

  function edit(prize = {}) {
    current = prize;
    form.reset();
    for (const key of ['name','description','image_url','icon','tier','hp','armor','sort_order','kind','amount']) {
      if (prize[key] != null) fields[key].value = prize[key];
    }
    for (const key of ['is_enabled','uses_scratch']) fields[key].checked = Boolean(prize[key]);
    fields.uses_cases.checked = Boolean(prize.case_keys?.length);
    for (const box of caseInputs()) box.checked = prize.case_keys?.includes(box.value) || false;
    heading.textContent = prize.id ? 'Редактировать приз' : 'Новый приз';
    remove.hidden = !prize.id;
    syncFields();
    showImage();
  }

  function usage(prize) {
    return [prize.is_enabled && 'Тир', prize.uses_scratch && 'Скретч',
      ...(prize.case_keys || []).map(key => cases[key])].filter(Boolean).join(' · ') || 'Без привязки';
  }

  async function load(append = false) {
    const epoch = ++generation;
    loading = true;
    more.hidden = true;
    if (!append) offset = 0;
    try {
      const {items} = await read('catalog',null,offset);
      if (epoch !== generation) return;
      if (!append) list.replaceChildren();
      for (const prize of items.slice(0,30)) {
        const row = node('li');
        const button = node('button',null,'prize-list-button');
        button.type = 'button';
        button.append(node('strong',prize.name),node('small',usage(prize)));
        button.onclick = () => {
          if (saving) return;
          edit(prize);
          fields.name.focus();
        };
        row.append(button);
        list.append(row);
      }
      offset += Math.min(items.length,30);
      more.hidden = items.length < 31;
      if (!offset) list.append(node('li','Призов пока нет'));
    } catch (error) {
      if (epoch === generation) status.textContent = error.message;
    } finally { if (epoch === generation) loading = false; }
  }

  form.addEventListener('change',syncFields);
  fields.image_url.addEventListener('input',showImage);
  preview.onerror = () => { preview.hidden = true; };
  form.addEventListener('submit',async event => {
    event.preventDefault();
    if (saving) return;
    const keys = fields.uses_cases.checked ? caseInputs().filter(box => box.checked).map(box => box.value) : [];
    if (fields.uses_cases.checked && !keys.length) {
      status.textContent = 'Отметьте хотя бы один кейс';
      return;
    }
    const token = window.PoliceSession.get();
    saving = true;
    form.querySelector('fieldset').disabled = true;
    try {
      let image_url = fields.image_url.value.trim();
      const file = fields.file.files[0];
      if (file) {
        status.textContent = 'Загрузка картинки…';
        const {result} = await request(path+'image','POST',{base64:await PoliceNewsCover(file)});
        image_url = result;
        fields.image_url.value = result;
        fields.file.value = '';
        showImage();
      }
      const payload = {
        ...(current.id ? {id:current.id,version:current.version} : {}),
        name:fields.name.value.trim(),description:fields.description.value.trim(),kind:fields.kind.value,
        amount:fields.kind.value === 'money' ? fields.amount.valueAsNumber : null,
        image_url,icon:fields.icon.value.trim(),sort_order:fields.sort_order.valueAsNumber,tier:fields.tier.value,
        hp:fields.hp.valueAsNumber,armor:fields.armor.valueAsNumber,is_enabled:fields.is_enabled.checked,
        uses_scratch:fields.uses_scratch.checked,case_keys:keys
      };
      const {result} = await request(path+'prize',current.id?'PUT':'POST',payload);
      if (token !== window.PoliceSession.get()) return;
      edit(result);
      status.textContent = 'Приз сохранён';
      load();
    } catch (error) {
      if (token === window.PoliceSession.get()) status.textContent = error.message;
    } finally {
      saving = false;
      form.querySelector('fieldset').disabled = false;
    }
  });
  remove.onclick = async () => {
    if (!current.id || saving || !confirm('Удалить «'+current.name+'» из каталога?')) return;
    saving = true;
    remove.disabled = true;
    try {
      await request(path+'prize','DELETE',{id:current.id,version:current.version});
      edit();
      status.textContent = 'Приз удалён из каталога';
      load();
    } catch (error) { status.textContent = error.message; }
    finally { remove.disabled = false; saving = false; }
  };
  root.querySelector('[data-prize-new]').onclick = () => {
    if (!saving) { edit(); fields.name.focus(); }
  };
  root.querySelector('[data-prizes-refresh]').onclick = () => { if (!saving) load(); };
  more.onclick = () => { if (!loading) load(true); };
  window.addEventListener('pd-session-changed',() => {
    generation++;
    loading = false;
    list.replaceChildren();
    status.textContent = '';
    edit();
  });
  edit();
  window.PolicePrizeCatalog = Object.freeze({init(send) {
    request = send;
    if (!loading) load();
  }});
})();
