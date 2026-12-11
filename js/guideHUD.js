import {stopRead} from './journey.js';

const copy={
  id:{
    chapter:'Bab',trail:'Kata',read:'Baca',skip:'Lewati titik ini',back:'Kembali',synthesis:'Sintesis',
    explore:'Jelajah sendiri',guided:'Kembali ke tur',map:'Peta GIS',terms:'kata terkumpul',
    chapters:['Pelabuhan','Tanggul','Warisan & kampung','Anjungan 2045'],
    objectives:['Titik 1/5: jalan ke lingkaran di dermaga, lalu tekan E.','Titik 2/5: lanjut ke tanggul, berhenti di lingkaran, lalu tekan E.','Titik 3/5: masuk ke kampung, cari rumah panggung, lalu tekan E.','Titik 4/5: terus jalan sampai langgar kecil di tepi kampung, lalu tekan E.','Titik 5/5: tekan E untuk membaca skenario 2045, lalu buka Sintesis.'],
    names:['tris','banjir rob','rumah panggung','langgar','skenario 2045'],
    destinations:['Ke tanggul','Ke rumah panggung','Ke langgar','Ke anjungan 2045']
  },
  en:{
    chapter:'Chapter',trail:'Words',read:'Read',skip:'Skip this stop',back:'Back',synthesis:'Synthesis',
    explore:'Explore on my own',guided:'Back to the walk',map:'GIS map',terms:'words collected',
    chapters:['Harbour','Seawall','Heritage & kampung','2045 overlook'],
    objectives:['Stop 1/5: walk to the circle on the quay, then press E.','Stop 2/5: keep going to the seawall, stand in the circle, then press E.','Stop 3/5: head into the kampung, find the stilt house, then press E.','Stop 4/5: keep walking to the small prayer house at the edge of the kampung, then press E.','Stop 5/5: press E to read the 2045 scenario, then open Synthesis.'],
    names:['tris','banjir rob','stilt house','langgar','2045 scenario'],
    destinations:['To the seawall','To the stilt house','To the langgar','To the 2045 overlook']
  }
};
const $=selector=>document.querySelector(selector);
const write=(el,label)=>{if(el&&el.textContent!==label)el.textContent=label;};

export function createGuideHUD(){
  const prev=$('#guide-prev'),next=$('#guide-next'),inspect=$('#inspect'),compare=$('#compare-station'),notebook=$('#notebook-button');
  function render(state){
    const {journey:j,lang,zone}=state,t=copy[lang];
    const active=state.started&&state.webgl;
    const explorer=state.mode==='explorer';
    const walk=active&&!state.aerial;
    const guided=walk&&!explorer;
    const stop=j.stop,read=stopRead(j);
    const era=state.era<.5?(lang==='id'?'1990-an':'1990s'):state.era<1.5?'2026':'2045';
    document.body.classList.toggle('has-journey',active);
    document.body.classList.toggle('guided-walk',guided);
    document.body.classList.toggle('explorer-mode',active&&explorer);
    document.body.classList.toggle('stop-read',read);
    notebook.hidden=!active;
    write(notebook.querySelector('.notebook-title'),t.trail);
    write(notebook.querySelector('.notebook-count'),j.discovered.length+'/4');
    notebook.setAttribute('aria-label',t.trail+' · '+j.discovered.length+'/4 '+t.terms);
    write($('#zoneNo'),state.aerial?t.map:t.chapter+' '+String(zone+1).padStart(2,'0')+'/04');
    write($('#viewName'),state.aerial?'Muara Baru':t.chapters[zone]+(zone===3&&era==='2045'?'':' · '+era));
    write($('.objective-question'),t.objectives[stop]);
    $('#guided-objective').hidden=!guided;
    const mode=$('#mode-toggle');
    write(mode.querySelector('span')||mode,explorer?t.guided:t.explore);
    mode.removeAttribute('aria-pressed');
    $('#hud').style.setProperty('--walk-progress',String(j.progress));
    compare.hidden=!guided||!j.comparisonAvailable;
    write(compare,state.era<.5?(lang==='en'?'See 2026':'Lihat 2026'):(lang==='en'?'See the 1990s':'Lihat 1990-an'));
    prev.hidden=!guided||stop===0;
    prev.disabled=stop===0;
    write(prev.querySelector('.prev-text'),t.back);
    prev.setAttribute('aria-label',t.back);
    next.hidden=!guided;
    const caption=stop===4?t.synthesis:read?t.destinations[stop]:t.skip;
    next.dataset.action=stop===4?(read?'synthesis':'advance'):'next';
    write(next.querySelector('.next-text'),caption);
    next.title=stop===4?t.synthesis:t.destinations[stop]+(read?' (Space)':'');
    if(guided){
      inspect.hidden=read;
      const label=t.read+': '+t.names[stop];
      if(!read){write(inspect.querySelector('span'),label);inspect.setAttribute('aria-label',label+' (E)');inspect.title=label+' (E)';}
    }
  }
  return {render};
}
