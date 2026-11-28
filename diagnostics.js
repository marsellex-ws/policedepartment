/* Read-only production diagnostics without credentials or user data. */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  let lines = [];

  function line(value) {
    lines.push(value);
    byId('report').textContent = lines.join('\n');
  }

  async function probe(label, action, expectedStatus) {
    const started = performance.now();
    try {
      await action();
      if (expectedStatus !== undefined) throw Error('Запрос принят вместо HTTP ' + expectedStatus);
      line(`OK | ${label} | ${Math.round(performance.now() - started)} мс`);
    } catch (error) {
      const result = expectedStatus !== undefined && error.status === expectedStatus ? 'OK' : 'ОШИБКА';
      line(`${result} | ${label} | ${Math.round(performance.now() - started)} мс | ${error.message}`);
    }
  }

  async function staticFile(name) {
    const response = await fetch(new URL(name,location.href),{
      signal:AbortSignal.timeout(15000),cache:'no-store',credentials:'omit'
    });
    if (!response.ok) throw Error('HTTP ' + response.status);
    if (!(await response.arrayBuffer()).byteLength) throw Error('Пустой ответ');
  }

  byId('run').onclick = async () => {
    byId('run').disabled = true;
    byId('copy').disabled = true;
    lines = [];
    line('Police Department — диагностика v5');
    line('Время: ' + new Date().toISOString());
    line('Браузер: ' + navigator.userAgent);
    line('Страница: ' + location.origin);
    const checks = [
      ['GitHub Pages · HTML', () => staticFile('index.html')],
      ['GitHub Pages · JavaScript', () => staticFile('public-data.js')],
      ['GitHub Pages · изображение', () => staticFile('reestr_shapk.webp')],
      ['Supabase · руководство', () => PolicePublicData.leadership()],
      ['Supabase · шефы', () => PolicePublicData.chiefs()],
      ['Supabase · экзамены', () => PolicePublicData.exams()],
      ['Supabase · отклонение недействительной сессии', () => PolicePublicData.session('invalid-session'), 401]
    ];
    try {
      for (const [index, check] of checks.entries()) {
        byId('status').textContent = `Проверка ${index + 1} из ${checks.length}…`;
        await probe(...check);
      }
    } finally {
      byId('run').disabled = false;
      byId('copy').disabled = false;
      byId('status').textContent = 'Проверка завершена. Скопируй результат и отправь в чат.';
    }
  };

  byId('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      byId('status').textContent = 'Результат скопирован.';
    } catch {
      byId('status').textContent = 'Выдели и скопируй текст результата вручную.';
    }
  };
})();
