import * as C from './core.js';
import * as A from './world.js';
import { createRewardView } from './rewards.js';
import { accountClient, connectAccount, renderAccount, takeAuthError } from './account.js';
import { createFriends } from './friends.js';
import { createTutorial } from './tutorial.js';

const encouragements = [
  'Small steps grow beautiful things.',
  'Look at you making a little magic!',
  'One tiny win is still a win.',
  'Take a breath. You’re growing at your own pace.',
  'Today is a good day to start small.',
  'A little progress looks lovely on you.',
  'Your effort is worth a petal parade!',
  'You’re growing something good, one step at a time.',
  'You deserve a sunny little moment.',
  'A quiet day can still bloom.',
  'Give yourself credit for showing up.',
  'Even the tallest flowers started as tiny seeds.'
];

(function(){
  'use strict';
  const $=id=>document.getElementById(id),testStorageKey=document.documentElement.dataset.storageKey;
  const KEY=testStorageKey||'hanairo-v1';
  // Read the pre-rename keys on this origin so saved accounts and tasks migrate in place.
  const legacyKey=testStorageKey?null:'pailo-v1';
  let authError=takeAuthError(),recoveringPassword=false;
  const backend=testStorageKey?null:accountClient();
  const friends=createFriends(backend);
  let activeUser=null,storageKey=KEY,state=guestProgress(),rewardSync=Promise.resolve();
  let mascotSync=Promise.resolve();
  function savedValue(key){
    return localStorage.getItem(key)||(legacyKey&&localStorage.getItem(legacyKey+key.slice(KEY.length)));
  }
  function loadProgress(key){
    try{return C.normalize(JSON.parse(savedValue(key)||'null'));}
    catch{return C.blank();}
  }
  function guestProgress(){
    const progress=loadProgress(KEY);
    if(!testStorageKey)progress.rewards={};
    return progress;
  }
  function canSaveRewards(){return Boolean(activeUser||testStorageKey);}
  let today=C.dateKey(),menuOpen=false,panelName='',filterDate=today,editing=null,selectedTask=null,fall=null,mascotX=.5,skyPage=0,toastTimer,taskExpiryTimer,taskStartTimer,audioContext;
  const world=$('world'),panel=$('panel'),confirm=$('confirm'),sprites=$('sprites'),mascot=$('mascot'),menu=$('menu');
  let period;
  let encouragementIndex=0;
  function nextEncouragement(){
    const message=encouragements[encouragementIndex];
    encouragementIndex=(encouragementIndex+1)%encouragements.length;
    return message;
  }
  const rewards=createRewardView(world,()=>Object.values(state.rewards),canSaveRewards,()=>openPanel('account'),()=>period,nextEncouragement);
  const tutorial=createTutorial({
    toggleMenu,
    showTasks:()=>openPanel('tasks'),
    hideTasks:()=>{if(panel.open&&panelName==='tasks')panel.close();},
    openGarden:()=>{updateSky();rewards.open();},
    closeGarden:()=>{if(rewards.isOpen())rewards.close();},
    canStart:()=>!fall&&!panel.open&&!confirm.open&&!rewards.isOpen()
  });
  const mascotImage=$('mascot-image'),sky=$('sky'),collectionIcon=$('collection-icon');
  const mascots={
    bunny:{label:'Bunny',bucket:[.5,.72]},
    dog:{label:'Dog',bucket:[.52,.69]},
    cat:{label:'Cat',bucket:[.60,.71]},
    panda:{label:'Panda',bucket:[.49,.68]}
  };
  const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
  const button=(label,cls,fn)=>{const b=node('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;};
  const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{toast('Progress could not be saved on this device.');}};
  const toast=text=>{const t=$('toast');t.textContent=text;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,3800);};
  world.addEventListener('click',event=>{
    if(!fall&&!world.inert&&!event.target.closest('button'))toast(nextEncouragement());
  });
  const ambience=$('ambience');
  const dayAmbienceSrc=ambience.getAttribute('src');
  ambience.volume=.8;
  let audioActivated=false;
  function syncAmbience(){
    const src=period==='night'?ambience.dataset.nightSrc:dayAmbienceSrc;
    const changed=ambience.getAttribute('src')!==src;
    if(changed)ambience.setAttribute('src',src);
    const audible=audioActivated&&state.sound&&!document.hidden;
    if(!audible)ambience.pause();
    else if(changed||ambience.paused)ambience.play().catch(()=>{});
  }
  for(const event of ['click','keydown'])document.addEventListener(event,input=>{
    if(!input.isTrusted)return;
    audioActivated=true;
    syncAmbience();
    if(event==='click')sound();
  },true);
  document.addEventListener('visibilitychange',syncAmbience);
  function sound(kind='click'){
    if(!state.sound)return;
    try{
      audioContext ||= new (window.AudioContext||window.webkitAudioContext)();
      if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});
      const tone=audioContext.createOscillator(),volume=audioContext.createGain();
      const now=audioContext.currentTime,celebrate=kind==='catch';
      tone.type=celebrate?'triangle':'sine';
      tone.frequency.setValueAtTime(celebrate?650:790,now);
      tone.frequency.exponentialRampToValueAtTime(celebrate?970:535,now+.10);
      volume.gain.setValueAtTime(.001,now);
      volume.gain.exponentialRampToValueAtTime(celebrate ? .05 : .034,now+.012);
      volume.gain.exponentialRampToValueAtTime(.001,now+.14);
      tone.connect(volume);
      volume.connect(audioContext.destination);
      tone.start(now);
      tone.stop(now+.15);
    }catch{}
  }
  function markVisit(){C.recordVisit(state,today);const unlocked=C.unlock(state,today);save();if(unlocked.length)toast('Badge unlocked: '+unlocked.join(', '));}
  function updateDate(){const next=C.dateKey();if(next!==today){if(fall)clearFall();today=next;filterDate=next;skyPage=0;markVisit();render();if(panel.open)renderPanel(panelName);}}
  function updateSky(){
    const next=C.dayPeriod();
    if(next===period)return;
    period=next;
    document.body.dataset.period=period;
    document.body.dataset.theme=period==='night'?'night':'day';
    document.querySelector('meta[name=theme-color]').content=A.skyColors[period][0];
    A.renderSky(sky,period);
    rewards.refreshWeather();
    syncAmbience();
  }
  function render(){
    updateSky();
    $('date-label').textContent=new Date(today+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
    const stats=C.stats(state,today);
    $('task-summary').textContent=`${stats.completed} of ${stats.total} tasks`;
    const percent=stats.total?Math.round(stats.completed/stats.total*100):0;
    $('progress-fill').style.width=percent+'%';
    document.querySelector('.meter').setAttribute('aria-valuenow',String(percent));
    $('sound-state').textContent=state.sound?'On':'Off';
    const {flower}=C.counts(state);
    $('collection-label').textContent=`My garden · ${flower}`;
    $('collection-link').setAttribute('aria-label',`Open flower garden, ${flower} collected`);
    A.collection(collectionIcon);
    renderSprites();
  }
  function spriteSrc(n){return A.art.flowers[(Math.max(1,n)-1)%A.art.flowers.length];}
  // The empty-day flowers follow the positions of their matching flowers in the day mockup.
  const flowerSpots=[
    [86,7,82,16],[56,27,51,7],[52,33,58,53],[39,55,13,59],
    [13,17,16,11],[26,24,34,34],[76,22,87,42],[6,41,22,89],
    [68,52,77,86],[32,46,47,76],[87,35,95,64],[19,59,8,34]
  ];
  const taskSpots=[4,6,7,8,2,1,9,0,3,5,10,11];
  function placeSprite(sprite,index,reach){
    const [x,y,compactX,compactY]=flowerSpots[index];
    const withinReach=percent=>`${(reach.left+(reach.right-reach.left)*percent/100)*100}%`;
    sprite.style.setProperty('--sprite-x',withinReach(x));
    sprite.style.setProperty('--sprite-y',`${y}%`);
    sprite.style.setProperty('--compact-x',`${compactX}%`);
    sprite.style.setProperty('--compact-y',`${compactY}%`);
    sprite.style.setProperty('--sway-delay',`${-(index*1.7)%5}s`);
  }
  function spriteImage(number){
    const image=node('img');
    image.src=spriteSrc(number);
    image.alt='';
    return image;
  }
  function activeTasks(now=Date.now()){return C.taskDate(state,today).filter(task=>C.taskIsPlayable(task,now));}
  function renderSprites(){
    const now=Date.now();
    const active=activeTasks(now);
    clearTimeout(taskStartTimer);
    let nextStart=Infinity;
    for(const task of C.taskDate(state,today)){
      if(task.status!=='open')continue;
      const start=C.taskStartAt(task);
      if(start>now)nextStart=Math.min(nextStart,start);
    }
    if(Number.isFinite(nextStart)){
      taskStartTimer=setTimeout(()=>{
        updateDate();
        renderSprites();
        if(panel.open&&panelName==='tasks')refreshTaskListVisibility($('task-list'));
      },nextStart-now);
    }
    const pageSize=taskSpots.length,pages=Math.max(1,Math.ceil(active.length/pageSize));
    skyPage=Math.min(skyPage,pages-1);
    sprites.replaceChildren();
    sprites.classList.toggle('has-pages',pages>1);
    $('sky-pages').hidden=pages===1;
    $('sky-prev').disabled=skyPage===0;
    $('sky-next').disabled=skyPage>=pages-1;
    $('sky-page-label').textContent=`${skyPage+1} / ${pages}`;

    const list=active.slice(skyPage*pageSize,(skyPage+1)*pageSize);
    const tasksBySpot=new Map(list.map((task,index)=>[taskSpots[index],task]));
    const reach=bucketLimits();
    for(let spot=0;spot<flowerSpots.length;spot++){
      const task=tasksBySpot.get(spot);
      if(!task&&spot>=A.art.flowers.length)continue;
      if(task&&fall?.task.id===task.id)continue;
      const ready=task?.status==='ready';
      const sprite=button('',ready?'task-sprite ready':'task-sprite',()=>{
        if(!task){filterDate=today;openPanel('tasks');return;}
        if(fall){toast('Collect the falling item first.');return;}
        if(ready){startFall(task,sprite);return;}
        selectedTask=task.id;
        $('confirm-task').textContent=task.title;
        confirm.showModal();
      });
      placeSprite(sprite,spot,reach);
      if(task){
        sprite.dataset.task=task.id;
        sprite.setAttribute('aria-label',`Task ${task.number}: ${task.title}${ready?', ready to collect':''}`);
        sprite.title=`${task.number}. ${task.title}`;
        sprite.append(spriteImage(task.number),node('span','sprite-number',String(task.number)));
      }else{
        sprite.setAttribute('aria-label','Create a task for today');
        sprite.title='Create a task';
        sprite.append(spriteImage(spot+1));
      }
      sprites.append(sprite);
    }
  }
  function renderMascot(){
    const {type,name}=state.mascot;
    const {label}=mascots[type];
    const src=A.mascotSource(type);
    if(mascotImage.getAttribute('src')!==src)mascotImage.setAttribute('src',src);
    $('garden-mascot-image').setAttribute('src',src);
    if(panel.open&&panelName==='account')panel.querySelector('.profile-avatar')?.setAttribute('src',src);
    mascot.dataset.type=type;
    $('mascot-name').textContent=name;
    $('mascot-name').hidden=!name;
    mascot.setAttribute('aria-label',`Move ${name||`your ${label.toLowerCase()}`} to catch falling rewards`);
    setMascot(mascotX);
  }
  mascotImage.addEventListener('load',()=>{setMascot(mascotX);renderSprites();});
  function mascotLimits(){
    const width=world.clientWidth||1,half=mascot.offsetWidth/2;
    const collectionStart=$('collection-link').offsetLeft||width;
    const left=Math.min(.5,(half+14)/width);
    return {left,right:Math.max(left,(collectionStart-half-17)/width)};
  }
  function bucketOffset(){
    return (mascots[state.mascot.type].bucket[0]-.5)*mascotImage.offsetWidth/(world.clientWidth||1);
  }
  function bucketLimits(){
    const {left,right}=mascotLimits(),offset=bucketOffset();
    return {left:left+offset,right:right+offset};
  }
  function setMascot(x){
    const {left,right}=mascotLimits();
    mascotX=Math.min(right,Math.max(left,x));
    mascot.style.left=`${mascotX*100}%`;
  }
  let drag=false;
  let mascotPointer;
  mascot.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    mascotPointer={id:e.pointerId,x:e.clientX,y:e.clientY,start:mascotX};
    mascot.setPointerCapture(e.pointerId);
  });
  mascot.addEventListener('pointermove',e=>{
    if(e.pointerId!==mascotPointer?.id)return;
    const offset=e.clientX-mascotPointer.x;
    if(!drag&&Math.abs(offset)<7)return;
    drag=true;
    mascot.classList.add('dragging');
    setMascot(mascotPointer.start+offset/world.clientWidth);
  });
  mascot.addEventListener('pointerup',e=>{
    if(e.pointerId!==mascotPointer?.id)return;
    if(!fall&&!drag&&Math.hypot(e.clientX-mascotPointer.x,e.clientY-mascotPointer.y)<8){
      mascotImage.classList.remove('mascot-play');
      requestAnimationFrame(()=>mascotImage.classList.add('mascot-play'));
    }
  });
  mascotImage.addEventListener('dragstart',event=>event.preventDefault());
  mascotImage.addEventListener('animationend',()=>mascotImage.classList.remove('mascot-play'));
  function finishDrag(event){
    if(event.pointerId!==mascotPointer?.id)return;
    mascotPointer=null;
    drag=false;
    mascot.classList.remove('dragging');
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])mascot.addEventListener(event,finishDrag);
  window.addEventListener('keydown',e=>{if(tutorial.isActive())return;if(rewards.isOpen()){if(e.key==='Escape'){e.preventDefault();rewards.close();}return;}if(panel.open||confirm.open)return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setMascot(mascotX+(e.key==='ArrowLeft'?-.045:.045));}});
  function startFall(task,source){
    if(fall)return;
    const rect=source?.getBoundingClientRect(),wr=world.getBoundingClientRect();
    const x=rect?(rect.left+rect.width/2-wr.left)/wr.width:mascotX;
    const y=rect?(rect.top+rect.height/2-wr.top)/wr.height:.28;
    const el=node('img','falling-item');
    el.src=spriteSrc(task.number);
    el.alt='';
    el.style.left=`${x*100}%`;
    el.style.top=`${y*100}%`;
    $('falling-layer').append(el);
    fall={task,x,y,el,start:performance.now(),duration:3500,previousY:y};
    showCatchAttempt();
    world.classList.add('catching');
    $('catch-controls').hidden=false;
    renderSprites();
    requestAnimationFrame(frame);
  }
  function showCatchAttempt(){
    const attempt=(fall.task.catchMisses||0)+1;
    $('catch-attempt').textContent=`Catch ${attempt} of ${C.catchLimit}`;
  }
  function frame(now){
    if(!fall)return;
    const f=fall,p=Math.max(0,Math.min(1,(now-f.start)/f.duration));
    const reach=bucketLimits();
    const drift=Math.sin(p*Math.PI*2)*.012;
    const landingX=Math.min(reach.right,Math.max(reach.left,f.x+drift));
    const glide=Math.min(1,p/.45);
    const x=f.x+(landingX-f.x)*glide*glide*(3-2*glide);
    const y=f.y+(1.03-f.y)*p;
    f.el.style.left=`${x*100}%`;
    f.el.style.top=`${y*100}%`;
    const wr=world.getBoundingClientRect();
    const bucketY=mascots[state.mascot.type].bucket[1];
    const offsetX=bucketOffset();
    const catchY=(mascotImage.getBoundingClientRect().top+mascotImage.offsetHeight*bucketY-wr.top)/wr.height;
    const tolerance=Math.max(.036,mascotImage.offsetWidth/wr.width*.27);
    const overBucket=y>=catchY-.035&&f.previousY<=catchY+.07&&Math.abs(x-mascotX-offsetX)<tolerance;
    if(overBucket){collectFall();return;}
    f.previousY=y;
    if(p>=1)missFall(now);
    if(!fall)return;
    requestAnimationFrame(frame);
  }
  function clearFall(){
    fall.el.remove();
    fall=null;
    world.classList.remove('catching');
    $('catch-controls').hidden=true;
  }
  function collectFall(){
    const result=C.collect(state,fall.task.id,today,{awardReward:canSaveRewards()});
    clearFall();
    const badges=C.unlock(state,today);
    save();
    sound('catch');
    if(result?.reward)syncAccountRewards();
    if(result?.reward){
      toast(`All tasks done! One ${result.reward.type} added to your collection.`);
    }else{
      toast(canSaveRewards()?'Task collected!':'Task collected! Sign in to save garden rewards.');
    }
    if(badges.length)setTimeout(()=>toast('Badge unlocked: '+badges.join(', ')),4000);
    render();
  }
  function missFall(now){
    const retry=C.missCatch(state,fall.task.id);
    save();
    if(retry){
      fall.start=now+350;
      fall.previousY=fall.y;
      showCatchAttempt();
      return;
    }
    clearFall();
    toast('Task complete. The item was missed on both catches.');
    render();
  }
  $('confirm-no').addEventListener('click',()=>{selectedTask=null;confirm.close();});$('confirm-yes').addEventListener('click',()=>{const task=state.tasks.find(t=>t.id===selectedTask);confirm.close();selectedTask=null;if(task&&C.confirm(state,task.id)){save();const source=[...sprites.children].find(e=>e.dataset.task===task.id);startFall(task,source);}});
  [...menu.children].forEach((option,index)=>option.style.setProperty('--menu-delay',`${index*35}ms`));
  function toggleMenu(force){menuOpen=force??!menuOpen;menu.hidden=!menuOpen;$('menu-toggle').setAttribute('aria-expanded',String(menuOpen));}
  $('sky-prev').addEventListener('click',()=>{skyPage=Math.max(0,skyPage-1);renderSprites();});$('sky-next').addEventListener('click',()=>{skyPage++;renderSprites();});$('menu-toggle').addEventListener('click',()=>toggleMenu());$('home').addEventListener('click',()=>{if(panel.open)panel.close();toggleMenu(false);});document.querySelectorAll('[data-open]').forEach(b=>b.addEventListener('click',()=>openPanel(b.dataset.open)));$('task-summary').addEventListener('click',()=>openPanel('tasks'));$('collection-link').addEventListener('click',()=>{
    if(fall){toast('Collect the falling item first.');return;}
    toggleMenu(false);
    updateSky();
    rewards.open();
  });$('close-panel').addEventListener('click',()=>panel.close());panel.addEventListener('close',()=>{
    if(panel.open)return;
    clearTimeout(taskExpiryTimer);
    friends.close();
    panelName='';
    editing=null;
  });
  $('tutorial-entry').addEventListener('click',()=>tutorial.start(true));
  function openPanel(name){if(fall){toast('Collect the falling item first.');return;}toggleMenu(false);renderPanel(name);if(!panel.open)panel.showModal();}
  function renderPanel(name){clearTimeout(taskExpiryTimer);friends.close();panelName=name;const body=$('panel-content');body.replaceChildren();panel.classList.toggle('wide',['heatmap','achievements','friends','leaderboard'].includes(name));$('panel-title').textContent={tasks:'Create task',sound:'Sound',mascot:'My mascot',heatmap:'Activity heat map',achievements:'Your achievements',friends:'Friends',leaderboard:'Leaderboard',notifications:'Notifications',account:'My account'}[name];const handler={tasks:renderTasks,sound:renderSound,mascot:renderMascotPanel,heatmap:renderHeatmap,achievements:renderAchievements,friends:renderFriends,leaderboard:renderLeaderboard,notifications:renderNotifications,account:renderMyAccount}[name];handler?.(body);}
  function renderMascotPanel(body){
    const form=node('form','mascot-form');
    const options=node('fieldset','mascot-options');
    options.append(node('legend','','Choose your mascot'));
    for(const type of C.mascotTypes){
      const {label}=mascots[type];
      const option=node('label','mascot-option');
      const radio=node('input');
      radio.type='radio';
      radio.name='type';
      radio.value=type;
      radio.checked=type===state.mascot.type;
      const image=node('img');
      image.src=A.mascotSource(type);
      image.alt='';
      option.append(radio,image,node('span','',label));
      options.append(option);
    }
    const nameLabel=node('label','','Mascot name');
    const name=node('input');
    name.name='name';
    name.maxLength=C.mascotNameLimit;
    name.value=state.mascot.name;
    name.placeholder='Give your mascot a name';
    nameLabel.append(name);
    form.append(options,nameLabel,node('button','primary','Save mascot'));
    form.addEventListener('submit',event=>{
      event.preventDefault();
      const next=C.normalizeMascot(Object.fromEntries(new FormData(form)));
      if(activeUser&&state.mascot.type!==next.type)state.mascotSyncPending=true;
      state.mascot=next;
      renderMascot();
      panel.close();
      save();
      if(state.mascotSyncPending)syncMascot();
    });
    body.append(form);
  }
  function renderTasks(body){
    body.append($('task-form').content.cloneNode(true));
    const form=$('add-task'),date=form.elements.date,filter=$('task-date-filter');
    date.value=filterDate;
    filter.value=filterDate;
    filter.addEventListener('change',()=>{
      filterDate=filter.value||today;
      editing=null;
      renderPanel('tasks');
    });
    const taskToEdit=editing&&state.tasks.find(task=>task.id===editing);
    if(taskToEdit){
      for(const key of ['title','date','time','reminder'])form.elements[key].value=taskToEdit[key]||'';
      form.querySelector('button[type=submit]').textContent='Save task';
      form.append(button('Cancel edit','secondary',()=>{editing=null;renderPanel('tasks');}));
    }
    form.addEventListener('submit',event=>{
      event.preventDefault();
      const fields=Object.fromEntries(new FormData(form));
      fields.title=fields.title.trim();
      if(!fields.title){toast('Enter a task title.');return;}
      if(fields.reminder!==''&&!fields.time){toast('Choose a time for the reminder.');return;}
      if(editing){
        C.editTask(state,editing,fields);
        editing=null;
      }else{
        C.addTask(state,fields);
      }
      filterDate=fields.date;
      save();
      render();
      renderPanel('tasks');
      toast('Task saved.');
    });

    const list=$('task-list');
    for(const task of C.taskDate(state,filterDate)){
      const row=node('div',`task-row ${task.status}`);
      const info=node('div','task-info'),actions=node('div','task-actions');
      const status={done:'Collected',missed:'Completed · both catches missed',ready:'Ready to collect',open:'To do'};
      const expiresAt=C.taskListExpiresAt(task);
      if(expiresAt!==null)row.dataset.expiresAt=expiresAt;
      const meta=node('div','task-meta');
      meta.append(`${task.time||'Any time'} · `,node('span','task-state',status[task.status]));
      if(task.status==='open')row.dataset.startsAt=C.taskStartAt(task);
      info.append(node('div','task-name',task.title),meta);
      row.append(node('span','task-index',String(task.number)),info,actions);
      if(task.status==='open'){
        actions.append(button('Edit','',()=>{editing=task.id;renderPanel('tasks');}));
        const del=button('×','',()=>{
          if(!window.confirm(`Delete "${task.title}"?`))return;
          C.remove(state,task.id);
          save();
          render();
          renderPanel('tasks');
        });
        del.setAttribute('aria-label','Delete '+task.title);
        actions.append(del);
      }
      if(task.date===today&&(task.status==='open'||task.status==='ready')){
        const play=button('Go','',()=>{
          const index=activeTasks().findIndex(active=>active.id===task.id);
          if(index<0)return;
          panel.close();
          skyPage=Math.floor(index/taskSpots.length);
          renderSprites();
          const sprite=[...sprites.children].find(element=>element.dataset.task===task.id);
          sprite?.click();
        });
        play.setAttribute('aria-label','Open task '+task.number);
        play.dataset.taskLaunch='';
        actions.append(play);
      }
      list.append(row);
    }
    list.append(node('p','empty','No tasks to show for this date.'));
    refreshTaskListVisibility(list);
  }
  function refreshTaskListVisibility(list){
    clearTimeout(taskExpiryTimer);
    const now=Date.now();
    let nextRefresh=Infinity;
    let hasVisibleTasks=false;
    for(const row of list.querySelectorAll('.task-row')){
      const expiry=row.dataset.expiresAt===undefined?Infinity:Number(row.dataset.expiresAt);
      row.hidden=expiry<=now;
      if(!row.hidden){
        hasVisibleTasks=true;
        nextRefresh=Math.min(nextRefresh,expiry);
        if(row.dataset.startsAt!==undefined){
          const start=Number(row.dataset.startsAt);
          const scheduled=start>now;
          row.querySelector('.task-state').textContent=scheduled?'Scheduled':'To do';
          const launch=row.querySelector('[data-task-launch]');
          if(launch)launch.hidden=scheduled;
          if(scheduled)nextRefresh=Math.min(nextRefresh,start);
        }
      }
    }
    list.querySelector('.empty').hidden=hasVisibleTasks;
    if(Number.isFinite(nextRefresh)){
      taskExpiryTimer=setTimeout(()=>refreshTaskListVisibility(list),Math.min(nextRefresh-now,2147483647));
    }
  }
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&panel.open&&panelName==='tasks')refreshTaskListVisibility($('task-list'));
  });
  function renderSound(body){const row=node('div','setting-row'),toggle=button(state.sound?'On':'Off','toggle',()=>{state.sound=!state.sound;save();syncAmbience();if(state.sound)sound();render();renderPanel('sound');});toggle.setAttribute('aria-pressed',String(state.sound));row.append(node('span','','Background and interaction sounds'),toggle);body.append(row);}
  function stat(label,value){const e=node('div','stat');e.append(node('strong','',String(value)),node('small','',label));return e;}
  function renderAchievements(body){C.unlock(state,today);save();const groups=C.badgeDefinitions();for(const g of groups){const section=node('section','badge-group');section.append(node('h2','',g.title));const grid=node('div','badge-grid');g.thresholds.forEach((n,i)=>{const unlocked=state.badges[`${g.key}-${n}`],card=node('div',`badge-card${unlocked?'':' locked'}`),art=node('div','badge-art');art.style.backgroundImage=`url("assets/badges/${g.sheet}.png")`;art.style.backgroundPositionX=['7%','50%','93%'][i];art.setAttribute('role','img');art.setAttribute('aria-label',g.label(n)+' badge');card.append(art,node('span','',g.label(n)),node('small','',unlocked?`Earned ${unlocked}`:'Locked'));grid.append(card);});section.append(grid);body.append(section);}}
  function renderHeatmap(body){
    const open=C.streak(state.visits,today),done=C.streak(C.rewardDates(state),today);
    const totals=node('div','stats');
    totals.append(stat('Tasks collected',state.tasks.filter(task=>task.status==='done').length),
      stat('Opening streak',open.current),stat('Perfect day streak',done.current));
    body.append(totals,node('p','form-note',`Longest opening streak: ${open.longest} days · Longest perfect streak: ${done.longest} days`));

    const [year,month]=today.split('-').map(Number);
    const currentMonth=new Date(year,month-1,1,12);
    let selectedMonth=currentMonth;
    const formatMonth=new Intl.DateTimeFormat(undefined,{month:'short',year:'numeric'});
    const formatDay=new Intl.DateTimeFormat(undefined,{dateStyle:'medium'});
    const header=node('div','heat-month');
    const title=node('h2');
    title.setAttribute('aria-live','polite');
    const previous=button('‹','secondary',()=>changeMonth(-1));
    const next=button('›','secondary',()=>changeMonth(1));
    previous.setAttribute('aria-label','Previous month');
    next.setAttribute('aria-label','Next month');
    header.append(previous,title,next);

    const grid=node('div','heat-calendar');
    const detail=node('p','heat-detail');
    detail.setAttribute('aria-live','polite');
    body.append(header,grid);
    const legend=node('div','heat-legend');
    legend.append(node('span','','Less'));
    for(let level=0;level<5;level++){
      const cell=node('i','heat-cell');
      cell.dataset.level=level;
      legend.append(cell);
    }
    legend.append(node('span','','More'));
    body.append(legend,detail);

    function changeMonth(offset){
      selectedMonth=new Date(selectedMonth.getFullYear(),selectedMonth.getMonth()+offset,1,12);
      renderMonth();
      if(next.disabled&&document.activeElement===next)previous.focus();
    }
    function renderMonth(){
      const start=C.dateKey(selectedMonth);
      const days=new Date(selectedMonth.getFullYear(),selectedMonth.getMonth()+1,0,12).getDate();
      const offset=selectedMonth.getDay();
      next.disabled=selectedMonth>=currentMonth;
      title.textContent=formatMonth.format(selectedMonth);
      detail.textContent='Choose a day to see its activity.';
      grid.replaceChildren();
      for(const label of ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'])grid.append(node('span','heat-weekday',label));
      for(let day=0;day<offset;day++)grid.append(node('span'));
      for(let day=1;day<=days;day++){
        const date=C.shiftDate(start,day-1);
        const {done,total}=C.stats(state,date);
        const label=formatDay.format(new Date(date+'T12:00:00'));
        const summary=`${label}: ${done} of ${total} tasks collected`;
        const cell=button(String(day),'heat-cell',()=>{
          grid.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
          cell.setAttribute('aria-pressed','true');
          detail.textContent=summary+(C.hasDailyReward(state,date)?' · Daily reward earned':'');
        });
        cell.dataset.level=Math.min(4,done);
        cell.disabled=date>today;
        cell.setAttribute('aria-label',summary);
        cell.setAttribute('aria-pressed','false');
        if(date===today)cell.setAttribute('aria-current','date');
        grid.append(cell);
      }
    }
    renderMonth();
  }
  function renderFriends(body){
    if(!backend){
      const label=node('label','','Your display name');
      const input=node('input');
      input.maxLength=40;
      input.value=state.profile;
      input.addEventListener('change',()=>{state.profile=input.value.trim();save();});
      label.append(input);
      body.append(label);
    }
    friends.open(body,activeUser?.id,state.profile,()=>openPanel('account'),(name,entries)=>{
      panel.close();
      updateSky();
      rewards.open({name,entries});
    },refreshNotifications);
  }

  function renderMyAccount(body){
    renderAccount(backend,body,activeUser,authError,recoveringPassword,()=>{recoveringPassword=false;},state.mascot.type);
    authError='';
  }

  function renderLeaderboard(body){
    friends.leaderboard(body,activeUser?.id,state.profile,()=>openPanel('account'),()=>openPanel('friends'));
  }

  let incomingRequests=[],notificationRevision=0;
  function renderRequestIndicator(){
    const pending=incomingRequests.length;
    $('notification-dot').hidden=!pending;
    $('notification-count').hidden=!pending;
    $('notification-count').textContent=String(pending);
    $('menu-toggle').setAttribute('aria-label',pending
      ? `Open menu, ${pending} pending friend request${pending===1?'':'s'}`
      : 'Open menu');
  }
  async function refreshNotifications(){
    const id=activeUser?.id;
    const revision=++notificationRevision;
    try{
      const requests=id?await friends.incoming(id):[];
      if(revision!==notificationRevision||id!==activeUser?.id)return;
      incomingRequests=requests;
      renderRequestIndicator();
      if(panel.open&&panelName==='notifications')renderPanel('notifications');
    }catch{
      if(panel.open&&panelName==='notifications'&&revision===notificationRevision){
        const status=$('notification-status');
        if(status)status.textContent='Could not refresh friend requests.';
      }
    }
  }

  function renderNotifications(body){
    const notices=incomingRequests.map(({display_name})=>
      node('li','',`${display_name} sent you a friend request.`));
    const reminders=state.tasks.filter(task=>task.status==='open'&&state.reminded[task.id]);
    notices.push(...reminders.map(task=>node('li','',`Task reminder · ${task.title}`)));
    if(notices.length){
      const list=node('ul','notification-list');
      list.append(...notices);
      body.append(list);
    }else body.append(node('p','form-note','No notifications yet.'));
    if(incomingRequests.length)body.append(button('Open friend requests','secondary',()=>openPanel('friends')));
    const status=node('p','form-note');
    status.id='notification-status';
    status.setAttribute('role','status');
    body.append(status);
  }

  function syncAccountRewards(){
    const id=activeUser?.id;
    if(!id)return;
    rewardSync=rewardSync.then(async()=>{
      if(activeUser?.id!==id)return;
      const ledger=Object.values(state.rewards);
      const entries=ledger.map(({date,type,earnedAt})=>({user_id:id,reward_date:date,reward_type:type,earned_at:earnedAt||new Date(date+'T12:00:00Z').toISOString()}));
      for(let first=0;first<entries.length;first+=250){
        const {error}=await backend.from('hanairo_rewards').upsert(entries.slice(first,first+250),{
          onConflict:'user_id,reward_date,reward_type',ignoreDuplicates:true
        });
        if(error)throw error;
      }

      const remote=[];
      for(let first=0;;first+=250){
        const {data,error}=await backend.from('hanairo_rewards').select('reward_date,reward_type,earned_at')
          .eq('user_id',id).order('reward_date').order('reward_type').range(first,first+249);
        if(error)throw error;
        remote.push(...data.map(row=>({date:row.reward_date,type:row.reward_type,earnedAt:row.earned_at})));
        if(data.length<250)break;
      }
      if(activeUser?.id!==id)return;
      state.rewards=C.normalizeRewards([...Object.values(state.rewards),...remote]);
      C.unlock(state,today);
      save();
      render();
      rewards.refresh();
      await friends.publish(id,C.counts(state),state.profile);
    }).catch(()=>{
      if(activeUser?.id===id)toast('Could not sync rewards. Your saved rewards remain on this device.');
    });
  }

  function syncMascot(){
    const id=activeUser?.id,progress=state;
    if(!id)return;
    const current=()=>activeUser?.id===id&&state===progress;
    mascotSync=mascotSync.then(async()=>{
      if(!current())return;
      const {type}=progress.mascot;
      if(progress.mascotSyncPending){
        await friends.setMascot(id,type,progress.profile);
        if(current()&&progress.mascot.type===type){
          progress.mascotSyncPending=false;
          save();
        }
        return;
      }
      const savedType=await friends.getMascot(id,type,progress.profile);
      if(current()&&!progress.mascotSyncPending&&C.mascotTypes.includes(savedType)&&type!==savedType){
        progress.mascot.type=savedType;
        renderMascot();
        save();
      }
    }).catch(()=>{});
  }

  function changeAccount(user){
    if((activeUser?.id??null)===(user?.id??null))return;
    const accountPanelOpen=panel.open&&panelName==='account';
    if(fall)clearFall();
    if(rewards.isOpen())rewards.close();
    if(confirm.open)confirm.close();
    if(panel.open&&!accountPanelOpen)panel.close();
    toggleMenu(false);
    friends.close();
    clearTimeout(taskExpiryTimer);
    clearTimeout(toastTimer);
    $('toast').hidden=true;
    panelName='';
    editing=null;
    selectedTask=null;
    activeUser=user;
    if(!user)recoveringPassword=false;
    const entry=$('account-entry');
    if(entry)entry.textContent=user?'My account':'Log in / Sign up';
    incomingRequests=[];
    renderRequestIndicator();
    setTimeout(refreshNotifications,0);
    storageKey=user?`${KEY}:account:${user.id}`:KEY;
    if(user){
      try{
        const transferKey=`${KEY}:first-account`;
        if(!savedValue(transferKey)){
          if(!savedValue(storageKey)){
            const original=loadProgress(KEY);
            const legacy=C.normalize(JSON.parse(localStorage.getItem(legacyKey)||'null'));
            original.rewards=C.normalizeRewards([...Object.values(legacy.rewards),...Object.values(original.rewards)]);
            localStorage.setItem(storageKey,JSON.stringify(original));
          }
          localStorage.setItem(transferKey,user.id);
        }
      }catch{}
    }
    state=user?loadProgress(storageKey):guestProgress();
    today=C.dateKey();
    filterDate=today;
    skyPage=0;
    setMascot(.5);
    markVisit();
    renderMascot();
    render();
    syncAmbience();
    if(accountPanelOpen){
      renderPanel('account');
      const title=$('panel-title');
      title.tabIndex=-1;
      title.focus({preventScroll:true});
    }
    if(user)setTimeout(()=>{syncAccountRewards();syncMascot();},0);
  }

  function reminders(){updateSky();updateDate();const now=Date.now();for(const t of state.tasks){if(t.status!=='open'||!t.time||t.reminder===''||state.reminded[t.id])continue;const at=new Date(t.date+'T'+t.time).getTime()-Number(t.reminder)*60000;if(now>=at&&now-at<3600000){state.reminded[t.id]=true;save();sound();toast(`Reminder: ${t.title}`);}}}
  window.addEventListener('resize',()=>{A.renderSky(sky,period);setMascot(mascotX);renderSprites();});
  window.addEventListener('hanairo-art-ready',()=>{
    A.renderSky(sky,period);
    A.collection(collectionIcon);
  });
  markVisit();
  renderMascot();
  render();
  connectAccount(backend,changeAccount,()=>{
    recoveringPassword=true;
    openPanel('account');
    $('panel-content').querySelector('[name=password]')?.focus();
  });
  if(authError)openPanel('account');
  if(!testStorageKey){
    if(document.readyState==='complete')tutorial.startForNewPlayer();
    else window.addEventListener('load',tutorial.startForNewPlayer,{once:true});
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){updateDate();updateSky();renderSprites();refreshNotifications();}});
  setInterval(()=>{if(!document.hidden&&activeUser)refreshNotifications();},8000);
  window.addEventListener('online',()=>{if(state.mascotSyncPending)syncMascot();});
  setInterval(reminders,15000);
  reminders();
})();


