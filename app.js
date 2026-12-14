"use strict";
const main=document.querySelector("main");
const modal=document.querySelector("dialog");
const names=Object.keys(records);
const researchers = names.filter(name => records[name][0] === "研究人员");
const researchDirections = [...new Set(researchers.map(name => records[name][4]))];
// Domestic affiliations use city labels on cards. Overseas affiliations currently use country labels.
const domesticCities = new Set(["合肥","上海","成都","北京","武汉","杭州","广州","沈阳","洛阳","西安","南昌","廊坊","威海"]);
const compareNames = new Intl.Collator("zh-CN-u-co-pinyin").compare;

function titleOrder(role) {
  if (role.includes("院士")) return 0;
  if (/讲席教授|杰出教授/.test(role)) return 1;
  if (/副教授|副研究员/.test(role)) return 3;
  if (/教授|研究员/.test(role)) return 2;
  return 4; // Industrial and project roles do not have an academic grade.
}

function homeCountryGroups() {
  const groups = new Map();
  for (const name of researchers) {
    const [, , location, , route] = records[name];
    const country = domesticCities.has(location) ? "中国" : location;
    if (!groups.has(country)) groups.set(country, {country, people: [], counts: new Map()});
    const group = groups.get(country);
    group.people.push(name);
    group.counts.set(route, (group.counts.get(route) || 0) + 1);
  }
  for (const {people, counts} of groups.values()) {
    people.sort((a, b) => {
      const [, , , roleA, routeA] = records[a];
      const [, , , roleB, routeB] = records[b];
      return counts.get(routeB) - counts.get(routeA) || compareNames(routeA, routeB)
        || titleOrder(roleA) - titleOrder(roleB) || compareNames(a, b);
    });
  }
  return [...groups.values()].sort((a, b) =>
    Number(b.country === "中国") - Number(a.country === "中国")
    || b.people.length - a.people.length || compareNames(a.country, b.country));
}
const homeGroups = homeCountryGroups();
const searchKey = text => text.normalize("NFKC").toLowerCase().replace(/[\s·‐‑–—-]/g, "");
const aliases = [
  ["中国科学院等离子体物理研究所","中科院等离子体所","中科院等离子体物理研究所","合肥物质院等离子体所","合肥所","ASIPP","合肥物质院"],
  ["核能安全技术研究所","核能安全所","合肥物质院","INEST"],
  ["中国科学院金属研究所","中科院金属所","沈阳金属所"],
  ["中国科学院上海光学精密机械研究所","上海光机所"],
  ["中国科学院","中科院"],
  ["中国科学技术大学","中国科大","中科大","USTC"],
  ["核工业西南物理研究院","中核集团","西南物理研究院","西南所","SWIP"],
  ["北京大学","北大","PKU"],["上海交通大学","上海交大","上交大","SJTU"],
  ["西南交通大学","西南交大","SWJTU"],["华中科技大学","华中科大","华科","HUST"],
  ["普林斯顿等离子体物理实验室","PPPL"],["麻省理工学院","MIT"],
  ["马克斯·普朗克等离子体物理研究所","马普等离子体物理研究所","马克斯普朗克等离子体物理研究所"],
  ["东方超环","EAST","人造太阳","全超导托卡马克核聚变实验装置"],
  ["中国环流三号","HL-3","中国环流3号","人造太阳"],["科大一环","KTX"],
  ["中国聚变工程实验堆","CFETR"],["国际热核聚变实验堆","ITER"],
  ["聚变堆主机关键系统综合研究设施","CRAFT"],
  ["场反位形","场反位型","FRC","Field Reversed Configuration"],
  ["托卡马克","托卡马克装置","Tokamak"],["球形托卡马克","Spherical Tokamak","球形托卡马克装置"],
  ["仿星器","Stellarator"],["惯性约束","激光聚变","ICF"],["反场箍缩","RFP"],
  ["磁镜","Magnetic mirror"],["TAE Technologies","TAE","Tri Alpha Energy"]
].map(group => group.map(searchKey));
const technicalTerms = new Set(aliases.flat());

function searchable(fields) {
  const values = fields.map(searchKey);
  // Expand from original fields only, so an alias never propagates to another institution.
  const extra = aliases.filter(group => group.some(alias => values.some(value => value.includes(alias))));
  return [...values, ...extra.flat()];
}

const searchIndex = new Map(names.map(name => {
  const [,org,city,role,route,summary] = records[name];
  const fields = [name,org,city,role,route,summary];
  if (domesticCities.has(city)) fields.push("中国");
  const direct = searchable(fields);
  const finance = (financing[name] || []).flatMap(event => event.slice(0,3).map(searchKey));
  const related = [];
  for (const [a,b,label,,fact] of links) {
    if (a!==name && b!==name) continue;
    const other = a===name ? b : a;
    related.push({other, label, terms:searchable([other,label,fact])});
  }
  return [name,{direct,finance,related}];
}));
const escapeHTML=value=>String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const url=(page,value="")=>"#/"+page+(value?"/"+encodeURIComponent(value):"");
const recordURL=name=>url("record",name);
const ref=id=>'<a target="_blank" rel="noopener noreferrer" href="'+escapeHTML(sources[id][1])+'">'+sources[id][0]+'</a>';
const refs=ids=>'<ul class="sources">'+ids.map(id=>'<li>'+ref(id)+'</li>').join("")+'</ul>';
const crumb=()=>'<div class="breadcrumb"><a href="#/">首页</a>　/　<a href="#/browse">资料目录</a></div>';
function tag(route){
 return '<span class="tag" data-route="'+escapeHTML(route)+'">'+escapeHTML(route)+'</span>';
}
function card(name,match){
 const [type,org,city,role,route]=records[name];
 const context = match ? '<p class="match">'+match.other+' · '+match.label+'</p>' : '';
 return '<a class="card" href="'+recordURL(name)+'"><div class="topline">'+tag(route)+'<small>'+city+'</small></div><h3>'+name+'</h3><p>'+org+'</p><small class="minor">'+(type==="研究人员"?role:type)+'</small>'+context+'</a>';
}
function searchBox(value=""){
 return '<form class="search" role="search"><input type="search" name="q" aria-label="搜索资料" placeholder="搜姓名、机构、装置或路线" value="'+escapeHTML(value)+'"><button>搜索</button></form>';
}

let stopHero;
function heroArt(canvas) {
  if (!canvas.getContext("2d")) return;
  const tau = 2*Math.PI;
  const {sin,cos}=Math;
  function path(ctx,point,steps,color,width=1,start=0,end=tau) {
    ctx.beginPath();
    for(let i=0;i<=steps;i++){
      const [x,y]=point(start+(end-start)*i/steps);
      ctx.lineTo(x,y);
    }
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.stroke();
  }
  function halo(ctx,x,y,radius,color) {
    const gradient=ctx.createRadialGradient(x,y,0,x,y,radius);
    gradient.addColorStop(0,color);
    gradient.addColorStop(1,"rgba(0,0,0,0)");
    ctx.fillStyle=gradient;
    ctx.fillRect(x-radius,y-radius,2*radius,2*radius);
  }
  const tilt=-.105;
  const radius=148;
  function torus(u,v,r=51) {
    const a=radius+r*cos(v);
    return [a*cos(u),a*sin(u)*.435-r*sin(v)*.9];
  }
  function mesh(ctx){
    for(let i=0;i<48;i++){
      const angle=tau*i/48;
      const opacity=.325+.11*sin(angle);
      path(ctx,v=>torus(angle,v),60,"rgba(153,225,201,"+opacity+")",.94);
    }
    for(let i=0;i<12;i++){
      path(ctx,u=>torus(u,i*tau/12),154,"#8cdcca55",.85);
    }
  }
  // Keep the grid and the spiral in the same projection. The ribbon runs just inside the mesh.
  function makeOrbit(phase=0, radius=47) {
    const points=[];
    let length=0;
    const full=new Path2D();
    const back=new Path2D(), front=new Path2D();
    for(let i=0;i<=640;i++){
      const u=tau*i/640;
      const v=4*u+.68+phase;
      const [x,y]=torus(u,v,radius);
      const facing=.9*sin(u)*cos(v)+.435*sin(v);
      const prev=points[i-1];
      if(prev){
        const side=facing>0 ? front : back;
        side.moveTo(prev.x,prev.y);
        side.lineTo(x,y);
        length+=Math.hypot(x-prev.x,y-prev.y);
      }
      full.lineTo(x,y);
      points.push({x,y,length,facing});
    }
    function at(distance) {
      distance=((distance%length)+length)%length;
      let lo=0,hi=points.length-1;
      while(hi-lo>1){
        const mid=(lo+hi)>>1;
        if(points[mid].length<distance)lo=mid;
        else hi=mid;
      }
      const a=points[lo], b=points[hi];
      const p=(distance-a.length)/(b.length-a.length);
      return {x:a.x+(b.x-a.x)*p,y:a.y+(b.y-a.y)*p,facing:a.facing+(b.facing-a.facing)*p};
    }
    return {full,front,back,length,at};
  }
  function stroke(ctx,curve,color,width){
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.stroke(curve);
  }
  function ribbonGlow(ctx,orbit){
    for(let width=48;width>=4;width--){
      const opacity=.127*Math.exp(-(width-4)/9);
      ctx.globalAlpha=opacity;
      stroke(ctx,orbit.full,"#ff7419",width);
      ctx.globalAlpha=opacity*.65;
      stroke(ctx,orbit.front,"#ff962f",width);
    }
    ctx.globalAlpha=1;
  }
  function movingLight(ctx,orbit,strands,t,gain){
    const distance=(t/11+.31)*orbit.length;
    const head=orbit.at(distance);
    ctx.globalCompositeOperation="lighter";
    // Short filaments travel around a common path with slightly different phases.
    for(const [i,strand] of strands.entries()){
      const segment=32+19*(i%4);
      ctx.setLineDash([segment,strand.length/3-segment]);
      ctx.lineDashOffset=-(distance*(.86+i*.032)+i*211);
      ctx.globalAlpha=(.16+.45*gain)*(.82+.18*sin(t+i));
      stroke(ctx,strand.full,i%2?"#ffa348":"#ffd27e",.93);
    }
    ctx.setLineDash([]);
    const bright=.76+.24*head.facing;
    const tail=new Path2D();
    for(let i=36;i>=0;i--){
      const point=orbit.at(distance-3*i);
      tail.lineTo(point.x,point.y);
    }
    ctx.globalAlpha=(.22+.45*gain)*bright;
    stroke(ctx,tail,"#ff9329",4.1);
    for(let i=19;i>=0;i--){
      const point=orbit.at(distance-3*i);
      ctx.globalAlpha=bright*gain*(1-i/20)**2;
      halo(ctx,point.x,point.y,11,"#fb8a21b0");
    }
    ctx.globalAlpha=bright;
    halo(ctx,head.x,head.y,15,"#ff9235f5");
    halo(ctx,head.x,head.y,5.6,"#fff0a9");
    ctx.fillStyle="#fff9d8";
    ctx.beginPath();ctx.arc(head.x,head.y,2.1,0,tau);ctx.fill();
  }
  const orbit=makeOrbit();
  const strands=Array.from({length:7},(_,i)=>makeOrbit((i-3)*.031,47+3.35*sin(i*2.4)));
  function renderScene(target) {
    const box=target.getBoundingClientRect();
    const density=Math.min(Math.max(devicePixelRatio||1,1.5),2);
    target.width=Math.round(box.width*density);
    target.height=Math.round(box.height*density);
    const ctx=target.getContext("2d");
    const scale=Math.min(target.width/450,target.height/276);
    function setup(c) {
      c.translate(target.width/2,target.height/2);
      c.scale(scale,scale);
      c.rotate(tilt);
      c.lineCap="round";c.lineJoin="round";
    }
    function layer(draw){
      const buffer=document.createElement("canvas");
      buffer.width=target.width;buffer.height=target.height;
      const c=buffer.getContext("2d");
      setup(c);draw(c);
      return buffer;
    }
    const grid=layer(mesh);
    const beam=layer(c=>ribbonGlow(c,orbit));
    const line=layer(c=>{
      stroke(c,orbit.full,"#ee9238",2.65);
      stroke(c,orbit.full,"#ffce7b",.85);
    });
    const near=layer(c=>{
      stroke(c,orbit.front,"#ffa13a",3.6);
      stroke(c,orbit.front,"#ffdf91",1.75);
      stroke(c,orbit.front,"#fff6c1",.68);
    });
    return t=>{
      const gain=.78;
      ctx.clearRect(0,0,target.width,target.height);
      ctx.save();
      ctx.translate(target.width/2,target.height/2);
      ctx.rotate(.038*sin(t*tau/22));
      ctx.translate(-target.width/2,-target.height/2);
      ctx.globalCompositeOperation="lighter";
      ctx.globalAlpha=gain*(.94+.06*sin(t*tau/5.5));
      ctx.drawImage(beam,0,0);
      ctx.globalCompositeOperation="source-over";
      ctx.globalAlpha=.68;
      ctx.drawImage(line,0,0);
      ctx.globalAlpha=1;
      ctx.drawImage(grid,0,0);
      ctx.drawImage(near,0,0);
      setup(ctx);
      movingLight(ctx,orbit,strands,t,gain);
      ctx.restore();
    };
  }

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let elapsed = 0, previous = 0, frame = 0, visible = false;
  let draw;
  function resize() {
    if (!canvas.isConnected || !canvas.clientWidth) return;
    draw = renderScene(canvas);
    draw(elapsed);
  }
  function animate(now) {
    const delta = now - previous;
    if (delta >= 1000 / 24) {
      elapsed += Math.min(delta,100) / 1000;
      previous = now;
      draw(elapsed);
    }
    frame = requestAnimationFrame(animate);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden && !reduced.matches && canvas.isConnected && draw) {
      previous = performance.now();
      frame = requestAnimationFrame(animate);
    }
  }
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  const dimensions = new ResizeObserver(() => {
    if (!draw || canvas.clientWidth !== width || canvas.clientHeight !== height) {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      resize();
      sync();
    }
  });
  let width = canvas.clientWidth, height = canvas.clientHeight;
  resize();
  dimensions.observe(canvas);
  viewport.observe(canvas);
  document.addEventListener("visibilitychange",sync);
  reduced.addEventListener("change",sync);
  return () => {
    cancelAnimationFrame(frame);
    dimensions.disconnect();
    viewport.disconnect();
    document.removeEventListener("visibilitychange",sync);
    reduced.removeEventListener("change",sync);
  };
}
function home(selected=""){
 const directions = [...researchDirections].sort((a,b) => researchers.filter(n=>records[n][4]===b).length - researchers.filter(n=>records[n][4]===a).length);
 const filters = ["",...directions].map(route =>
   '<a href="'+(route ? url("people",route) : "#/")+'" data-route="'+route+'"'+(selected===route?' aria-current="true"':'')+'>'+(route || "全部")+'</a>'
 ).join("");
 const groups = homeGroups.map(({country,people}) => {
   const visible = people.filter(name => !selected || records[name][4]===selected);
   if (!visible.length) return "";
   return '<section class="country-group"><h3>'+country+' <small>'+visible.length+' 位</small></h3><div class="grid">'+visible.map(name=>card(name)).join("")+'</div></section>';
 });
 main.innerHTML='<section class="hero"><canvas aria-hidden="true"></canvas><div class="edition">'+edition.month+'　/　公开研究资料</div><h1>核聚变科学家知识库</h1><p>从一位研究者出发，查阅实验装置、合作成果与技术路线。</p>'+searchBox()+'</section>'+
 '<div class="sectionhead"><h2>研究人员</h2><a href="#/browse">全部目录 →</a></div>'+
 '<div class="directions" aria-label="按研究方向筛选">'+filters+'</div>'+groups.join("")+
 '<div class="sectionhead"><h2>按研究方向浏览</h2></div><section class="paper">'+researchDirections.map(r=>'<a class="listlink" href="'+url("route",r)+'">'+r+'</a>').join("")+'</section>';
 stopHero = heroArt(main.querySelector(".hero canvas"));
}
function options(arr,all){return '<option value="">'+all+'</option>'+arr.map(x=>'<option>'+x+'</option>').join("")}
function browse(page,query){
 const route=page==="route"?query:"",term=page==="search"?query:"";
 main.innerHTML=crumb()+'<section class="paper"><div class="minor">研究索引</div><h1 class="title">'+(route?escapeHTML(route):"资料目录")+'</h1>'+(route?'<p>'+escapeHTML(routes[route]||"")+'</p>':'')+searchBox(term)+'<div class="tools">'+
 [["type","类型",[...new Set(names.map(n=>records[n][0]))]],["route","方向",Object.keys(routes)],["city","城市或国家",[...new Set(names.map(n=>records[n][2]))]]].map(([id,label,arr])=>'<label>'+label+' <select id="'+id+'">'+options(arr,"全部")+'</select></label>').join("")+'</div></section><div class="sectionhead"><h2 id="count"></h2><a href="#/browse" id="reset">重置筛选</a></div><div class="grid" id="results"></div>';
 const input=main.querySelector("input"),selectors=Array.from(main.querySelectorAll("select"));
 selectors[1].value=route;
 function filter(){
 const [type,r,city]=selectors.map(el=>el.value);
 const term=searchKey(input.value);
 const direct=[], related=[];
 for (const name of names) {
   const [kind,,location,,direction]=records[name];
   if ((type && type!==kind) || (r && r!==direction) || (city && city!==location)) continue;
   const index=searchIndex.get(name);
   // A device acronym can also occur in an investor name (EAST and East X Ventures).
   const financeMatch = !technicalTerms.has(term) && index.finance.some(value=>value.includes(term));
   if (index.direct.some(value=>value.includes(term)) || financeMatch) {
     direct.push(card(name));
   } else {
     const match=index.related.find(item=>item.terms.some(value=>value.includes(term)));
     if (match) related.push(card(name,match));
   }
 }
 const count=direct.length+related.length;
 document.querySelector("#count").textContent="收录条目 · "+count;
 document.querySelector("#results").innerHTML=count ? direct.join("")+
   (related.length ? '<h3 class="related-heading">关联条目 · '+related.length+'</h3>'+related.join("") : "")
   : '<p class="empty">没有匹配条目，试试其他关键词或重置筛选。</p>';
 }
 input.addEventListener("input",filter);selectors.forEach(el=>el.onchange=filter);
 main.querySelector("#reset").onclick=e=>{if(page==="browse"){e.preventDefault();browse("browse","")}};filter();
}
function connectionList(name) {
 const rows=[];
 links.forEach(([a,b,label],index)=>{
   if (a!==name && b!==name) return;
   const other = name===a ? b : a;
   const hint = financing[other] ? '<small>含融资记录</small>' : '';
   rows.push('<li><a href="'+recordURL(other)+'">'+other+hint+' →</a>'+
     '<button data-edge="'+index+'" aria-label="查看与'+other+'的关系依据">'+label+'</button></li>');
 });
 return rows.length ? '<ul class="connections">'+rows.join("")+'</ul>' : '';
}
function detail(name){
 const [type,org,city,role,route,summary,ids]=records[name];

 const finance=financing[name];
 main.innerHTML=crumb()+'<article class="paper record"><div class="minor">'+type+'　/　'+city+'</div><h1 class="title">'+name+'</h1><div class="meta">'+org+'　·　'+role+'</div><a href="'+url("route",route)+'">'+tag(route)+'</a><p style="margin-top:14px">'+summary+'</p></article>'+
 '<div class="sectionhead"><h2>项目与合作</h2><small>拖动画布 · 点关系看依据</small></div><div id="map-slot"></div>'+connectionList(name)+
 (type==="企业"?'<div class="sectionhead"><h2>公开融资记录</h2></div><section class="paper">'+(finance?finance.map(([date,round,fact,source])=>'<div class="event"><small>'+date+'</small><b>'+round+'</b><p>'+fact+'</p>'+ref(source)+'</div>').join(""):'<p>本版尚未整理这家企业的融资记录。</p>')+'</section>':'')+
 '<div class="sectionhead"><h2>资料出处</h2></div><section class="paper">'+refs(ids)+'</section>';
 showResearchMap(document.querySelector('#map-slot'),name);
}
function updates(){
 main.innerHTML='<div class="breadcrumb"><a href="#/">首页</a>　/　更新记录</div><section class="paper record"><div class="minor">'+edition.month+'</div><h1 class="title">本月更新</h1><p>'+edition.note+'</p><div class="sectionhead"><h2>从这里读起</h2></div>'+edition.entries.map(n=>'<a class="listlink" href="'+recordURL(n)+'">'+n+'　·　'+records[n][4]+'</a>').join("")+'</section>';
}
function render(){
 stopHero?.();
 stopHero = undefined;
 const previousMapTop=document.querySelector(".map-shell")?.getBoundingClientRect().top;
 if(modal.open)modal.close();
 let page="",value="";try{const parts=location.hash.slice(2).split("/");page=parts[0];value=decodeURIComponent(parts[1]||"")}catch{page="missing"}
 const valid=Object.hasOwn(records,value);
 if(!page)home();
 else if(page==="people" && researchDirections.includes(value))home(value);
 else if(page==="browse"||page==="search"||page==="route"&&Object.hasOwn(routes,value))browse(page,value);
 else if(page==="record"&&valid)detail(value);
 else if(page==="updates")updates();
 else main.innerHTML=crumb()+'<h1>未找到该页面</h1><a class="inline" href="#/browse">返回资料目录 →</a>';
 document.title=(page==="record"&&valid?value+" · ":"")+"核聚变科学家知识库";
 document.querySelectorAll("nav a").forEach(a=>a.classList.toggle("on",a.hash===(page==="updates"?"#/updates":page && page!=="people"?"#/browse":"#/")));
 if(page==="record" && valid && previousMapTop !== undefined){
   window.scrollBy(0,document.querySelector(".map-shell").getBoundingClientRect().top-previousMapTop);
 }else window.scrollTo(0,0);
}
main.addEventListener("submit",e=>{e.preventDefault();const q=new FormData(e.target).get("q").trim();location.hash=q?url("search",q):"#/browse"});
main.addEventListener("click",e=>{
 const button=e.target.closest("[data-edge]");if(!button)return;
 const [a,b,label,time,fact,ids]=links[Number(button.dataset.edge)];
 document.querySelector("#evidenceText").innerHTML='<div class="minor">'+time+'</div><h2>'+label+'</h2><p class="meta">'+a+'　·　'+b+'</p><p>'+fact+'</p>'+refs(ids);
 modal.showModal();
});
modal.querySelector("button").onclick=()=>modal.close();
window.addEventListener("hashchange",render);render();
