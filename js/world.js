/* Pixel-art sky and sprite extraction from the supplied Figma export. */
(function(){
  'use strict';
  const flowerNames=['sunflower','rose','tulip','lily','daisy','lavender','cornflower','poppy','daffodil','violet'];
  const art={
    flowers:flowerNames.map(name=>`assets/world/flowers/${name}.png`),
    star:'assets/world/sprites/star.png',
    mascot:'assets/world/sprites/mascot.png',
    cloud:null,sun:null,starImage:null
  };
  const cvs=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
  function star(){const c=cvs(32,32),g=c.getContext('2d');const poly=(pts,fill)=>{g.fillStyle=fill;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();};poly([[16,0],[20,11],[31,12],[22,19],[25,30],[16,23],[7,30],[10,19],[1,12],[12,11]],'#b0c8e6');poly([[16,0],[16,16],[1,12],[12,11]],'#f8ffff');poly([[31,12],[16,16],[20,11]],'#f8ffff');poly([[16,16],[25,30],[16,23],[7,30]],'#8ba3c7');poly([[16,0],[20,11],[16,16]],'#dceafd');poly([[16,16],[25,30],[22,19],[31,12]],'#91aac9');poly([[16,16],[7,30],[10,19],[1,12]],'#d9e7f5');return c;}
  function cloud(){const c=cvs(110,45),g=c.getContext('2d');const shape=[[2,29],[8,29],[8,22],[18,22],[18,17],[28,17],[28,10],[38,10],[38,4],[53,4],[53,1],[67,1],[67,7],[79,7],[79,13],[90,13],[90,19],[100,19],[100,25],[108,25],[108,34],[99,34],[99,39],[88,39],[88,43],[73,43],[73,39],[57,39],[57,45],[43,45],[43,40],[29,40],[29,37],[15,37],[15,34],[2,34]];const path=(points,fill)=>{g.fillStyle=fill;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();};path(shape,'#5e97b5');g.save();g.clip();g.fillStyle='#e9faff';g.fillRect(8,5,98,25);g.fillStyle='#b3e1f0';g.fillRect(9,18,89,13);g.fillRect(39,10,35,11);g.fillStyle='#8bc5e0';g.fillRect(15,30,88,8);g.fillRect(27,24,41,7);g.fillRect(73,20,22,12);g.fillStyle='#d8f5ff';g.fillRect(30,13,30,7);g.fillRect(53,7,18,7);g.restore();return c;}
  function loadArt(src,onLoad){
    const image=new Image();
    image.onload=()=>{
      onLoad(image);
      window.dispatchEvent(new Event('pailo-art-ready'));
    };
    image.src=src;
  }
  art.cloud=cloud();
  for(const [key,file] of Object.entries({cloud:'cloud',sun:'sun',starImage:'star'})){
    loadArt(`assets/world/sprites/${file}.png`,image=>{art[key]=image;});
  }
  const gardenFlowers=[];
  for(const [index,name] of ['cornflower','sunflower','poppy','violet','tulip'].entries()){
    loadArt(`assets/world/flowers/${name}.png`,image=>{gardenFlowers[index]=image;});
  }
  function renderSky(canvas,theme){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;const scale=Math.max(2,Math.floor(w/420));canvas.width=Math.ceil(w/scale);canvas.height=Math.ceil(h/scale);const g=canvas.getContext('2d'),W=canvas.width,H=canvas.height;g.imageSmoothingEnabled=false;const night=theme==='night';const grad=g.createLinearGradient(0,0,0,H);grad.addColorStop(0,night?'#17205b':'#dff7fb');grad.addColorStop(1,night?'#2056a5':'#e4f9fc');g.fillStyle=grad;g.fillRect(0,0,W,H);let seed=77;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};if(night){for(let i=0;i<Math.floor(W*H/270);i++){let x=Math.floor(rnd()*W),y=Math.floor(rnd()*H),s=rnd()>.92?2:1;g.fillStyle=['#5277b7','#83abd8','#b5ddf3','#dff6ff'][Math.floor(rnd()*4)];g.fillRect(x,y,s,s);if(s===2){g.fillRect(x-1,y+1,4,1);g.fillRect(x+1,y-1,1,4);}}const nightCloud=cvs(110,45),cg=nightCloud.getContext('2d');cg.drawImage(art.cloud,0,0,110,45);cg.globalCompositeOperation='source-atop';cg.fillStyle='#274eaa99';cg.fillRect(0,0,110,45);[[.04,.67,.44],[.72,.51,.35],[.73,.88,.22],[-.16,.72,.45]].forEach(([x,y,s])=>g.drawImage(nightCloud,Math.floor(W*x),Math.floor(H*y),Math.floor(W*s),Math.floor(W*s*.37)));}else{const draw=(x,y,s)=>g.drawImage(art.cloud,Math.floor(W*x),Math.floor(H*y),Math.floor(W*s),Math.floor(W*s*.38));draw(.018,.018,.24);draw(.65,.085,.24);const sunW=Math.round(Math.min(75,Math.max(26,W*.13),H*.18));if(art.sun)g.drawImage(art.sun,Math.floor(W*.76-sunW/2),Math.floor(H*.11),sunW,sunW);draw(.36,.32,.24);}}
  function collection(canvas,theme){
    const g=canvas.getContext('2d'),W=canvas.width,H=canvas.height;
    g.clearRect(0,0,W,H);
    g.imageSmoothingEnabled=false;
    if(theme==='day'){
      g.fillStyle='#bfe58a';
      g.beginPath();
      g.ellipse(72,76,62,15,0,0,Math.PI*2);
      g.fill();
      gardenFlowers.forEach((image,index)=>{
        const height=index%2?52:60;
        const width=height*image.width/image.height;
        g.drawImage(image,28+index*22-width/2,77-height,width,height);
      });
    }else{
      g.drawImage(art.cloud,5,34,139,53);
      [[48,25],[76,9],[99,32],[73,43]].forEach(([x,y])=>g.drawImage(art.starImage||star(),x,y,36,36));
    }
  }
  window.PailoArt={art,renderSky,collection};
})();


