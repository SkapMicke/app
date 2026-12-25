// Approximate locations for the overview, not navigation coordinates.
const venuePoints = {
  'Kvarnkullen':[57.87,11.98], 'Kungälvsparken':[57.875,11.965],
  'Birka Gotland':[59.318,18.085], 'Skansen':[59.325,18.103],
  'Trollhättan':[58.29,12.30], 'Helsingborg':[56.04,12.72],
  'Oslo, Norge':[59.96,10.88], 'Hedemora':[60.28,15.99],
  'Ljungsbro':[58.51,15.50], 'Bredasjön':[56.42,15.54],
  'Rangelstorp':[57.62,15.58], 'Uppsala':[59.81,17.66],
  'Timmele':[57.86,13.43], 'Storlien':[63.316,12.10],
  'Tibro':[58.42,14.16], 'Ronneby':[56.19,15.28],
  'Falköping':[58.17,13.55], 'Knivsta':[59.73,17.79]
};
let scheduleMap;
function removeScheduleMap(){
  scheduleMap?.remove();
  scheduleMap=null;
}
function drawScheduleMap(rows){
  removeScheduleMap();
  const panel=document.querySelector('#tour');
  const venues=new Map();
  for(const event of rows){
    const name=event.venue.split(' – ')[0];
    const point=venuePoints[name] || venuePoints[event.town];
    if(!point) continue;
    const key=name+' · '+event.town;
    if(!venues.has(key)) venues.set(key,{point,events:[]});
    venues.get(key).events.push(event);
  }
  panel.hidden=!venues.size;
  if(panel.hidden)return;
  panel.querySelector('strong').textContent=venues.size+(venues.size===1?' spelställe':' spelställen');
  const map=scheduleMap=L.map('tour-map',{
    minZoom:4,maxZoom:18,zoomSnap:0.25,scrollWheelZoom:true,
    maxBounds:[[49,-6],[75,41]],attributionControl:true
  });
  map.attributionControl.setPrefix(false);
  // Keep the local overview underneath any missing network tiles.
  map.createPane('overview').style.zIndex=150;
  const country=L.geoJSON(nordicCountries,{pane:'overview',interactive:false,style:f=>({
    color:'#849e81',weight:1,fillOpacity:1,
    fillColor:f.properties.country==='Sweden'?'#b8d7a2':'#d9dfbd'
  })}).addTo(map);
  country.eachLayer(layer=>{if(layer.feature.properties.country==='Sweden'){
    panel.querySelector('.sweden').onclick=()=>map.fitBounds(layer.getBounds(),{padding:[15,20]});
  }});
  let detailLayer, startTimer, timeout;
  function showOverview(){
    clearTimeout(startTimer);
    clearTimeout(timeout);
    if(detailLayer){
      const layer=detailLayer;
      detailLayer=null;
      layer.remove();
    }
  }
  function loadDetails(){
    if(!navigator.onLine || detailLayer || !L.maplibreGL)return;
    clearTimeout(startTimer);
    startTimer=setTimeout(()=>{
      try{
        const layer=L.maplibreGL({style:'https://tiles.openfreemap.org/styles/liberty'});
        detailLayer=layer;
        layer.addTo(map);
        const gl=layer.getMaplibreMap();
        const canvas=gl.getCanvas();
        canvas.style.visibility='hidden';
        timeout=setTimeout(showOverview,18000);
        gl.once('load',()=>{
          if(layer!==detailLayer)return;
          clearTimeout(timeout);
          canvas.style.visibility='visible';
        });
        gl.on('error',e=>{
          if(layer===detailLayer && (e.tile || e.sourceId || !gl.getStyle())){
            queueMicrotask(()=>{if(layer===detailLayer)showOverview()});
          }
        });
      }catch{showOverview()}
    },250);
  }
  window.addEventListener('online',loadDetails);
  window.addEventListener('offline',showOverview);
  map.once('unload',()=>{
    clearTimeout(startTimer);
    clearTimeout(timeout);
    window.removeEventListener('online',loadDetails);
    window.removeEventListener('offline',showOverview);
  });
  map.whenReady(loadDetails);
  const markers=L.markerClusterGroup({
    maxClusterRadius:32,showCoverageOnHover:false,animate:false,
    iconCreateFunction:c=>L.divIcon({className:'tour-count',html:String(c.getChildCount()),iconSize:[32,32]})
  });
  for(const [title,{point,events}] of venues){
    const marker=L.marker(point,{title,alt:title,icon:L.divIcon({
      className:'tour-pin',html:ico('pin'),iconSize:[32,36],iconAnchor:[16,33]
    })});
    marker.bindTooltip(events[0].town.split(',')[0],{
      permanent:true, direction:'bottom',offset:[0,0],className:'town-name',opacity:1
    });
    marker.on('click',()=>{
      if(events.length===1)return showEvent(events[0]);
      modal('<div class="kicker">Spelningar</div><h2>'+escapeHtml(title)+'</h2>'+grouped(events));
    });
    markers.addLayer(marker);
  }
  map.addLayer(markers);
  function placeLabels(){
    const occupied=[];
    const visible=[];
    markers.eachLayer(marker=>{
      const parent=markers.getVisibleParent(marker);
      if(!parent?.getElement())return;
      occupied.push({rect:parent.getElement().getBoundingClientRect(),owner:parent});
      if(parent===marker)visible.push(marker);
    });
    const bounds=map.getContainer().getBoundingClientRect();
    for(const marker of visible){
      const label=marker.getTooltip().getElement();
      if(!label)continue;
      label.style.visibility='hidden';
      for(const direction of ['bottom','right','left']){
        marker.getTooltip().options.direction=direction;
        marker.getTooltip().options.offset=L.point(direction==='bottom'?0:direction==='left'?-10:10,direction==='bottom'?0:-20);
        marker.getTooltip().update();
        const r=label.getBoundingClientRect();
        if(r.left<bounds.left||r.right>bounds.right||r.bottom>bounds.bottom)continue;
        if(occupied.some(({rect:b,owner})=>owner!==marker&&r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top))continue;
        label.style.visibility='visible';
        occupied.push({rect:r});
        break;
      }
    }
  }
  const refreshLabels=()=>requestAnimationFrame(()=>{if(scheduleMap===map)placeLabels()});
  map.on('moveend',refreshLabels);
  markers.on('spiderfied unspiderfied',refreshLabels);
  const fit=()=>map.fitBounds(markers.getBounds(),{padding:[38,48],maxZoom:8});
  panel.querySelector('.venues').onclick=fit;
  fit();
  refreshLabels();
}
