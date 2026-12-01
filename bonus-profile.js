(() => {
  'use strict';
  const {read,node,select,prize,statuses} = PoliceBonus;
  const section = document.getElementById('personalBonusRewards');
  const count = section.querySelector('[data-case-count]');
  const list = section.querySelector('ul');
  const loadMore = section.querySelector('button');
  const message = section.querySelector('[role=status]');
  const filter = select({pending:'Не выдано',all:'Все призы',issued:'Выдано',void:'Обнулено'},'pending','Статус призов');
  count.after(filter);
  let cursor;
  let sequence = 0;

  async function load(append = false) {
    const current = ++sequence;
    const token = window.PoliceSession?.get();
    if (!append) {
      list.replaceChildren();
      cursor = null;
    }
    loadMore.hidden = true;
    if (!token) return;
    message.textContent = 'Загрузка…';
    try {
      const data = await read('mine',filter.value === 'all' ? null : filter.value,cursor);
      if (current !== sequence || token !== window.PoliceSession.get()) return;
      count.textContent = 'Открыто кейсов · '+data.case_count;
      const records = data.items.slice(0,20);
      for (const item of records) {
        const row = prize(item);
        row.append(node('b',statuses[item.status]));
        list.append(row);
      }
      cursor = records.at(-1)?.id;
      loadMore.hidden = data.items.length < 21;
      message.textContent = list.childElementCount ? '' : 'Призов с таким статусом пока нет';
    } catch (error) {
      if (current === sequence) message.textContent = error.message;
    }
  }

  filter.addEventListener('change',() => load());
  loadMore.addEventListener('click',() => load(true));
  window.PoliceBonusProfile = Object.freeze({load});
})();
