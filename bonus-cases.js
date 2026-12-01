(() => {
  'use strict';
  const {cases,node,read,write} = PoliceBonus;
  const panel = document.getElementById('panel-cases');
  const track = panel.querySelector('.case-track');
  const viewport = track.parentElement;
  const open = document.getElementById('caseOpen');
  const status = document.getElementById('caseStatus');
  const result = document.getElementById('caseResult');
  const keys = Object.keys(cases);
  const localTime = new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit'});
  let active = false;
  let opening = false;
  let target;
  let animation;

  function card(key) {
    const tile = node('div',null,'case-tile');
    tile.dataset.key = key;
    const image = node('img');
    image.src = 'png_police_site/cases/'+key+'.webp';
    image.alt = '';
    image.draggable = false;
    tile.append(image,node('b',cases[key]));
    return tile;
  }

  function center(tile) {
    return viewport.clientWidth/2-tile.offsetLeft-tile.offsetWidth/2;
  }

  async function refresh() {
    if (!active || opening) return;
    open.disabled = true;
    try {
      const state = await read('cases');
      status.textContent = !state.ready ? 'Награды для кейсов настраиваются'
        : !window.PoliceSession?.get() ? 'Войдите на сайт, чтобы открыть кейс'
        : state.opened ? 'Следующий кейс в ' + localTime.format(new Date(state.next_at)) + ' МСК' : '';
      open.disabled = !state.ready || state.opened || !window.PoliceSession?.get();
    } catch (error) {
      status.textContent = error.message;
    }
  }

  open.addEventListener('click',async () => {
    if (opening) return;
    opening = true;
    open.disabled = true;
    result.hidden = true;
    status.textContent = '';
    try {
      const {result:reward} = await write('open');
      const stopAt = 6;
      const sequence = Array.from({length:44},(_,index) => index === stopAt ? reward.case_key : keys[(index+3)%keys.length]);
      track.replaceChildren(...sequence.map(card));
      target = track.children[stopAt];
      const end = center(target);
      const start = center(track.children[35]);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        animation = track.animate([{transform:`translateX(${start}px)`},{transform:`translateX(${end}px)`}],
          {duration:4850,easing:'cubic-bezier(.10,.64,.19,1)',fill:'forwards'});
        await animation.finished.catch(() => {});
        animation.cancel();
        animation = null;
      }
      track.style.transform = `translateX(${center(target)}px)`;
      target.classList.add('is-winner');
      const link = node('a','Награды в профиле ↗');
      link.href = 'profile.html#settings';
      result.replaceChildren(node('strong',cases[reward.case_key]+' · '+reward.prize.title),
        node('span','Приз №'+reward.id),link);
      if (reward.prize.description) result.insertBefore(node('p',reward.prize.description),link);
      result.hidden = false;
    } catch (error) {
      status.textContent = error.message;
      open.disabled = false;
      opening = false;
      return;
    }
    opening = false;
    refresh();
  });

  window.addEventListener('resize',() => {
    if (target && !animation && active) track.style.transform = `translateX(${center(target)}px)`;
  });
  window.addEventListener('focus',refresh);
  window.addEventListener('storage',refresh);
  window.addEventListener('pd-session-changed',refresh);
  track.replaceChildren(...keys.map(card));
  window.PoliceCases = {activate(on){
    active = on;
    if (on) {
      target ||= track.children[4];
      if (!animation) track.style.transform = `translateX(${center(target)}px)`;
      refresh();
    }
  }};
  setInterval(refresh,60000);
})();
