(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const list = get('binderGuideList');
  const section = get('binderGuideSection');
  const title = get('binderGuideTitle');
  const download = get('binderGuideDownload');
  const status = get('binderGuideStatus');
  const retry = get('binderGuideRetry');
  const body = get('binderGuideContent');
  const requested = new URLSearchParams(location.search).get('id')?.toLowerCase();
  let loading = false;

  function addLinks(entries,selected) {
    for (const [important,label] of [[true,'Важное'],[false,'Инструкции']]) {
      const group = entries.filter(row => row.is_important === important);
      if (!group.length) continue;
      const title = document.createElement('h3');
      title.textContent = label;
      if (important) title.className = 'binder-guide-important';
      list.append(title);
      for (const item of group) {
        const link = document.createElement('a');
        link.href = 'binder-guide.html?id=' + encodeURIComponent(item.slug);
        link.textContent = item.label;
        if (item.slug === selected) link.setAttribute('aria-current','page');
        list.append(link);
      }
    }
  }

  function downloadLink(raw) {
    try {
      const url = new URL(raw);
      if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
    } catch {}
    return null;
  }

  async function load() {
    if (loading) return;
    loading = true;
    section.setAttribute('aria-busy','true');
    list.replaceChildren();
    retry.hidden = true;
    status.hidden = false;
    status.textContent = 'Загрузка инструкций…';
    body.hidden = true;
    download.hidden = true;
    try {
      const entries = await PolicePublicData.binderGuides();
      const selected = requested || entries[0]?.slug;
      addLinks(entries,selected);
      if (!selected || !entries.some(row => row.slug === selected)) {
        status.textContent = requested ? 'Инструкция недоступна' : 'Инструкций пока нет';
        return;
      }
      const guide = await PolicePublicData.binderGuide(selected);
      title.textContent = guide.title;
      body.innerHTML = guide.body_html;
      const href = downloadLink(guide.download_url);
      if (href) {
        download.href = href;
        download.hidden = false;
      }
      body.hidden = false;
      status.hidden = true;
    } catch (error) {
      status.textContent = error.status === 404 ? 'Инструкция недоступна' : 'Не удалось загрузить инструкцию';
      retry.hidden = error.status === 404;
    } finally {
      loading = false;
      section.setAttribute('aria-busy','false');
    }
  }

  download.addEventListener('click',() => window.PoliceProfile?.visit('binder'));
  retry.addEventListener('click',load);
  load();
})();
