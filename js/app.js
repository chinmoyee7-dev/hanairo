import * as C from './core.js';
import * as A from './world.js';

(function(){
  'use strict';
  const $=id=>document.getElementById(id),KEY=document.documentElement.dataset.storageKey||'pailo-v1';
  let state;try{state=C.normalize(JSON.parse(localStorage.getItem(KEY)||'null'));}catch{state=C.blank();}
  let today=C.dateKey(),menuOpen=false,panelName='',filterDate=today,editing=null,selectedTask=null,fall=null,mascotX=.5,skyPage=0,toastTimer,collectionType=state.theme==='night'?'star':'flower',audioContext;
  const world=$('world'),panel=$('panel'),confirm=$('confirm'),sprites=$('sprites'),mascot=$('mascot'),menu=$('menu');
  const mascotImage=$('mascot-image'),sky=$('sky'),collectionIcon=$('collection-icon');
  const mascots={
    bunny:{label:'Bunny',src:A.art.mascot,bucket:[.5,.72]},
    dog:{label:'Dog',src:'assets/mascots/dog.png',bucket:[.52,.69]},
    cat:{label:'Cat',src:'assets/mascots/cat.png',bucket:[.60,.71]},
    panda:{label:'Panda',src:'assets/mascots/panda.png',bucket:[.49,.68]}
  };
  const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
  const button=(label,cls,fn)=>{const b=node('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;};
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state));}catch{toast('Progress could not be saved on this device.');}};
  const toast=text=>{const t=$('toast');t.textContent=text;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,3800);};
  const wind=new Audio();
  wind.preload='none';
  wind.src='assets/audio/breeze.wav';
  wind.loop=true;
  wind.volume=.16;
  let audioActivated=false;
  function syncWind(){
    if(!state.sound||document.hidden){wind.pause();return;}
    if(audioActivated&&wind.paused)wind.play().catch(()=>{});
  }
  for(const event of ['click','keydown'])document.addEventListener(event,input=>{
    if(!input.isTrusted)return;
    audioActivated=true;
    syncWind();
  });
  document.addEventListener('visibilitychange',syncWind);
  function sound(kind='click'){if(!state.sound)return;try{audioContext ||= new (window.AudioContext||window.webkitAudioContext)();if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});const o=audioContext.createOscillator(),g=audioContext.createGain();const now=audioContext.currentTime;o.type='triangle';o.frequency.setValueAtTime(kind==='catch'?650:380,now);o.frequency.exponentialRampToValueAtTime(kind==='catch'?970:520,now+.12);g.gain.setValueAtTime(.045,now);g.gain.exponentialRampToValueAtTime(.001,now+.18);o.connect(g);g.connect(audioContext.destination);o.start(now);o.stop(now+.19);}catch{}}
  function markVisit(){C.recordVisit(state,today);const unlocked=C.unlock(state,today);save();if(unlocked.length)toast('Badge unlocked: '+unlocked.join(', '));}
  function updateDate(){const next=C.dateKey();if(next!==today){if(fall)clearFall();today=next;filterDate=next;skyPage=0;markVisit();render();if(panel.open)renderPanel(panelName);}}
  function render(){document.body.dataset.theme=state.theme;document.querySelector('meta[name=theme-color]').content=state.theme==='day'?'#e0f8fc':'#172260';$('date-label').textContent=new Date(today+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});const stats=C.stats(state,today);$('task-summary').textContent=`${stats.completed} of ${stats.total} tasks`;const percent=stats.total?Math.round(stats.completed/stats.total*100):0;$('progress-fill').style.width=percent+'%';document.querySelector('.meter').setAttribute('aria-valuenow',String(percent));$('sound-state').textContent=state.sound?'On':'Off';const type=state.theme==='night'?'star':'flower',count=C.counts(state)[type];$('collection-label').textContent=(type==='star'?'My sky':'My garden')+' · '+count;$('collection-link').setAttribute('aria-label',`Open ${type==='star'?'star sky':'flower garden'}, ${count} collected`);A.renderSky(sky,state.theme);A.collection(collectionIcon,state.theme);renderSprites();}
  function spriteSrc(n,theme=state.theme){return theme==='night'?A.art.star:A.art.flowers[(Math.max(1,n)-1)%A.art.flowers.length];}
  // The empty-day flowers follow the positions of their matching flowers in the day mockup.
  const flowerSpots=[
    [86,7,88,12],[56,27,57,7],[52,33,48,47],[39,55,10,67],
    [13,17,10,10],[26,24,29,31],[76,22,77,42],[6,41,9,36],
    [68,52,88,78],[32,46,32,79],[87,35,62,77],[19,59,26,5]
  ];
  const taskSpots=[4,6,7,8,2,1,9,0,3,5,10,11];
  function placeSprite(sprite,index){
    const [x,y,compactX,compactY]=flowerSpots[index];
    sprite.style.setProperty('--sprite-x',`${x}%`);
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
  function activeTasks(){return C.taskDate(state,today).filter(task=>task.status==='open'||task.status==='ready');}
  function renderSprites(){
    const active=activeTasks();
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
    for(let spot=0;spot<flowerSpots.length;spot++){
      const task=tasksBySpot.get(spot);
      if(!task&&spot>=A.art.flowers.length)continue;
      if(task&&fall?.task.id===task.id)continue;
      const ready=task?.status==='ready';
      const sprite=button('',ready?'task-sprite ready':'task-sprite',()=>{
        sound();
        if(!task){filterDate=today;openPanel('tasks');return;}
        if(fall){toast('Collect the falling item first.');return;}
        if(ready){startFall(task,sprite);return;}
        selectedTask=task.id;
        $('confirm-task').textContent=task.title;
        confirm.showModal();
      });
      placeSprite(sprite,spot);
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
    const {src,label}=mascots[type];
    mascotImage.setAttribute('src',src);
    mascot.dataset.type=type;
    $('mascot-name').textContent=name;
    $('mascot-name').hidden=!name;
    mascot.setAttribute('aria-label',`Move ${name||`your ${label.toLowerCase()}`} to catch falling rewards`);
    setMascot(mascotX);
  }
  mascotImage.addEventListener('load',()=>setMascot(mascotX));
  function setMascot(x){
    const margin=(world.clientWidth?mascot.offsetWidth/(3*world.clientWidth):0)+.012;
    mascotX=Math.min(1-margin,Math.max(margin,x));
    mascot.style.left=`${mascotX*100}%`;
  }
  let drag=false;
  mascot.addEventListener('pointerdown',e=>{
    drag=true;
    mascot.classList.add('dragging');
    mascot.setPointerCapture(e.pointerId);
    e.preventDefault();
    setMascot((e.clientX-world.getBoundingClientRect().left)/world.clientWidth);
  });
  mascot.addEventListener('pointermove',e=>{if(drag)setMascot((e.clientX-world.getBoundingClientRect().left)/world.clientWidth);});
  function finishDrag(){drag=false;mascot.classList.remove('dragging');}
  for(const event of ['pointerup','pointercancel','lostpointercapture'])mascot.addEventListener(event,finishDrag);
  window.addEventListener('keydown',e=>{if(panel.open||confirm.open)return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setMascot(mascotX+(e.key==='ArrowLeft'?-.045:.045));}});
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
    const x=f.x+Math.sin(p*Math.PI*2)*.012,y=f.y+(1.03-f.y)*p;
    f.el.style.left=`${x*100}%`;
    f.el.style.top=`${y*100}%`;
    const wr=world.getBoundingClientRect();
    const [bucketX,bucketY]=mascots[state.mascot.type].bucket;
    const offsetX=(bucketX-.5)*mascotImage.offsetWidth/wr.width;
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
    const result=C.collect(state,fall.task.id,today);
    clearFall();
    const badges=C.unlock(state,today);
    save();
    sound('catch');
    toast(result?.reward?`All tasks done! One ${result.reward.type} added to your collection.`:'Task collected!');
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
  $('sky-prev').addEventListener('click',()=>{skyPage=Math.max(0,skyPage-1);renderSprites();});$('sky-next').addEventListener('click',()=>{skyPage++;renderSprites();});$('menu-toggle').addEventListener('click',()=>toggleMenu());$('home').addEventListener('click',()=>{if(panel.open)panel.close();toggleMenu(false);});document.querySelectorAll('[data-open]').forEach(b=>b.addEventListener('click',()=>openPanel(b.dataset.open)));$('task-summary').addEventListener('click',()=>openPanel('tasks'));$('collection-link').addEventListener('click',()=>{collectionType=state.theme==='night'?'star':'flower';openPanel('collection');});$('close-panel').addEventListener('click',()=>panel.close());panel.addEventListener('close',()=>{panelName='';editing=null;});
  function openPanel(name){if(fall){toast('Collect the falling item first.');return;}toggleMenu(false);renderPanel(name);if(!panel.open)panel.showModal();}
  function renderPanel(name){panelName=name;const body=$('panel-content');body.replaceChildren();panel.classList.toggle('wide',['collection','heatmap','achievements'].includes(name));$('panel-title').textContent={tasks:'Create task',sound:'Sound',theme:'Theme',mascot:'My mascot',heatmap:'Activity heat map',achievements:'Your achievements',collection:'Your collection',friends:'Friends'}[name];const handler={tasks:renderTasks,sound:renderSound,theme:renderTheme,mascot:renderMascotPanel,heatmap:renderHeatmap,achievements:renderAchievements,collection:renderCollection,friends:renderFriends}[name];handler?.(body);}
  function renderMascotPanel(body){
    const form=node('form','mascot-form');
    const options=node('fieldset','mascot-options');
    options.append(node('legend','','Choose your mascot'));
    for(const type of C.mascotTypes){
      const {src,label}=mascots[type];
      const option=node('label','mascot-option');
      const radio=node('input');
      radio.type='radio';
      radio.name='type';
      radio.value=type;
      radio.checked=type===state.mascot.type;
      const image=node('img');
      image.src=src;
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
      state.mascot=C.normalizeMascot(Object.fromEntries(new FormData(form)));
      renderMascot();
      panel.close();
      save();
    });
    body.append(form);
  }
  function renderTasks(body){body.append($('task-form').content.cloneNode(true));const form=$('add-task'),date=form.elements.date;date.value=filterDate;const filter=$('task-date-filter');filter.value=filterDate;filter.addEventListener('change',()=>{filterDate=filter.value||today;date.value=filterDate;editing=null;renderPanel('tasks');});if(editing){const t=state.tasks.find(t=>t.id===editing);if(t){for(const key of ['title','date','time','reminder'])form.elements[key].value=t[key]||'';form.querySelector('button[type=submit]').textContent='Save task';form.append(button('Cancel edit','secondary',()=>{editing=null;renderPanel('tasks');}));}}
    form.addEventListener('submit',e=>{e.preventDefault();const f=Object.fromEntries(new FormData(form));f.title=f.title.trim();if(!f.title){toast('Enter a task title.');return;}if(f.reminder!==''&&!f.time){toast('Choose a time for the reminder.');return;}if(editing){C.editTask(state,editing,f);editing=null;}else C.addTask(state,f);filterDate=f.date;save();sound();render();renderPanel('tasks');toast('Task saved.');});const list=$('task-list'),tasks=C.taskDate(state,filterDate);if(!tasks.length){list.append(node('p','empty','No tasks for this date. Add your first goal.'));return;}for(const t of tasks){const row=node('div',`task-row ${t.status}`),info=node('div','task-info'),actions=node('div','task-actions');row.append(node('span','task-index',String(t.number)));info.append(node('div','task-name',t.title),node('div','task-meta',[t.time||'Any time',t.status==='done'?'Collected':t.status==='missed'?'Completed · both catches missed':t.status==='ready'?'Ready to collect':'To do'].join(' · ')));row.append(info);if(t.status==='open'){actions.append(button('Edit','',()=>{editing=t.id;renderPanel('tasks');}));const del=button('×','',()=>{if(window.confirm(`Delete "${t.title}"?`)){C.remove(state,t.id);save();render();renderPanel('tasks');}});del.setAttribute('aria-label','Delete '+t.title);actions.append(del);}if(t.date===today&&(t.status==='open'||t.status==='ready')){const play=button('Go','',()=>{panel.close();const active=activeTasks();skyPage=Math.floor(Math.max(0,active.findIndex(x=>x.id===t.id))/taskSpots.length);renderSprites();const b=[...sprites.children].find(e=>e.dataset.task===t.id);b?.click();});play.setAttribute('aria-label','Open task '+t.number);actions.append(play);}row.append(actions);list.append(row);}}
  function renderSound(body){const row=node('div','setting-row'),toggle=button(state.sound?'On':'Off','toggle',()=>{state.sound=!state.sound;save();syncWind();if(state.sound)sound();render();renderPanel('sound');});toggle.setAttribute('aria-pressed',String(state.sound));row.append(node('span','','Wind and collection sounds'),toggle);body.append(row);}
  function renderTheme(body){const grid=node('div','theme-options');for(const t of ['day','night']){const b=button('',`theme-card${state.theme===t?' selected':''}`,()=>{state.theme=t;save();render();renderPanel('theme');});b.setAttribute('aria-pressed',String(state.theme===t));b.append(node('span',`theme-swatch ${t==='day'?'sun-swatch':'night-swatch'}`,t==='day'?'☀':'✦'),node('span','',t==='day'?'Day':'Night'));grid.append(b);}body.append(grid);}
  function stat(label,value){const e=node('div','stat');e.append(node('strong','',String(value)),node('small','',label));return e;}
  function renderCollection(body){const counts=C.counts(state),stats=node('div','stats');stats.append(stat('Flowers',counts.flower),stat('Stars',counts.star),stat('Perfect days',counts.flower+counts.star));body.append(stats);const tabs=node('div','collection-tabs');for(const type of ['flower','star']){const b=button(type==='flower'?'Garden':'Night sky','secondary',()=>{collectionType=type;renderPanel('collection');});b.setAttribute('aria-pressed',String(collectionType===type));tabs.append(b);}body.append(tabs);const scene=node('div',`collection-scene ${collectionType==='star'?'night':''}`),entries=Object.values(state.rewards).filter(r=>r.type===collectionType).sort((a,b)=>a.date.localeCompare(b.date));if(!entries.length)scene.append(node('p','empty','Complete all your tasks today to grow your collection.'));entries.forEach((r,i)=>{const img=node('img');img.src=r.type==='star'?A.art.star:spriteSrc(i+1,'day');img.alt=`${r.type} earned ${r.date}`;img.title=r.date;scene.append(img);});body.append(scene);}
  function renderAchievements(body){C.unlock(state,today);save();const groups=C.badgeDefinitions();for(const g of groups){const section=node('section','badge-group');section.append(node('h2','',g.title));const grid=node('div','badge-grid');g.thresholds.forEach((n,i)=>{const unlocked=state.badges[`${g.key}-${n}`],card=node('div',`badge-card${unlocked?'':' locked'}`),art=node('div','badge-art');art.style.backgroundImage=`url("assets/badges/${g.sheet}.png")`;art.style.backgroundPositionX=['7%','50%','93%'][i];art.setAttribute('role','img');art.setAttribute('aria-label',g.label(n)+' badge');card.append(art,node('span','',g.label(n)),node('small','',unlocked?`Earned ${unlocked}`:'Locked'));grid.append(card);});section.append(grid);body.append(section);}}
  function renderHeatmap(body){const open=C.streak(state.visits,today),done=C.streak(Object.keys(state.rewards),today),total=state.tasks.filter(t=>t.status==='done').length;const stats=node('div','stats');stats.append(stat('Tasks collected',total),stat('Opening streak',open.current),stat('Perfect day streak',done.current));body.append(stats,node('p','form-note',`Longest opening streak: ${open.longest} days · Longest perfect streak: ${done.longest} days`));const scroller=node('div','heat-scroll'),grid=node('div','heat-grid'),detail=node('p','heat-detail','Choose a day to see its activity.');let start=C.shiftDate(today,-364);const weekDay=new Date(start+'T12:00').getDay();start=C.shiftDate(start,-weekDay);for(let i=0;i<371;i++){const date=C.shiftDate(start,i),s=C.stats(state,date),future=date>today;const b=button('','heat-cell',()=>detail.textContent=`${date}: ${s.done} of ${s.total} tasks collected${state.rewards[date]?' · Daily reward earned':''}`);b.dataset.level=String(Math.min(4,s.done));b.title=`${date}: ${s.done} completed`;b.setAttribute('aria-label',b.title);if(future){b.disabled=true;b.style.visibility='hidden';}grid.append(b);}scroller.append(grid);body.append(scroller);const legend=node('div','heat-legend');legend.append(node('span','','Less'));for(let i=0;i<5;i++){const cell=node('i','heat-cell');cell.dataset.level=String(i);legend.append(cell);}legend.append(node('span','','More'));body.append(legend,detail);}
  function renderFriends(body){const profile=node('div','friend-profile'),im=node('img');im.src='assets/logo.png';im.alt='';const label=node('label','','Your display name'),input=node('input');input.maxLength=40;input.value=state.profile;input.placeholder='Name';input.addEventListener('change',()=>{state.profile=input.value.trim();save();});label.append(input);profile.append(im,label);body.append(profile);const note=node('div','friends-notice');note.append(node('strong','','Online friends are not connected'),node('p','','Your local profile is saved. Username search, friend requests and shared collections require an authenticated server. No requests are sent from this offline version.'));body.append(note);}
  function reminders(){updateDate();const now=Date.now();for(const t of state.tasks){if(t.status!=='open'||!t.time||t.reminder===''||state.reminded[t.id])continue;const at=new Date(t.date+'T'+t.time).getTime()-Number(t.reminder)*60000;if(now>=at&&now-at<3600000){state.reminded[t.id]=true;save();sound();toast(`Reminder: ${t.title}`);}}}
  window.addEventListener('resize',()=>{A.renderSky(sky,state.theme);setMascot(mascotX);});
  window.addEventListener('pailo-art-ready',()=>{
    A.renderSky(sky,state.theme);
    A.collection(collectionIcon,state.theme);
  });
  markVisit();renderMascot();render();setInterval(reminders,15000);reminders();
})();


