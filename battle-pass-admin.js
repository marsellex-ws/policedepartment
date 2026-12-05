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
  const taskCatalog=document.getElementById('bpTaskCatalog');
  const taskList=document.getElementById('bpTaskList');
  const taskCount=document.getElementById('bpTaskCount');
  const taskStatus=document.getElementById('bpTaskCatalogStatus');
  const taskReload=document.getElementById('bpTaskReload');
  const editCancel=document.getElementById('bpTaskCancel');
  const taskMode=document.getElementById('bpTaskMode');
  const taskHeading=document.getElementById('bpTaskHeading');
  const taskSave=document.getElementById('bpTaskSave');
  const modeName={base:'Ежедневное · основное',daily:'Ежедневное · ротация',reserve:'Резерв'};
  const difficultyName=value=>value==='Обычное'||value==='Легкое'?'Лёгкое':value;
  let pendingTask;
  let editingTask;
  let tasks=[];
  let taskRead;
  let savingTask=false;

  function setEditor(row){
    editingTask=row;
    pendingTask=null;
    createForm.reset();
    taskHeading.textContent=row?'Редактировать задание':'Добавить задание';
    taskSave.textContent=row?'Сохранить изменения':'Добавить задание';
    editCancel.hidden=!row;
    taskMode.hidden=Boolean(row);
    createStatus.textContent='';
    if(!row)return;
    for(const field of ['title','details','difficulty','xp','art']){
      createForm.elements.namedItem(field).value=field==='difficulty'?difficultyName(row[field]):row[field];
    }
    createForm.elements.namedItem('title').focus();
  }

  function refreshTasks(){
    taskRead??=loadTasks().finally(()=>{taskRead=null;});
    return taskRead;
  }

  async function refreshAfterWrite(){
    if(taskRead)await taskRead;
    await refreshTasks();
  }

  async function loadTasks(){
    taskReload.disabled=true;
    taskStatus.textContent='Загружаем задания…';
    try{
      tasks=(await window.PolicePublicData.battlePassCatalog()).items;
      taskCount.textContent=String(tasks.length);
      const groups=new Map();
      for(const row of tasks){
        if(!groups.has(row.season))groups.set(row.season,[]);
        groups.get(row.season).push(row);
      }
      taskList.innerHTML=tasks.length?[...groups].map(([season,rows])=>`
        <section><h5>${escape(season)}</h5>
        ${rows.map(row=>`<article class="pd-admin-card">
          <h4>${escape(row.title)}</h4><p>${escape(row.details)}</p>
          <p class="pd-hint">${escape(difficultyName(row.difficulty))} · ${escape(row.xp)} XP · ${escape(modeName[row.mode])}</p>
          <div class="bonus-tools">
            <button type="button" class="pd-admin-btn pd-admin-ghost" data-task-action="edit" data-task-id="${escape(row.id)}" aria-label="Редактировать: ${escape(row.title)}">Редактировать</button>
            <button type="button" class="pd-admin-btn pd-admin-danger" data-task-action="delete" data-task-id="${escape(row.id)}" aria-label="Удалить: ${escape(row.title)}">Удалить</button>
          </div></article>`).join('')}</section>`).join(''):'<p>Заданий пока нет.</p>';
      taskStatus.textContent='';
    }catch(error){taskStatus.textContent=error.message;}
    finally{taskReload.disabled=false;}
  }

  taskCatalog.addEventListener('toggle',()=>{if(taskCatalog.open)refreshTasks();});
  taskReload.addEventListener('click',refreshTasks);
  editCancel.addEventListener('click',()=>{if(!savingTask)setEditor(null);});

  taskList.addEventListener('click',async event=>{
    const button=event.target.closest('button[data-task-action]');
    if(!button||!request||taskRead||savingTask)return;
    const row=tasks.find(task=>task.id===Number(button.dataset.taskId));
    if(!row)return;
    if(button.dataset.taskAction==='edit'){
      setEditor(row);
      return;
    }
    if(!window.confirm(`Удалить задание «${row.title}»?`))return;
    savingTask=true;
    try{
      await request('/api/portal/battle-pass/delete-task','POST',{id:row.id,revision:row.revision});
      if(editingTask?.id===row.id)setEditor(null);
      await refreshAfterWrite();
      if(!taskStatus.textContent)taskStatus.textContent='Задание удалено.';
    }catch(error){taskStatus.textContent=error.message;}
    finally{savingTask=false;}
  });

  createForm.addEventListener('submit',async event=>{
    event.preventDefault();
    if(!request||savingTask)return;
    const data=Object.fromEntries(new FormData(createForm));
    data.title=data.title.trim();
    data.details=data.details.trim();
    data.xp=Number(data.xp);
    if(!data.title||!data.details){
      createStatus.textContent='Укажите название и условия задания.';
      return;
    }
    const editing=editingTask;
    if(editing){
      delete data.mode;
      Object.assign(data,{id:editing.id,revision:editing.revision});
    }else{
      const signature=JSON.stringify(data);
      if(pendingTask?.signature!==signature)pendingTask={signature,id:crypto.randomUUID()};
      data.request=pendingTask.id;
    }
    const fields=createForm.querySelectorAll('input,textarea,select');
    savingTask=true;
    for(const field of fields)field.disabled=true;
    createStatus.textContent='Сохраняем задание…';
    try{
      await request('/api/portal/battle-pass/'+(editing?'update-task':'create-task'),'POST',data);
      setEditor(null);
      createStatus.textContent=editing?'Изменения сохранены.':data.mode==='daily'
        ?'Задание добавлено в ежедневную ротацию.'
        :'Задание добавлено в резерв.';
      if(taskCatalog.open)await refreshAfterWrite();
    }catch(error){createStatus.textContent=error.message;}
    finally{
      savingTask=false;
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
