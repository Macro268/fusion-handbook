"use strict";

// Keep one layout for every detail page. Disconnected research topics occupy separate areas.
function layoutResearchMap() {
  const neighbors = new Map(Object.keys(records).map(name => [name, []]));
  for (const [a,b] of links) {
    neighbors.get(a).push(b);
    neighbors.get(b).push(a);
  }
  const components = [];
  const visited = new Set();
  for (const seed of neighbors.keys()) {
    if (visited.has(seed)) continue;
    const members = new Set([seed]);
    for (const member of members) {
      for (const neighbor of neighbors.get(member)) members.add(neighbor);
    }
    const root = [...members].sort((a,b) => neighbors.get(b).length - neighbors.get(a).length)[0];
    const local = new Map([[root,{x:0,y:0}]]);
    function spread(parent, angle, arc) {
      const children = neighbors.get(parent).filter(name => !local.has(name));
      const step = arc / Math.max(1,children.length);
      const origin = local.get(parent);
      const angles = children.map((_,i) => angle - arc/2 + step*(i+0.5));
      children.forEach((child,i) => {
        local.set(child,{x:origin.x+208*Math.cos(angles[i]),y:origin.y+208*Math.sin(angles[i])});
      });
      children.forEach((child,i) => spread(child,angles[i],Math.min(step,Math.PI*0.85)));
    }
    spread(root,Math.PI/9,Math.PI*2);
    const points = [...local.values()];
    // Branches of a cyclic collaboration graph can end up on top of each other.
    for (let iteration = 0; iteration < 20; iteration++) {
      let adjusted = false;
      for (let i = 0; i < points.length; i++) {
        for (const b of points.slice(i + 1)) {
          const a = points[i], dx = b.x - a.x, dy = b.y - a.y;
          const distance = Math.hypot(dx, dy);
          if (distance >= 160) continue;
          const angle = Math.atan2(dy, dx);
          const shift = (161 - distance) / 2;
          a.x -= Math.cos(angle) * shift;
          b.x += Math.cos(angle) * shift;
          a.y -= Math.sin(angle) * shift;
          b.y += Math.sin(angle) * shift;
          adjusted = true;
        }
      }
      if (!adjusted) break;
    }
    const xs = points.map(p => p.x), ys = points.map(p => p.y);
    const left = Math.min(...xs), top = Math.min(...ys);
    components.push({local, left, top, width: Math.max(...xs)-left+220, height: Math.max(...ys)-top+220});
    for (const name of local.keys()) visited.add(name);
  }
  const positions = new Map();
  const rowWidth = Math.sqrt(components.reduce((area,c) => area+c.width*c.height,0))*1.5;
  let x=0, y=0, rowHeight=0;
  for (const component of components.sort((a,b) => b.height-a.height)) {
    if (x && x+component.width > rowWidth) {
      x=0;
      y+=rowHeight;
      rowHeight=0;
    }
    for (const [name,p] of component.local) {
      positions.set(name,{x:x+p.x-component.left,y:y+p.y-component.top});
    }
    x+=component.width;
    rowHeight=Math.max(rowHeight,component.height);
  }
  return positions;
}

function drawMapSegment(line, x, y, dx, dy) {
  line.style.left = x + "px";
  line.style.top = y + "px";
  line.style.width = Math.hypot(dx,dy) + "px";
  line.style.transform = "rotate(" + Math.atan2(dy,dx) + "rad)";
}

function placeRelationLabels(edges, nodes, positions, focus) {
  const occupied = [];
  function bounds(x, y, width, height) {
    const w = width / 2, h = height / 2;
    return {left:x-w, right:x+w, top:y-h, bottom:y+h};
  }
  for (const [name, node] of nodes) {
    const {x,y} = positions.get(name);
    occupied.push(bounds(x,y,node.offsetWidth,node.offsetHeight));
  }
  // Short edges have the least room to slide a label along the line.
  const ordered = edges.map(edge => {
    const reverse = edge.b === focus;
    const start = positions.get(reverse ? edge.b : edge.a);
    const end = positions.get(reverse ? edge.a : edge.b);
    const dx = end.x-start.x, dy = end.y-start.y;
    return {...edge, start, dx, dy, length:Math.hypot(dx,dy),
      width:edge.button.offsetWidth, height:edge.button.offsetHeight};
  }).sort((a,b) => a.length-b.length);
  for (const {button, leader, start, dx, dy, length, width, height} of ordered) {
    let placed = false;
    for (let offset = 0; !placed; offset += 20) {
      for (const normal of offset ? [offset,-offset] : [0]) {
        for (const fraction of [.5,.4,.6,.3,.7,.2,.8]) {
          const anchorX = start.x + fraction*dx, anchorY = start.y + fraction*dy;
          const x = anchorX - normal*dy/length, y = anchorY + normal*dx/length;
          // Keep a label within its spoke's sector before considering wider detours.
          if (focus && offset < 120 && ordered.length >= 3 &&
              Math.atan2(offset, fraction*length) > Math.PI/ordered.length) continue;
          const box = bounds(x,y,width,height);
          if (occupied.some(o => box.left < o.right+8 && box.right > o.left-8
              && box.top < o.bottom+8 && box.bottom > o.top-8)) continue;
          occupied.push(box);
          button.style.left = x+"px";
          button.style.top = y+"px";
          leader.hidden = !offset;
          if (offset) drawMapSegment(leader,anchorX,anchorY,x-anchorX,y-anchorY);
          placed = true;
          break;
        }
        if (placed) break;
      }
    }
  }
}

function createResearchMap() {
  const overview = layoutResearchMap();
  const shell = document.createElement("section");
  shell.className = "map-shell";
  shell.innerHTML = '<div class="map-view" tabindex="0" aria-label="研究关联图，方向键平移"><div class="map-world"></div></div><div class="map-bar"><span class="map-status"></span><div><button data-act="out" aria-label="缩小">−</button><button data-act="in" aria-label="放大">＋</button><button data-act="home">回到焦点</button><button data-act="all">全图</button></div></div>';
  const view = shell.querySelector(".map-view");
  const world = shell.querySelector(".map-world");
  const legend = document.createElement("div");
  legend.className = "map-legend";
  legend.innerHTML = researchDirections.map(tag).join("");
  shell.prepend(legend);
  const nodes = new Map();
  const edges = [];
  let active, zoom = 1, center = {x:0,y:0};
  const pointers = new Map();
  let moved = false;
  for (const [index,[a,b,label]] of links.entries()) {
    const line = document.createElement("div");
    line.className = "map-line";
    const leader = document.createElement("div");
    leader.className = "map-leader";
    leader.hidden = true;
    const button = document.createElement("button");
    button.className = "map-edge";
    button.dataset.edge = index;
    button.setAttribute("aria-label",a+"与"+b+"："+label+"，查看依据");
    button.textContent = label;
    world.append(line,leader,button);
    edges.push({a,b,line,leader,button});
  }
  for (const name of overview.keys()) {
    const button = document.createElement("a");
    const [type,,city,role,route] = records[name];
    button.className = "map-node"+(type==="研究人员"?" person":"");
    button.href = "#/record/"+encodeURIComponent(name);
    const title = document.createElement("b"), sub = document.createElement("small");
    title.textContent = name;
    if (name.length > 11) title.className = "long-name";
    sub.textContent = type==="研究人员"?city:type;
    button.append(title,sub);
    if (type==="研究人员") {
      button.dataset.route = route;
      button.setAttribute("aria-label",[name,city,role,route].join("，"));
      const position = document.createElement("small");
      position.textContent = role;
      button.append(position);
    }
    world.append(button);
    nodes.set(name,button);
  }
  let showAll = false;
  let manual = false;
  function arrangeMap() {
    if (!active || !shell.isConnected || !view.clientWidth) return;
    const visibleEdges = showAll ? edges : edges.filter(e => e.a===active || e.b===active);
    const positions = showAll ? overview : new Map([[active,{x:0,y:0}]]);
    if (!showAll) {
      // Use the same nodes for a radial close-up and the full network.
      const portrait = view.clientWidth < 560;
      const count = visibleEdges.length;
      let start = -Math.PI/2;
      if (count===4) start = Math.PI/4;
      if (count<=2 && !portrait) start = 0;
      const radiusX = portrait ? 148 : 252;
      const radiusY = portrait ? 190 : 157;
      visibleEdges.forEach(({a,b},i)=>{
        const angle = start + i*2*Math.PI/count;
        positions.set(a===active ? b : a,{x:radiusX*Math.cos(angle),y:radiusY*Math.sin(angle)});
      });
    }
    const visibleNodes = new Map();
    for (const [name,el] of nodes) {
      el.hidden = !positions.has(name);
      if (el.hidden) continue;
      const point = positions.get(name);
      el.style.left = point.x+"px";
      el.style.top = point.y+"px";
      visibleNodes.set(name,el);
    }
    for (const {a,b,button,line,leader} of edges) {
      button.hidden = line.hidden = !showAll && a!==active && b!==active;
      leader.hidden = true;
      if (line.hidden) continue;
      const left = positions.get(a), right = positions.get(b);
      drawMapSegment(line,left.x,left.y,right.x-left.x,right.y-left.y);
    }
    placeRelationLabels(visibleEdges,visibleNodes,positions,showAll ? null : active);
    if (manual) return;
    let left=Infinity, right=-Infinity, top=Infinity, bottom=-Infinity;
    function include(element) {
      const x=parseFloat(element.style.left), y=parseFloat(element.style.top);
      const w=element.offsetWidth/2, h=element.offsetHeight/2;
      left=Math.min(left,x-w);
      right=Math.max(right,x+w);
      top=Math.min(top,y-h);
      bottom=Math.max(bottom,y+h);
    }
    for (const node of visibleNodes.values()) include(node);
    for (const {button} of visibleEdges) include(button);
    const width=view.clientWidth-32, height=view.clientHeight-32;
    if (width<=0 || height<=0) return;
    zoom=Math.min(1.1,width/(right-left),height/(bottom-top));
    // Stay close to the selected node while keeping its entire neighborhood visible.
    const target=showAll || visibleEdges.length===1 ? {x:(left+right)/2,y:(top+bottom)/2} : positions.get(active);
    center={
      x:Math.max(right-width/(2*zoom),Math.min(left+width/(2*zoom),target.x)),
      y:Math.max(bottom-height/(2*zoom),Math.min(top+height/(2*zoom),target.y))
    };
    paint();
  }
  const sizeObserver = new ResizeObserver(arrangeMap);
  sizeObserver.observe(view);
  document.fonts.ready.then(arrangeMap);
  function paint() {
    world.style.transform = 'translate('+(-center.x*zoom)+'px,'+(-center.y*zoom)+'px) scale('+zoom+')';
  }
  function focus(name) {
    active = name;
    showAll=false;
    manual=false;
    const nearby = new Set([name]);
    for (const {a,b,line,leader,button} of edges) {
      const related = a===name || b===name;
      if (related) {nearby.add(a);nearby.add(b);}
      line.classList.toggle("lit",related);
      leader.classList.toggle("lit",related);
      button.classList.toggle("lit",related);
    }
    for (const [n,el] of nodes) {
      el.classList.toggle("selected",n===name);
      el.classList.toggle("nearby",nearby.has(n));
    }
    shell.querySelector(".map-status").textContent = "当前 · "+name;
    arrangeMap();
  }
  function changeZoom(factor) {
    manual=true;
    zoom = Math.min(2.3,Math.max(.035,zoom*factor));
    paint();
  }
  shell.querySelector(".map-bar").onclick = event => {
    const act = event.target.dataset.act;
    if (act==="home") focus(active);
    if (act==="in" || act==="out") changeZoom(act==="in"?1.3:1/1.3);
    if (act==="all") {
      showAll=true;
      manual=false;
      arrangeMap();
    }
  };
  view.onpointerdown = e => {
    if (e.button!==0) return;
    if (!pointers.size) moved=false;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,originX:e.clientX,originY:e.clientY});
  };
  view.onpointermove = e => {
    const old = pointers.get(e.pointerId);
    if (!old) return;
    const other = [...pointers].find(([id])=>id!==e.pointerId)?.[1];
    if (!moved && !other && Math.hypot(e.clientX-old.originX,e.clientY-old.originY)<5) return;
    moved=true;
    manual=true;
    view.setPointerCapture(e.pointerId);
    if (other) {
      const before=Math.hypot(old.x-other.x,old.y-other.y);
      if(before>1) changeZoom(Math.hypot(e.clientX-other.x,e.clientY-other.y)/before);
    } else {
      center.x -= (e.clientX-old.x)/zoom;
      center.y -= (e.clientY-old.y)/zoom;
    }
    old.x=e.clientX; old.y=e.clientY;
    paint();
  };
  view.addEventListener("click",e=>{
    if (moved && e.detail) {e.preventDefault();e.stopPropagation();}
  },true);
  view.onpointerup = view.onpointercancel = e => pointers.delete(e.pointerId);
  view.onpointerleave = e => {if(!view.hasPointerCapture(e.pointerId))pointers.delete(e.pointerId)};
  view.onkeydown=e=>{
    const delta={ArrowLeft:[-50,0],ArrowRight:[50,0],ArrowUp:[0,-50],ArrowDown:[0,50]}[e.key];
    if(delta){e.preventDefault();manual=true;center.x+=delta[0]/zoom;center.y+=delta[1]/zoom;paint();}
  };
  return {shell,focus};
}

let researchMap;
function showResearchMap(slot,name) {
  researchMap ??= createResearchMap();
  slot.append(researchMap.shell);
  researchMap.focus(name);
}
