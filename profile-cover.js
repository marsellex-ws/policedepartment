(() => {
  'use strict';
  const cover = document.querySelector('.personal-cover');
  const dialog = document.getElementById('coverDialog');
  const form = dialog.querySelector('form');
  const picker = form.elements.file;
  const url = form.elements.cover_url;
  const status = form.querySelector('[role=status]');
  const fields = form.querySelector('fieldset');
  let saved = '';
  let working = false;

  function set(value) {
    saved = value || '';
    const image = cover.querySelector('img');
    image.hidden = true;
    if (!saved) {
      image.removeAttribute('src');
      return;
    }
    const selected = saved;
    image.onload = () => { if (selected === saved) image.hidden = false; };
    image.onerror = () => { image.hidden = true; };
    image.src = selected;
    if (image.complete && image.naturalWidth) image.hidden = false;
  }

  cover.querySelector('button').onclick = () => {
    form.reset();
    url.value = saved;
    status.textContent = '';
    dialog.showModal();
  };
  form.querySelector('[data-cover-close]').onclick = () => dialog.close();
  async function save(file) {
    if (working) return;
    const token = window.PoliceSession.get();
    working = true;
    fields.disabled = true;
    status.textContent = 'Сохранение…';
    try {
      const result = file
        ? await PoliceProfile.send('cover','POST',{base64:await PoliceNewsCover(file)})
        : await PoliceProfile.send('cover','PUT',{cover_url:url.value.trim()});
      if (token !== window.PoliceSession.get()) return;
      set(result.cover_url);
      dialog.close();
    } catch (error) {
      if (token === window.PoliceSession.get()) status.textContent = error.message;
    } finally { fields.disabled = false; working = false; picker.value = ''; }
  }
  form.addEventListener('submit',event => {event.preventDefault();save();});
  picker.addEventListener('change',() => {if (picker.files[0]) save(picker.files[0]);});
  window.addEventListener('pd-session-changed',() => {set('');dialog.close();});
  window.PoliceProfileCover = Object.freeze({set});
})();
