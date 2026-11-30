(() => {
  'use strict';

  const editor = document.getElementById('newsEditor');
  const fields = editor.elements;
  const fieldset = editor.querySelector('fieldset');
  const save = editor.querySelector('[type=submit]');
  const remove = document.getElementById('newsDelete');
  const list = document.getElementById('newsAdminList');
  const preview = document.getElementById('newsImagePreview');
  const status = document.getElementById('newsAdminStatus');
  const create = document.getElementById('newsCreate');
  const previous = document.getElementById('newsPrevious');
  const next = document.getElementById('newsNext');
  const reload = document.getElementById('newsReload');
  const pageSize = 15;
  const path = '/api/portal/admin/news';
  const contentFields = ['category', 'title', 'image_url', 'body'];
  let request;
  let posts = [];
  let offset = 0;
  let loaded = false;
  let selected;
  let newId;
  let busy = false;
  let hasNext = false;

  function setBusy(value) {
    busy = value;
    for (const control of [fieldset, create, previous, next, reload, ...list.children]) control.disabled = value;
  }

  function updatePreview() {
    preview.hidden = true;
    preview.removeAttribute('src');
    try {
      const url = new URL(fields.image_url.value);
      if (url.protocol === 'https:' && !url.username && !url.password) preview.src = url.href;
    } catch {}
  }

  function showPost(post) {
    selected = post;
    if (!post) newId = crypto.randomUUID();
    editor.reset();
    for (const name of contentFields) fields[name].value = post?.[name] || '';
    fields.mirror_to_vk.checked = post?.mirror_to_vk === true;
    save.textContent = post ? 'Сохранить' : 'Опубликовать';
    remove.hidden = !post;
    updatePreview();
    for (const button of list.children) {
      button.setAttribute('aria-pressed', String(button.dataset.post === post?.id));
    }
  }

  function renderList() {
    list.replaceChildren(...posts.map(post => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.post = post.id;
      button.textContent = post.title;
      button.setAttribute('aria-pressed', String(post.id === selected?.id));
      button.addEventListener('click', () => {
        status.textContent = '';
        showPost(post);
      });
      return button;
    }));
    previous.hidden = offset === 0;
    next.hidden = !hasNext;
  }

  async function load(target, notice = '', updateEditor = false) {
    const selectedWasOnPage = target === offset && posts.some(post => post.id === selected?.id);
    setBusy(true);
    status.textContent = notice || 'Загрузка…';
    try {
      let {items} = await PolicePublicData.adminNews(target);
      if (!items.length && target > 0) {
        target -= pageSize;
        ({items} = await PolicePublicData.adminNews(target));
      }
      posts = items.slice(0, pageSize);
      hasNext = items.length > pageSize;
      offset = target;
      loaded = true;
      if (updateEditor && selected) {
        const saved = posts.find(post => post.id === selected.id);
        if (saved || selectedWasOnPage) showPost(saved);
      }
      renderList();
      status.textContent = notice;
    } catch (err) {
      status.textContent = notice ? notice + ' Не удалось обновить список.' : err.message;
    } finally {
      setBusy(false);
    }
  }

  function fileData(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = () => reject(Error('Файл не читается'));
      reader.readAsDataURL(file);
    });
  }

  preview.addEventListener('load', () => { preview.hidden = false; });
  fields.image_url.addEventListener('change', updatePreview);
  fields.imageFile.addEventListener('change', async () => {
    const file = fields.imageFile.files[0];
    if (!file || busy) return;
    fields.imageFile.value = '';
    if (file.size > 2 * 1024 * 1024) {
      status.textContent = 'Максимальный размер картинки — 2 МБ';
      return;
    }
    setBusy(true);
    status.textContent = 'Загрузка картинки…';
    try {
      const result = await request(path + '/image', 'POST', {base64:await fileData(file)});
      fields.image_url.value = result.image_url;
      updatePreview();
      status.textContent = 'Картинка загружена';
    } catch (err) {
      status.textContent = err.message;
    } finally {
      setBusy(false);
    }
  });

  create.addEventListener('click', () => {
    showPost(null);
    status.textContent = '';
    fields.category.focus();
  });
  previous.addEventListener('click', () => load(offset - pageSize));
  next.addEventListener('click', () => load(offset + pageSize));
  reload.addEventListener('click', () => load(offset, '', true));
  remove.addEventListener('click', async () => {
    if (busy || !selected || !request) return;
    const {id, title, version} = selected;
    if (!window.confirm('Удалить пост «' + title + '»?')) return;

    setBusy(true);
    status.textContent = 'Удаление…';
    try {
      await request(path, 'DELETE', {id, version});
      posts = posts.filter(post => post.id !== id);
      showPost(null);
      renderList();
      await load(offset, 'Пост удалён');
      create.focus();
    } catch (err) {
      status.textContent = err.message;
    } finally {
      setBusy(false);
    }
  });

  editor.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !request) return;
    const edit = Boolean(selected);
    const payload = Object.fromEntries(contentFields.map(name => [name, fields[name].value.trim()]));
    payload.id = selected?.id || newId;
    payload.version = selected?.version;
    payload.mirror_to_vk = fields.mirror_to_vk.checked;
    setBusy(true);
    status.textContent = 'Сохранение…';
    try {
      const {item} = await request(path, edit ? 'PUT' : 'POST', payload);
      showPost(item);
      await load(edit ? offset : 0, edit ? 'Сохранено' : 'Опубликовано');
    } catch (err) {
      status.textContent = err.message;
    } finally {
      setBusy(false);
    }
  });

  window.PoliceNewsAdmin = Object.freeze({
    init(send) {
      if (!request) showPost(null);
      request = send;
      if (!loaded && !busy) load(0);
    }
  });
})();
