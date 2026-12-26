/* Hanairo's pure state and reward rules. */
const dateKey=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
function shiftDate(key,delta){const [y,m,d]=key.split('-').map(Number);return dateKey(new Date(y,m-1,d+delta,12));}
const mascotTypes=['bunny','dog','cat','panda'];
const mascotNameLimit=30;
function blank(){return {version:1,theme:'day',sound:true,tasks:[],visits:[],rewards:{},badges:{},nextNumbers:{},profile:'',reminded:{},mascot:{type:'bunny',name:''}};}
function normalizeMascot(mascot){
  return {
    type:mascotTypes.includes(mascot?.type)?mascot.type:'bunny',
    name:typeof mascot?.name==='string'?mascot.name.trim().slice(0,mascotNameLimit):''
  };
}
const rewardKey=(date,type)=>`${date}:${type}`;
function normalizeRewards(rewards){
  const ledger={};
  for(const reward of Object.values(rewards||{})){
    if(reward?.date&&(reward.type==='flower'||reward.type==='star')){
      ledger[rewardKey(reward.date,reward.type)]=reward;
    }
  }
  return ledger;
}
function normalize(data){const s=blank();if(!data||typeof data!=='object')return s;return {...s,...data,tasks:Array.isArray(data.tasks)?data.tasks:[],visits:Array.isArray(data.visits)?data.visits:[],rewards:normalizeRewards(data.rewards),badges:data.badges||{},nextNumbers:data.nextNumbers||{},reminded:data.reminded||{},mascot:normalizeMascot(data.mascot)};}
function taskDate(s,date){return s.tasks.filter(t=>t.date===date).sort((a,b)=>a.number-b.number);}
function taskListExpiresAt(task){
  if(task.status!=='done'&&task.status!=='missed')return null;
  const completedAt=Date.parse(task.completedAt);
  return Number.isFinite(completedAt)?completedAt+24*60*60*1000:null;
}
function addTask(s,fields){const date=fields.date;const number=Math.max(s.nextNumbers[date]||0,...taskDate(s,date).map(t=>t.number),0)+1;s.nextNumbers[date]=number;const id=globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;const task={id,number,title:fields.title.trim(),date,time:fields.time||'',reminder:fields.reminder??'',status:'open',createdAt:new Date().toISOString()};if(!task.title)throw new Error('Add a title.');s.tasks.push(task);return task;}
function editTask(s,id,fields){const t=s.tasks.find(t=>t.id===id);if(!t||t.status!=='open')return false;if(fields.date!==t.date){t.number=Math.max(s.nextNumbers[fields.date]||0,...taskDate(s,fields.date).map(x=>x.number),0)+1;s.nextNumbers[fields.date]=t.number;}Object.assign(t,{title:fields.title.trim(),date:fields.date,time:fields.time||'',reminder:fields.reminder??''});delete s.reminded[id];return true;}
function stats(s,date){
  const tasks=taskDate(s,date);
  const done=tasks.filter(t=>t.status==='done').length;
  const missed=tasks.filter(t=>t.status==='missed').length;
  return {total:tasks.length,done,completed:done+missed};
}
function confirm(s,id){const t=s.tasks.find(t=>t.id===id);if(!t||t.status!=='open')return false;t.status='ready';return true;}
const catchLimit=2;
function missCatch(s,id){
  const task=s.tasks.find(t=>t.id===id);
  if(!task||task.status!=='ready')return false;
  task.catchMisses=(task.catchMisses||0)+1;
  if(task.catchMisses<catchLimit)return true;
  task.status='missed';
  task.completedAt=new Date().toISOString();
  return false;
}
function hasDailyReward(s,date){return Boolean(s.rewards[rewardKey(date,'flower')]||s.rewards[rewardKey(date,'star')]);}
function rewardDates(s){return Object.values(s.rewards).map(reward=>reward.date);}
function rewardDay(s,date,theme=s.theme){
  const type=theme==='night'?'star':'flower';
  const key=rewardKey(date,type);
  if(s.rewards[key])return null;
  const tasks=taskDate(s,date);
  if(!tasks.some(task=>task.caughtAs===type)||!tasks.every(task=>task.status==='done'))return null;
  const reward={date,type,earnedAt:new Date().toISOString()};
  s.rewards[key]=reward;
  return reward;
}
function collect(s,id,today=dateKey(),{awardReward=true}={}){
  const task=s.tasks.find(task=>task.id===id);
  if(!task||task.status!=='ready')return null;
  task.status='done';
  task.completedAt=new Date().toISOString();
  task.caughtAs=s.theme==='night'?'star':'flower';
  return {task,reward:awardReward&&task.date===today?rewardDay(s,today):null};
}
function remove(s,id){const index=s.tasks.findIndex(t=>t.id===id&&t.status==='open');if(index<0)return false;s.tasks.splice(index,1);return true;}
function recordVisit(s,date=dateKey()){if(!s.visits.includes(date))s.visits.push(date);}
function streak(keys,today=dateKey()){const set=new Set(keys);let cursor=set.has(today)?today:shiftDate(today,-1),current=0;while(set.has(cursor)){current++;cursor=shiftDate(cursor,-1);}let longest=0,run=0,prior='';for(const key of [...set].sort()){run=prior&&shiftDate(prior,1)===key?run+1:1;longest=Math.max(longest,run);prior=key;}return {current,longest};}
function counts(s){const values=Object.values(s.rewards);return {flower:values.filter(r=>r.type==='flower').length,star:values.filter(r=>r.type==='star').length};}
function badgeDefinitions(theme='day'){
  const night=theme==='night';
  return [
    {key:'collection',title:night?'Stars collected':'Flowers planted',sheet:night?'stars':'flowers',thresholds:[100,200,300],label:n=>`${n} ${night?'stars':'flowers'}`},
    {key:'open',title:'Opening streak',sheet:'opening',thresholds:[3,7,21],label:n=>`${n} day streak`},
    {key:'done',title:'All tasks complete',sheet:'completion',thresholds:[7,21,35],label:n=>`${n} days all done`}
  ];
}
function unlock(s,today=dateKey()){
  const {flower,star}=counts(s);
  const values={collection:flower+star,open:streak(s.visits,today).longest,done:streak(rewardDates(s),today).longest};
  const added=[];
  for(const group of badgeDefinitions(s.theme))for(const threshold of group.thresholds){
    const id=`${group.key}-${threshold}`;
    if(s.badges[id])continue;
    if(group.key==='collection'){
      const [earned]=[s.badges[`flower-${threshold}`],s.badges[`star-${threshold}`]].filter(Boolean).sort();
      if(earned){s.badges[id]=earned;continue;}
    }
    if(values[group.key]>=threshold){s.badges[id]=today;added.push(group.label(threshold));}
  }
  return added;
}
export {dateKey,shiftDate,blank,normalize,normalizeRewards,mascotTypes,mascotNameLimit,normalizeMascot,taskDate,taskListExpiresAt,addTask,editTask,stats,confirm,catchLimit,missCatch,collect,rewardDay,hasDailyReward,rewardDates,remove,recordVisit,streak,counts,badgeDefinitions,unlock};
