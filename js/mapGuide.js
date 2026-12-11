import {elevationColours,mapStories} from './mapStories.js';
import {pinLabel} from './fieldData.js';

const text={
  id:{memory:'Ingatan',data:'Data',key:'Elevasi tapak · OSM × DEM',walk:'Jalur cerita · 450 m',
    scope:'Mulai dan akhir menandai skema kuratorial di garis pantai OSM. Rute ini tidak disurvei.',
    places:'Lokasi cerita',overview:'Kembali ke peta penuh',street:'← Kembali ke jalan',sources:'Baca sumber',figures:'GIS & satelit',
    observations:'Genangan BPBD · 30 cm dan 40 cm',depthNote:'BPBD mencatat kedalaman saat hujan lebat pada 18 Januari 2026. Kontribusi pasang belum terukur.'},
  en:{memory:'Memory',data:'Data',key:'Site elevation · OSM × DEM',walk:'Story route · 450 m',
    scope:'Start and finish mark a curatorial route along the OSM shoreline. The route is schematic.',
    places:'Story locations',overview:'Return to map overview',street:'← Back to walk',sources:'Read sources',figures:'GIS & satellite',
    observations:'BPBD flood depths · 30 and 40 cm',depthNote:'BPBD recorded these depths during heavy rain on 18 January 2026. The contribution of tides is unknown.'}
};
const sheet=document.createElement('link');
sheet.rel='stylesheet';sheet.href=new URL('../css/mapGuide.css',import.meta.url).href;document.head.append(sheet);
function el(tag,cls){const node=document.createElement(tag);if(cls)node.className=cls;return node;}
function button(key,value,onClick){
  const node=el('button');node.type='button';node.dataset[key]=value;node.addEventListener('click',onClick);return node;
}
function titleFor(id,lang){
  const captions={
    'N-11':['Genangan BPBD 30 cm','BPBD flood depth, 30 cm'],
    'N-12':['Genangan BPBD 40 cm','BPBD flood depth, 40 cm'],
    'F-03':['Skenario +117 cm (2045)','+117 cm scenario (2045)']
  };
  return captions[id]?.[Number(lang==='en')]||pinLabel(id,lang);
}
export function createMapGuide({act,onInspect}){
  const guide=el('section','atlas-guide');guide.id='map-guide';guide.hidden=true;
  const controls=el('div','atlas-controls');controls.dataset.hudObstacle='';
  const lensRail=el('div','atlas-lenses');lensRail.setAttribute('role','group');
  const lenses=['memory','data'].map(key=>{
    const choice=button('mapLens',key,()=>act('lens',key));lensRail.append(choice);return choice;
  });
  const ribbon=el('section','atlas-ribbon'),routeTitle=el('h2'),scope=el('p');ribbon.append(routeTitle,scope);
  const legend=el('section','atlas-legend');legend.id='map-elevation-key';
  const headline=el('h2','atlas-headline');headline.id='map-exposure-headline';
  const legendName=el('p','atlas-datum'),bands=el('div','atlas-bands');bands.id='legend';
  const swatches=['≤ 0 m','0–1 m','1–2 m','> 2 m'].map((label,i)=>{
    const row=el('div','atlas-band'),swatch=el('i'),range=el('span'),count=el('b');
    swatch.style.backgroundColor=elevationColours.data[i];swatch.setAttribute('aria-hidden','true');
    range.textContent=label;row.append(swatch,range,count);bands.append(row);return count;
  });
  const observation=el('details','atlas-observations'),observedHeading=el('summary'),depthNote=el('p'),depths=el('div','atlas-depths');
  const readings=['N-11','N-12'].map(id=>{const b=button('depthSource',id,()=>onInspect(id));depths.append(b);return b;});
  observation.append(observedHeading,depths,depthNote);legend.append(headline,legendName,bands,observation);
  const places=el('div','atlas-chips');places.setAttribute('role','group');
  const stops=mapStories.map(story=>{
    const b=button('mapCallout',story.id,()=>act('mapFocus',story.id));
    b.setAttribute('aria-controls','map-story-detail');places.append(b);return b;
  });
  const nav=el('div','atlas-nav'),home=button('mapStreet','',()=>act('aerial',false)),figures=button('mapGis','',()=>act('gis'));
  nav.append(home,figures);controls.append(lensRail,ribbon,legend,places,nav);
  const detail=el('section','atlas-detail');detail.id='map-story-detail';detail.dataset.hudObstacle='';
  const head=el('header'),title=el('h3');title.id='map-callout-title';
  const close=button('mapOverview','',()=>act('mapFocus','overview'));close.id='map-guide-close';close.textContent='×';head.append(title,close);
  const body=el('div','atlas-story-body');body.id='map-callout-body';
  const refs=el('details','atlas-sources'),refHeading=el('summary'),links=el('div','atlas-source-links');
  refs.append(refHeading,links);detail.append(head,body,refs);guide.append(controls,detail);document.querySelector('#hud').append(guide);
  // Font loading, localized titles and disclosure changes all resize the HUD.
  // Let projected map labels avoid its current footprint after layout settles.
  const layoutObserver=new ResizeObserver(()=>{if(!guide.hidden)document.dispatchEvent(new Event('atlas-layout'));});
  layoutObserver.observe(controls);layoutObserver.observe(detail);
  let stats,lastState,signature='';
  fetch(new URL('../data/building_elevation_stats.json',import.meta.url)).then(r=>r.json()).then(data=>{
    stats=data;signature='';if(lastState)update(lastState);
  });
  function update(state){
    lastState=state;guide.hidden=!state.aerial;
    if(guide.hidden){signature='';return;}
    const lang=state.lang==='en'?'en':'id',i=Number(lang==='en'),t=text[lang],data=state.lens==='data';
    const next=[lang,state.lens,state.mapFocus,Boolean(stats)].join('|');
    if(next===signature)return;signature=next;
    const story=mapStories.find(item=>item.id===state.mapFocus);
    guide.dataset.lens=state.lens;guide.setAttribute('aria-label',i?'Coastal atlas':'Atlas pesisir');
    lensRail.setAttribute('aria-label',i?'Map lens':'Lensa peta');
    for(const b of lenses){b.textContent=t[b.dataset.mapLens];b.setAttribute('aria-pressed',String(b.dataset.mapLens===state.lens));}
    ribbon.hidden=data;legend.hidden=!data;routeTitle.textContent=t.walk;scope.textContent=t.scope;
    if(stats){
      const {at_or_below_0m:lo,at_or_below_1m:mid,at_or_below_2m:hi,total_buildings:total}=stats;
      const n=new Intl.NumberFormat(i?'en-GB':'id-ID');const mark=el('strong');mark.textContent=n.format(hi);
      headline.replaceChildren(mark,i?' of ':' dari ',n.format(total),i?' buildings sit at or below +2 m.':' bangunan berada pada elevasi ≤ +2 m.');
      [lo,mid-lo,hi-mid,total-hi].forEach((v,j)=>swatches[j].textContent=n.format(v));
    }
    legendName.textContent=t.key;observedHeading.textContent=t.observations;depthNote.textContent=t.depthNote;
    readings[0].textContent='30 cm · Pluit Sea View ↗';readings[1].textContent=i?'40 cm · port gate ↗':'40 cm · gerbang pelabuhan ↗';
    places.setAttribute('aria-label',t.places);
    stops.forEach((b,n)=>{const s=mapStories[n];b.textContent=s.short[i];b.title=s.title[i];b.setAttribute('aria-pressed',String(story===s));});
    home.textContent=t.street;figures.textContent=t.figures+' ↗';close.title=t.overview;close.setAttribute('aria-label',t.overview);
    detail.hidden=!story;
    if(story){
      if(detail.dataset.story!==story.id){refs.open=false;detail.scrollTop=0;}
      detail.dataset.story=story.id;title.textContent=story.title[i];
      body.replaceChildren(...story.lines.map(line=>{const p=el('p');p.textContent=line[i];return p;}));
      refHeading.textContent=t.sources+' ('+story.refs.length+')';
      links.replaceChildren(...story.refs.map(id=>{
        const b=button('mapSource',id,()=>onInspect(id));b.textContent=titleFor(id,lang)+' ↗';return b;
      }));
    }
  }
  return {update};
}
