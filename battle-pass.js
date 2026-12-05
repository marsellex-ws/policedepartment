(() => {
  'use strict';

  // These examples are isolated from the signed-in profile and the rewards system.
  const currentLevel = 17;
  const tasks = [
    {art:'patrol', title:'Завершить патруль', points:450, status:'available',
      details:'Проведи патруль по своему департаменту и приложи подтверждение завершённой работы.'},
    {art:'detention', title:'Оформить задержания', points:700, status:'pending',
      details:'Оформи три задержания и приложи подтверждения.'},
    {art:'assignment', title:'Выполнить задание департамента', points:550, status:'done',
      details:'Выполни поручение руководства департамента.'}
  ];
  const inventory = [
    {art:'cash', title:'Игровая валюта', description:'Уровень 17 · Базовая', status:'available'},
    {art:'base-case', title:'Базовый кейс', description:'Уровень 15 · Базовая', status:'pending'},
    {art:'shield', title:'Серебряный жетон', description:'Уровень 12 · Базовая', status:'done'}
  ];
  const cases = [
    {art:'base-case', title:'Базовый кейс', description:'Награда за уровни пропуска',
      contents:['Игровая валюта','Серебряный жетон','Опыт пропуска']},
    {art:'premium-case', title:'Премиум-кейс', description:'Награда премиум-ветки',
      contents:['Игровая валюта','Золотая медаль','Опыт пропуска']}
  ];
  const caseHistory = [
    {art:'cash', title:'Игровая валюта', description:'Базовый кейс', status:'done'},
    {art:'medal', title:'Золотая медаль', description:'Премиум-кейс', status:'pending'}
  ];
  const leaders = [
    {name:'Алекс Морган', level:20, xp:12730, tasks:7, branch:'Базовая'},
    {name:'Рэй Харпер', level:19, xp:11540, tasks:7, branch:'Премиум'},
    {name:'Крис Ривз', level:18, xp:10200, tasks:6, branch:'Базовая'},
    {name:'Сэм Кларк', level:17, xp:9250, tasks:5, branch:'Базовая'},
    {name:'Тейлор Брукс', level:16, xp:8120, tasks:5, branch:'Базовая'}
  ];

  const $ = id => document.getElementById(id);
  const number = new Intl.NumberFormat('ru-RU');
  const views = ['tasks','rewards','inventory','cases','ranking'];
  const itemStates = {available:'Доступно', pending:'Ожидает выдачи', done:'Получено', unchosen:'Не выбран', converted:'Обменян'};
  const ranges = ['1–25','26–50','51–75','76–100'];
  let range = '1–25';
  let inventoryFilter = 'all';
  let caseFilter = 'all';

  function artwork(name) {
    return `<img src="battle-pass-assets/${name}.webp" alt="" width="90" height="90" loading="lazy">`;
  }

  function statePill(key, label = itemStates[key]) {
    return `<span class="status ${key}">${label}</span>`;
  }

  function options(container, values, active, onChange) {
    $(container).replaceChildren(...values.map(([key,label]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.setAttribute('aria-pressed', String(key === active));
      button.addEventListener('click', () => {
        for (const item of button.parentElement.children) item.setAttribute('aria-pressed', String(item === button));
        onChange(key);
      });
      return button;
    }));
  }

  function items(container, rows, filter) {
    const visible = rows.filter(row => filter === 'all' || row.status === filter);
    $(container).innerHTML = visible.length ? visible.map(row => `<div class="item-row">${artwork(row.art)}
      <div class="item-info"><strong>${row.title}</strong><br><small>${row.description}</small></div>
      ${statePill(row.status)}</div>`).join('') : '<p class="empty">В этом разделе пока пусто.</p>';
  }

  function dialog(title, body) {
    $('detail-title').textContent = title;
    $('detail-body').innerHTML = body;
    $('detail-dialog').showModal();
  }

  function drawTasks() {
    $('task-list').innerHTML = tasks.map((task, index) => {
      const action = task.status === 'available' ?
        `<button class="button" type="button" data-task="${index}">Открыть</button>` :
        statePill(task.status, task.status === 'pending' ? 'На проверке' : 'Выполнено');
      return `<article class="task">${artwork(task.art)}
        <div class="task-info"><strong>${task.title}</strong><small>+${task.points} XP</small></div>
        ${action}</article>`;
    }).join('');
  }

  function drawRewards() {
    const start = Number(range.split('–')[0]);
    const levels = Array.from({length:25}, (_,i) => start+i);
    const onlyAvailable = $('available-only').checked;
    $('reward-tracks').innerHTML = [['base','Базовая ветка'],['premium','Премиум-ветка']].map(([track,title]) => {
      const cards = levels.filter(level => !onlyAvailable || (track === 'base' && level === currentLevel));
      return `<section class="track ${track}"><h3>${title}</h3>
        ${cards.length ? `<div class="track-scroll" tabindex="0" role="region" aria-label="${title}">
          ${cards.map(level => {
            const special = level === 18 || level % 5 === 0;
            const key = track === 'premium' ? 'premium' : level > currentLevel ? 'locked' : level === currentLevel ? 'available' : 'done';
            const image = special ? (track === 'premium' ? 'medal' : 'shield') : 'cash';
            const name = special ? (track === 'premium' ? 'Медаль' : 'Жетон') : 'Валюта';
            return `<article class="level-card${level === currentLevel ? ' current' : ''}" data-level="${level}">
              <strong>Уровень ${level}</strong>${artwork(image)}<small>${name}</small>
              ${statePill(key, key === 'locked' ? 'Закрыто' : key === 'premium' ? 'Премиум' : itemStates[key])}
            </article>`;
          }).join('')}</div>` : '<p class="empty">Доступных наград в этом диапазоне нет.</p>'}
      </section>`;
    }).join('');
  }

  function drawRanking() {
    const active = $('ranking-season').value === 'current';
    const query = $('ranking-search').value.trim().toLocaleLowerCase('ru');
    $('podium').innerHTML = active ? leaders.slice(0,3).map((person,i) =>
      `<article class="panel podium-card">${artwork(i === 0 ? 'medal' : 'shield')}
        <strong>${i+1} · ${person.name}</strong><p>Уровень ${person.level} · ${number.format(person.xp)} XP</p></article>`
    ).join('') : '';
    const rows = active ? leaders.map((person,i) => ({...person, place:i+1}))
      .filter(person => person.name.toLocaleLowerCase('ru').includes(query)) : [];
    $('ranking-list').innerHTML = rows.length ? rows.map(person =>
      `<tr><td>${person.place}</td><th scope="row">${person.name}</th><td>${person.level}</td><td>${number.format(person.xp)}</td>
        <td>${person.tasks}</td><td>${person.branch}</td></tr>`).join('') :
      `<tr><td colspan="6" class="empty">${active ? 'Участники не найдены.' : 'Архив сезонов пока пуст.'}</td></tr>`;
  }

  function navigate() {
    const hash = location.hash.slice(1);
    const view = views.includes(hash) ? hash : 'tasks';
    const section = ['cases','ranking'].includes(view) ? view : 'pass';
    $('pass-tabs').hidden = section !== 'pass';
    for (const panel of document.querySelectorAll('[data-panel]')) panel.hidden = panel.dataset.panel !== view;
    for (const link of document.querySelectorAll('[data-pass-nav], [data-pass-view]')) {
      const current = link.dataset.passNav ? link.dataset.passNav === section : link.dataset.passView === view;
      if (current) link.setAttribute('aria-current','true');
      else link.removeAttribute('aria-current');
    }
  }

  const drawRanges = () => options('level-ranges',ranges.map(label => [label,label]),range,value => {
    range = value;
    drawRewards();
  });

  drawTasks();
  drawRanges();
  drawRewards();
  drawRanking();
  $('case-grid').innerHTML = cases.map((entry,i) => `<article class="panel case-card">${artwork(entry.art)}
    <h3>${entry.title}</h3><p class="muted">${entry.description}</p>
    <button class="button" type="button" data-case="${i}">Посмотреть содержимое</button></article>`).join('');
  items('inventory-list',inventory,inventoryFilter);
  items('case-history',caseHistory,caseFilter);

  options('inventory-filters',[['all','Все'],['available','Доступны'],['pending','Ожидают'],['done','Получены']],inventoryFilter,value => {
    inventoryFilter = value;
    items('inventory-list',inventory,inventoryFilter);
  });
  options('case-filters',[['all','Все'],['unchosen','Не выбраны'],['pending','Ожидают'],['done','Выданы'],['converted','Обменяны']],caseFilter,value => {
    caseFilter = value;
    items('case-history',caseHistory,caseFilter);
  });
  $('available-only').addEventListener('change',drawRewards);
  $('jump-level').addEventListener('click',() => {
    range = '1–25';
    drawRanges();
    drawRewards();
    for (const track of document.querySelectorAll('.track-scroll')) {
      const card = track.querySelector(`[data-level="${currentLevel}"]`);
      if (card) track.scrollLeft = card.offsetLeft - track.firstElementChild.offsetLeft;
    }
  });
  $('ranking-search').addEventListener('input',drawRanking);
  $('ranking-season').addEventListener('change',drawRanking);
  $('task-list').addEventListener('click',event => {
    const button = event.target.closest('[data-task]');
    if (!button) return;
    const task = tasks[Number(button.dataset.task)];
    dialog(task.title,`<p class="muted">${task.details}</p><p class="muted">+${task.points} XP · Пример задания</p>`);
  });
  $('case-grid').addEventListener('click',event => {
    const button = event.target.closest('[data-case]');
    if (!button) return;
    const entry = cases[Number(button.dataset.case)];
    dialog(entry.title,`<ul>${entry.contents.map(value => '<li>'+value+'</li>').join('')}</ul>`);
  });
  window.addEventListener('hashchange',navigate);
  navigate();
})();
