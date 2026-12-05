(() => {
  'use strict';
  const list=document.getElementById('bpReviewList');
  if(!list)return;
  const status=document.getElementById('bpReviewStatus');
  const reload=document.getElementById('bpReviewRefresh');
  const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const format=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  let request;
  let records=[];
  let loading=false;
  const createForm=document.getElementById('bpTaskCreate');
  const createStatus=document.getElementById('bpTaskStatus');
  let pendingTask;
  let creatingTask=false;

  createForm.addEventListener('submit',async event=>{
    event.preventDefault();
    if(!request||creatingTask)return;
    const data=Object.fromEntries(new FormData(createForm));
    data.title=data.title.trim();
    data.details=data.details.trim();
    data.xp=Number(data.xp);
    if(!data.title||!data.details){
      createStatus.textContent='Укажите название и условия задания.';
      return;
    }
    const signature=JSON.stringify(data);
    if(pendingTask?.signature!==signature)pendingTask={signature,id:crypto.randomUUID()};
    const fields=createForm.querySelectorAll('input,textarea,select');
    creatingTask=true;
    for(const field of fields)field.disabled=true;
    createStatus.textContent='Сохраняем задание…';
    try{
      await request('/api/portal/battle-pass/create-task','POST',{...data,request:pendingTask.id});
      createForm.reset();
      pendingTask=null;
      createStatus.textContent=data.mode==='daily'
        ?'Задание добавлено в ежедневную ротацию.'
        :'Задание добавлено в резерв.';
    }catch(error){createStatus.textContent=error.message;}
    finally{
      creatingTask=false;
      for(const field of fields)field.disabled=false;
    }
  });

  function evidence(value){
    try{
      const url=new URL(value);
      if(url.protocol==='https:'&&!url.username&&!url.password)
        return `<a href="${escape(url.href)}" target="_blank" rel="noopener noreferrer">Открыть доказательства ↗</a>`;
    }catch{}
    return 'Ссылка недоступна';
  }

  async function refresh(){
    if(loading)return;
    loading=true;
    reload.disabled=true;
    status.textContent='Загружаем заявки…';
    try{
      records=(await window.PolicePublicData.battlePass('review')).items;
      list.innerHTML=records.length?records.map(row=>`<article class="pd-admin-card">
        <h4>${escape(row.title)}</h4><p>${escape(row.nickname||row.login)} · ${format.format(new Date(row.created_at))} · +${row.xp} XP</p>
        <p>${evidence(row.evidence)}</p>
        <form data-bp-approval="${escape(row.id)}">
          <label>Причина отклонения <input type="text" name="note" maxlength="500" autocomplete="off"></label>
          <div class="bonus-tools">
            <button type="submit" class="pd-admin-btn pd-admin-primary" value="approved">Одобрить</button>
            <button type="submit" class="pd-admin-btn pd-admin-ghost" value="rejected">Отклонить</button>
          </div>
        </form></article>`).join(''):'<p>Заявок на проверку пока нет.</p>';
      status.textContent='';
    }catch(error){status.textContent=error.message;}
    finally{loading=false;reload.disabled=false;}
  }

  list.addEventListener('submit',async event=>{
    event.preventDefault();
    const form=event.target;
    const record=records.find(item=>item.id===form.dataset.bpApproval);
    if(!record||!event.submitter||form.dataset.saving||!request)return;
    const choice=event.submitter.value;
    const note=new FormData(form).get('note').trim();
    if(choice==='rejected'&&!note){
      form.elements.note.focus();
      status.textContent='Укажите причину отклонения.';
      return;
    }
    form.dataset.saving='1';
    const buttons=form.querySelectorAll('button');
    for(const button of buttons)button.disabled=true;
    try{
      await request('/api/portal/battle-pass/review','POST',{id:record.id,revision:record.created_at,choice,note});
      await refresh();
    }catch(error){status.textContent=error.message;}
    finally{
      delete form.dataset.saving;
      for(const button of buttons)button.disabled=false;
    }
  });

  reload.addEventListener('click',refresh);
  window.PoliceBattlePassAdmin=Object.freeze({init:client=>{request=client;refresh();}});
})();
