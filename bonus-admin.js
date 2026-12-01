(() => {
  'use strict';
  const {cases,statuses,node,select,prize,read} = PoliceBonus;
  const config = document.getElementById('bonusCaseConfig');
  const entries = config.querySelector('.bonus-admin-cases');
  const configMessage = config.querySelector('[role=status]');
  const queue = document.getElementById('bonusQueue');
  const filter = select({...statuses,all:'Все призы'},'pending','Статус выдачи');
  const list = queue.querySelector('ul');
  const more = queue.querySelector('button');
  const message = queue.querySelector('[role=status]');
  const types = {item:'Предмет',money:'Деньги',pardon:'Снятие наказания',perk:'Бонус'};
  queue.querySelector('.bonus-tools').prepend(filter);
  let saveRequest;
  let savedVersion;
  let cursor;
  let request = 0;

  function input(name,value,type,limits = {}) {
    const el = node(type === 'textarea' ? 'textarea' : 'input');
    if (type !== 'textarea') el.type = type;
    el.name = name;
    Object.assign(el,limits);
    el.value = value ?? '';
    return el;
  }
  function field(name,value) {
    const label = node('label',name);
    label.append(value);
    return label;
  }
  function addPrize(container,key,record = {}) {
    const row = node('div',null,'bonus-case-fields');
    const choices = key === 'money' ? {money:types.money} : key === 'loyal' ? {pardon:types.pardon,perk:types.perk} : types;
    const kind = select(choices,record.kind || Object.keys(choices)[0],'Тип приза');
    kind.name = 'kind';
    const title = input('title',record.title,'text',{maxLength:120});
    const money = input('amount',record.amount,'number',{min:1,max:1000000000});
    const titleField = field('Название',title);
    const moneyField = field('Сумма в виртах',money);
    const description = field('Описание',input('description',record.description,'textarea',{maxLength:1000,rows:2}));
    const image = field('Картинка (HTTPS-ссылка)',input('image_url',record.image_url,'url',{maxLength:1000}));
    const remove = node('button','Убрать приз','pd-admin-btn pd-admin-ghost');
    remove.type = 'button';
    remove.onclick = () => row.remove();
    function sync(){
      const cash = kind.value === 'money';
      titleField.hidden = cash;
      moneyField.hidden = !cash;
      title.disabled = cash;
      title.required = !cash;
      money.disabled = !cash;
      money.required = cash;
      description.hidden = key === 'money';
      image.hidden = key === 'money';
    }
    kind.onchange = sync;
    sync();
    row.append(field('Тип приза',kind),titleField,moneyField,description,image,remove);
    container.append(row);
  }
  function renderConfig(data) {
    savedVersion = data.version;
    entries.replaceChildren(...data.cases.map(item => {
      const panel = node('details');
      panel.dataset.key = item.key;
      const label = node('summary');
      const chance = input('chance',item.chance,'number',{min:1,max:90,required:true});
      const refreshLabel = () => label.textContent = cases[item.key]+' · '+chance.value+'%';
      chance.oninput = refreshLabel;
      refreshLabel();
      const prizes = node('div');
      for (const prize of item.prizes) addPrize(prizes,item.key,prize);
      const add = node('button','+ Добавить приз','pd-admin-btn pd-admin-ghost');
      add.type = 'button';
      add.onclick = () => {
        if (prizes.childElementCount < 20) addPrize(prizes,item.key);
      };
      panel.append(label,field('Шанс, %',chance),prizes,add);
      return panel;
    }));
  }
  config.addEventListener('invalid',event => {
    const panel = event.target.closest('details');
    if (panel) panel.open = true;
  },true);
  config.addEventListener('submit',async event => {
    event.preventDefault();
    const rows = [...entries.querySelectorAll('details')].map(panel => {
      const prizes = [...panel.querySelectorAll('.bonus-case-fields')].map(row => {
        const data = Object.fromEntries([...row.querySelectorAll('[name]:not(:disabled)')].map(el => [el.name,el.value]));
        if (data.kind === 'money') data.amount = Number(data.amount);
        return data;
      });
      return {key:panel.dataset.key,chance:Number(panel.querySelector('[name=chance]').value),prizes};
    });
    event.submitter.disabled = true;
    try {
      const {result} = await saveRequest('/api/portal/admin/bonus/config','PUT',{cases:rows,version:savedVersion});
      savedVersion = result.version;
      configMessage.textContent = 'Настройки сохранены';
    } catch (error) {
      configMessage.textContent = error.message;
    } finally {
      event.submitter.disabled = false;
    }
  });

  async function loadQueue(append = false) {
    const id = ++request;
    if (!append) {
      cursor = null;
      list.replaceChildren();
    }
    more.hidden = true;
    message.textContent = 'Загрузка…';
    try {
      const {items} = await read('admin',filter.value === 'all' ? null : filter.value,cursor);
      if (id !== request) return;
      const page = items.slice(0,20);
      for (const item of page) {
        const row = prize(item,true);
        const tools = node('div',null,'bonus-tools');
        const status = select(statuses,item.status,'Статус приза №'+item.id);
        const save = node('button','Сохранить','pd-admin-btn pd-admin-primary');
        save.disabled = true;
        status.onchange = () => save.disabled = status.value === item.status;
        save.onclick = async () => {
          save.disabled = true;
          status.disabled = true;
          try {
            const selected = status.value;
            const {result} = await saveRequest('/api/portal/admin/bonus/status','PUT',{id:item.id,version:item.version,status:selected});
            item.version = result;
            item.status = selected;
            if (filter.value !== 'all') loadQueue();
            else message.textContent = 'Статус обновлён';
          } catch (error) {
            message.textContent = error.message;
            save.disabled = false;
          } finally {
            status.disabled = false;
          }
        };
        tools.append(status,save);
        row.append(tools);
        list.append(row);
      }
      cursor = page.at(-1)?.id;
      more.hidden = items.length < 21;
      message.textContent = list.childElementCount ? '' : 'В этом списке пока нет призов';
    } catch (error) {
      if (id === request) message.textContent = error.message;
    }
  }
  more.onclick = () => loadQueue(true);
  filter.onchange = () => loadQueue();
  window.PoliceBonusAdmin = Object.freeze({
    async init(tab,req) {
      saveRequest = req;
      if (tab === 'reward-queue') return loadQueue();
      if (savedVersion) return;
      config.querySelector('button[type=submit]').disabled = true;
      try {
        renderConfig(await read('config'));
        config.querySelector('button[type=submit]').disabled = false;
      } catch (error) {
        configMessage.textContent = error.message;
      }
    }
  });
  window.addEventListener('pd-session-changed',() => {
    savedVersion = null;
    request++;
    entries.replaceChildren();
    list.replaceChildren();
  });
})();
