/* Pailo's pure state and reward rules. */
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
function normalize(data){const s=blank();if(!data||typeof data!=='object')return s;return {...s,...data,tasks:Array.isArray(data.tasks)?data.tasks:[],visits:Array.isArray(data.visits)?data.visits:[],rewards:data.rewards||{},badges:data.badges||{},nextNumbers:data.nextNumbers||{},reminded:data.reminded||{},mascot:normalizeMascot(data.mascot)};}
function taskDate(s,date){return s.tasks.filter(t=>t.date===date).sort((a,b)=>a.number-b.number);}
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
function rewardDay(s,date,theme=s.theme){const day=stats(s,date);if(day.total>0&&day.done===day.total&&!s.rewards[date]){const reward={date,type:theme==='night'?'star':'flower',earnedAt:new Date().toISOString()};s.rewards[date]=reward;return reward;}return null;}
function collect(s,id,today=dateKey()){const t=s.tasks.find(t=>t.id===id);if(!t||t.status!=='ready')return null;t.status='done';t.completedAt=new Date().toISOString();return {task:t,reward:t.date===today?rewardDay(s,today):null};}
function remove(s,id){const index=s.tasks.findIndex(t=>t.id===id&&t.status==='open');if(index<0)return false;s.tasks.splice(index,1);return true;}
function recordVisit(s,date=dateKey()){if(!s.visits.includes(date))s.visits.push(date);}
function streak(keys,today=dateKey()){const set=new Set(keys);let cursor=set.has(today)?today:shiftDate(today,-1),current=0;while(set.has(cursor)){current++;cursor=shiftDate(cursor,-1);}let longest=0,run=0,prior='';for(const key of [...set].sort()){run=prior&&shiftDate(prior,1)===key?run+1:1;longest=Math.max(longest,run);prior=key;}return {current,longest};}
function counts(s){const values=Object.values(s.rewards);return {flower:values.filter(r=>r.type==='flower').length,star:values.filter(r=>r.type==='star').length};}
function badgeDefinitions(){return [{key:'star',title:'Stars collected',sheet:'stars',thresholds:[100,200,300],label:n=>`${n} stars`},{key:'flower',title:'Flowers planted',sheet:'flowers',thresholds:[100,200,300],label:n=>`${n} flowers`},{key:'open',title:'Opening streak',sheet:'opening',thresholds:[3,7,21],label:n=>`${n} day streak`},{key:'done',title:'All tasks complete',sheet:'completion',thresholds:[7,21,35],label:n=>`${n} days all done`}];}
function unlock(s,today=dateKey()){const c=counts(s),values={...c,open:streak(s.visits,today).longest,done:streak(Object.keys(s.rewards),today).longest};const added=[];for(const g of badgeDefinitions())for(const n of g.thresholds){const id=`${g.key}-${n}`;if(values[g.key]>=n&&!s.badges[id]){s.badges[id]=today;added.push(g.label(n));}}return added;}
export {dateKey,shiftDate,blank,normalize,mascotTypes,mascotNameLimit,normalizeMascot,taskDate,addTask,editTask,stats,confirm,catchLimit,missCatch,collect,rewardDay,remove,recordVisit,streak,counts,badgeDefinitions,unlock};
