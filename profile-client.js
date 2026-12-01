(() => {
  'use strict';
  const api = 'https://police-api-b2y4.onrender.com/api/portal/profile/';
  const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const logged = new Map();

  async function send(action, method, data, keepalive = false) {
    const token = window.PoliceSession?.get();
    if (!token) throw Error('Войдите в профиль');
    const response = await fetch(api + action, {
      method, keepalive, cache:'no-store',
      headers:{'Content-Type':'application/json',Authorization:'Bearer ' + token},
      body:JSON.stringify(data)
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.ok) throw Error(result?.error || 'Не удалось сохранить данные');
    return result;
  }

  window.PoliceProfile = Object.freeze({
    send,
    visit(kind) {
      const token = window.PoliceSession?.get();
      if (!token || logged.get(kind) === token) return;
      logged.set(kind, token);
      send('visit','POST',{kind},true).catch(() => {
        if (logged.get(kind) === token) logged.delete(kind);
      });
    },
    rangeRound(ids, roundToken) {
      const prizes = ids.filter(id => uuid.test(id)).slice(0,100);
      if (!roundToken || roundToken !== window.PoliceSession?.get() || !prizes.length) return Promise.resolve();
      return send('range','POST',{id:crypto.randomUUID(),prizes},true);
    }
  });
})();
