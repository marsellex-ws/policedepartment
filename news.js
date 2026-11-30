(() => {
  'use strict';

  const pageSize = 15;
  const preview = document.getElementById('homeNews');
  const feed = document.getElementById('newsFeed');

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function permalink(id) {
    return 'news.html?post=' + encodeURIComponent(id);
  }

  function image(post, eager = false) {
    const img = element('img');
    img.alt = '';
    img.loading = eager ? 'eager' : 'lazy';
    img.decoding = 'async';
    img.src = post.image_url;
    img.addEventListener('error', () => {
      img.src = 'png_police_site/05_news.webp';
    }, {once:true});
    return img;
  }

  function previewCard(post) {
    const card = element('a', 'news-card');
    card.href = permalink(post.id);
    const thumb = element('div', 'news-thumb');
    thumb.append(image(post));
    const copy = element('div');
    copy.append(element('span', 'tag', post.category), element('strong', '', post.title));
    card.append(thumb, copy);
    return card;
  }

  async function loadPreviews() {
    try {
      const posts = await PolicePublicData.newsPreviews();
      preview.replaceChildren(...posts.map(previewCard));
      if (!posts.length) preview.append(element('p', 'news-feed-status', 'Новостей пока нет'));
    } catch {
      const retry = element('button', 'news-more', 'Повторить загрузку');
      retry.type = 'button';
      retry.addEventListener('click', () => {
        retry.disabled = true;
        loadPreviews();
      });
      preview.replaceChildren(retry);
    }
  }

  function postCard(post, eager) {
    const article = element('article', 'news-post');
    const heading = element('header', 'news-post-heading');
    const title = element('h2');
    const link = element('a', '', post.title);
    link.href = permalink(post.id);
    title.append(link);
    heading.append(element('span', 'news-category', post.category), title);
    article.append(heading, image(post, eager), element('p', 'news-post-body', post.body));
    return article;
  }

  if (preview) loadPreviews();
  if (!feed) return;

  const status = document.getElementById('newsFeedStatus');
  const more = document.getElementById('newsMore');
  const id = new URLSearchParams(location.search).get('post');
  let offset = 0;
  const shown = new Set();

  async function loadFeed() {
    more.disabled = true;
    status.textContent = 'Загрузка…';
    feed.setAttribute('aria-busy', 'true');
    try {
      if (id !== null) {
        const post = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)
          ? await PolicePublicData.newsPost(id) : null;
        if (post) {
          document.title = post.title + ' · Police Department';
          feed.append(postCard(post, true));
        }
        status.textContent = post ? '' : 'Новость не найдена';
        more.hidden = true;
        return;
      }

      const rows = await PolicePublicData.newsFeed(offset, pageSize + 1);
      const posts = rows.slice(0, pageSize);
      for (const post of posts) {
        if (shown.has(post.id)) continue;
        feed.append(postCard(post, !shown.size));
        shown.add(post.id);
      }
      offset += posts.length;
      status.textContent = offset ? '' : 'Новостей пока нет';
      more.textContent = 'Ещё новости';
      more.hidden = rows.length <= pageSize;
    } catch {
      status.textContent = 'Не удалось загрузить новости';
      more.textContent = 'Повторить загрузку';
      more.hidden = false;
    } finally {
      feed.setAttribute('aria-busy', 'false');
      more.disabled = false;
    }
  }

  if (id !== null) {
    const back = document.getElementById('newsBack');
    back.href = 'news.html';
    back.textContent = '← Все новости';
  }
  more.addEventListener('click', loadFeed);
  loadFeed();
})();
