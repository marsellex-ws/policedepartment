(() => {
  'use strict';
  const levels = new Map([
    ['лёгкое',['easy','Лёгкое']], ['легкое',['easy','Лёгкое']], ['обычное',['easy','Лёгкое']],
    ['среднее',['medium','Среднее']], ['сложное',['hard','Сложное']]
  ]);
  const artNames = new Set(['patrol','detention','assignment']);
  const escape = value => String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const xp = new Intl.NumberFormat('ru-RU');
  const difficulty = value => levels.get(String(value??'').trim().toLowerCase()) ?? ['easy','Лёгкое'];
  window.PoliceBattlePassTaskCard = Object.freeze({
    art: value => artNames.has(value)?value:'assignment',
    difficultyName: value => difficulty(value)[1],
    badge(value) {
      const [style,name]=difficulty(value);
      return `<span class="task-difficulty task-difficulty-${style}">${name}</span>`;
    },
    content(task) {
      return `<div class="task-info"><h3>${escape(task.title)}</h3><p class="muted">${escape(task.details)}</p>
        ${task.note?`<p class="muted">${escape(task.note)}</p>`:''}</div>`;
    },
    xp: value => `<strong class="xp-award" data-pass-icon="xp">+${xp.format(Number(value)||0)} XP</strong>`
  });
})();
