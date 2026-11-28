(() => {
  'use strict';

  const curators = ['responsible', 'curator_lspd', 'curator_sfpd', 'curator_lvpd'];
  const leaders = ['leader_lspd', 'leader_sfpd', 'leader_lvpd'];
  const specialUnits = ['swat_director', 'swat_commander', 'swat_deputy', 'swat_deputy_2', 'fbi_hrt_director'];

  function sort(slots, order = []) {
    const remaining = new Set(slots);
    return [...order.filter(slot => remaining.delete(slot)), ...remaining];
  }

  function httpsUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return '';
    try {
      const url = new URL(value);
      if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
    } catch {}
    return '';
  }

  function profile(item) {
    const nick = item?.nickname?.trim(), vk = httpsUrl(item?.vk_url), forum = httpsUrl(item?.forum_url);
    if (!nick || !vk || !forum || !['vk.com','m.vk.com','vk.ru'].includes(new URL(vk).hostname)) return null;
    return {nick,vk,forum};
  }

  function groups(items, order) {
    const appointed = new Set(items.filter(item => (
      item.nickname?.trim() && item.vk_url?.trim() && item.forum_url?.trim()
    )).map(item => item.slot));
    const ministerInLeaders = curators.every(slot => appointed.has(slot));
    return [
      {key: 'curators', name: 'CURATORS', label: 'Кураторы', ids: sort(ministerInLeaders ? curators : [...curators, 'minister'], order)},
      {key: 'leaders', name: 'LEADERS', label: 'Лидеры', ids: sort(ministerInLeaders ? ['minister', ...leaders] : leaders, order)},
      {key: 'swat', name: 'Commander SWAT | FBI & HRT', label: 'Commander SWAT | FBI & HRT', ids: sort(specialUnits, order)}
    ];
  }

  window.PoliceLeadershipOrder = Object.freeze({sort, groups, profile, httpsUrl});
})();
