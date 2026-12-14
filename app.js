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
function heroArt(){
 const canvas=document.querySelector("canvas");
 if(!canvas)return;
 const w=620,h=270;
 canvas.width=w*2;canvas.height=h*2;
 const ctx=canvas.getContext("2d");if(!ctx)return;ctx.scale(2,2);
 // Geometric illustration of toroidal magnetic surfaces, drawn locally.
 const project=(u,v)=>{
 const r=141+54*Math.cos(v),x=r*Math.cos(u),y=r*Math.sin(u),z=54*Math.sin(v);
 return [w*.58+x*.98-y*.18,h*.5+x*.14+y*.36-z*.97];
 };
 function curve(fn,count,color){
 ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=1.25;
 for(let i=0;i<=count;i++){const [x,y]=fn(i/count*2*Math.PI);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)}
 ctx.stroke();
 }
 for(let i=0;i<60;i++)curve(v=>project(i*Math.PI/30,v),80,"rgba(143,218,191,.51)");
 for(let i=0;i<12;i++)curve(u=>project(u,Math.PI*i/6),100,"rgba(128,202,180,.42)");
 curve(u=>project(u,u*4+.6),420,"#dfb879");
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
 heroArt();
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
