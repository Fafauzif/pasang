import { createGuideHUD } from './guideHUD.js';

const copy = {
  id: {
    shortArchive:'Arsip', colophon:'Modul 01 · Jakarta Utara · PILMAPRES FIB UI 2027', archive:'Sumber data', lead:'Ketika tanggul menutup laut, apa yang tersisa dalam ingatan sebuah kampung?',
    enter:'Mulai tur (±10 menit)', fiction:'Adegan ditafsirkan dari arsip.', settings:'Pengaturan', quality:'Kualitas visual',
    low:'Rendah', balanced:'Seimbang', high:'Tinggi', reduce:'Kurangi gerakan', sound:'Suasana pesisir', audioOn:'Aktif', audioOff:'Senyap', controls:'Panduan navigasi',
    keys:'Jalan: WASD atau panah. Menoleh: seret mouse. E: baca kartu terdekat. Spasi: baca kartu, lalu lanjut ke titik berikutnya. M: peta. R: arsip. Di Mode Jelajah, 1/2/3 pilih tahun dan L ganti tampilan. Di peta, seret untuk memutar dan gulir untuk zoom.',
    touch:'Jalan: stik di kiri bawah. Menoleh: geser layar. Ketuk Baca untuk membuka kartu. Di peta, geser untuk memutar dan pakai + atau − untuk zoom.',
    time:'Tahun', lens:'Tampilan', memory:'Cerita', map:'Peta GIS', back:'Kembali ke jalur', inspect:'Baca kartu', gis:'GIS & satelit',
    transect:'Potongan elevasi', schematicHint:'Peta GIS menampilkan elevasi tapak bangunan.', rates:'Survei 2023, dilaporkan 2026. Muara Baru ≈10 cm/tahun. Rerata Jakarta ≈4 cm/tahun.', readMap:'Buka peta elevasi ↗', elevation:'Elevasi tapak', dem:'DEM · kelas bertingkat',demScenario:'Sorotan menandai tapak ≤ +2 m. Skenario pasut berasal dari Sunda Kelapa.', loading:'Memuat ruang 3D', noWebGL:'Tampilan 3D tidak tersedia. Arsip teks dapat dibaca.',
    scenario:'Sunda Kelapa · +117 cm dari MSL 2021. Skenario bersyarat, bukan prakiraan kedalaman jalan.',
    chapter:'BAB', chapters:'Bab pesisir', close:'Tutup pengaturan', period:'1990-an', mapName:'Muara Baru', mapSheet:'PETA GIS', eraSlider:'Jelajahi linimasa', zoomIn:'Perbesar', zoomOut:'Perkecil', viewLabel:'Pesisir Muara Baru dan Penjaringan, ruang tiga dimensi',
    titles:['Pelabuhan Muara Baru','Tanggul Kampung Pojok','Warisan & kampung','Anjungan 2045']
  },
  en: {
    shortArchive:'Archive', colophon:'Module 01 · North Jakarta · PILMAPRES FIB UI 2027', archive:'Sources', lead:'When a seawall closes off the sea, what does a coastal neighbourhood remember?',
    enter:'Start the walk (about 10 min)', fiction:'Scenes interpreted from the archive.', settings:'Settings', quality:'Visual quality', low:'Low', balanced:'Balanced', high:'High', reduce:'Reduce motion', sound:'Coastal soundscape', audioOn:'On', audioOff:'Muted', controls:'Navigation guide',
    keys:'Walk: WASD or arrows. Look: drag the mouse. E: read the nearest card. Space: read the card, then move on to the next stop. M: map. R: archive. In Explore mode, 1/2/3 pick the year and L switches the view. On the map, drag to rotate and scroll to zoom.',
    touch:'Walk: stick at bottom left. Look: drag the screen. Tap Read to open a card. On the map, drag to rotate and use + or − to zoom.',
    time:'Year', lens:'View', memory:'Story', map:'GIS map', back:'Back to the path', inspect:'Read card', gis:'GIS & satellite',
    transect:'Elevation cross-section', schematicHint:'The GIS map shows building site elevations.', rates:'2023 survey, reported in 2026. Muara Baru ≈10 cm/yr. Jakarta mean ≈4 cm/yr.', readMap:'Open elevation map ↗', elevation:'Site elevation', dem:'DEM · successive bands',demScenario:'Rims mark sites ≤ +2 m. The tide scenario comes from Sunda Kelapa.', loading:'Loading the waterfront', noWebGL:'3D view unavailable. The text archive is available.',
    scenario:'Sunda Kelapa · +117 cm vs 2021 MSL. Conditional scenario, not a street-depth forecast.',
    chapter:'CHAPTER', chapters:'Waterfront chapters', close:'Close settings', period:'1990s', mapName:'Muara Baru', mapSheet:'GIS MAP', eraSlider:'Explore the timeline', zoomIn:'Zoom in', zoomOut:'Zoom out', viewLabel:'Muara Baru and Penjaringan waterfront, three-dimensional view',
    titles:['Muara Baru harbour','Kampung Pojok seawall','Heritage & kampung','2045 overlook']
  }
};
const $=selector=>document.querySelector(selector);
const $$=selector=>Array.from(document.querySelectorAll(selector));
const write=(node,value)=>{if(node&&node.textContent!==value)node.textContent=value;};
const touch=matchMedia('(pointer:coarse)');
const compact=matchMedia('(max-width:700px), (max-height:500px) and (max-width:950px)');
const touchInput=()=>navigator.maxTouchPoints>0||touch.matches;
export function createUI({state,act}){
  let loaded=false,percent=0,recordId=null,recordLabel='';
  const settings=$('#settings-panel'),brief=$('#orientation'),chapters=$('#chapters');
  const guide=createGuideHUD();
  const nodes=$$('[data-t]'),bilingual=$$('[data-id][data-en]');
  const chapterButtons=$$('#chapters [data-action=zone]');
  const overlay=()=>document.dispatchEvent(new Event('pasang:overlay'));
  const setTools=(open,refocus=false)=>{
    document.body.classList.toggle('tools-open',open);
    $('#tools-toggle').setAttribute('aria-expanded',String(open));
    if(refocus)$('#tools-toggle').focus({preventScroll:true});
    overlay();
  };
  const setChapters=(open,refocus=false)=>{
    chapters.hidden=!open;
    $('#chapter-trigger').setAttribute('aria-expanded',String(open));
    if(open)chapters.querySelector('[aria-current="step"]')?.focus({preventScroll:true});
    if(refocus)$('#chapter-trigger').focus({preventScroll:true});
    overlay();
  };
  function paintContext(){
    if(state.mode!=='explorer')return;
    const button=$('#inspect'),caption=(state.lang==='en'?'Read: ':'Baca: ')+recordLabel;
    button.hidden=state.aerial||!recordId;
    if(recordId){write(button.querySelector('span'),caption);button.setAttribute('aria-label',caption+' (E)');button.title=caption;}
  }
  function progress(p){
    percent=Math.round(Math.max(0,Math.min(1,p))*100);
    $('#progress').value=percent;
    write($('#load-status'),copy[state.lang].loading+' · '+percent+'%');
  }
  function render(s){
    const t=copy[s.lang],active=s.started&&s.webgl;
    const b=document.body;
    document.documentElement.lang=s.lang;
    for(const [name,enabled] of Object.entries({'cover-view':!active,exploring:active,'has-no-webgl':!s.webgl,'in-map':s.aerial,'is-data':s.lens==='data','reduce-motion':s.reduced}))b.classList.toggle(name,enabled);
    nodes.forEach(n=>{if(t[n.dataset.t])write(n,t[n.dataset.t]);});
    bilingual.forEach(n=>write(n,n.dataset[s.lang]));
    $('#intro').hidden=active;$('#hud').hidden=!active;
    $('#world').setAttribute('aria-label',t.viewLabel);
    $('#settings').setAttribute('aria-label',t.settings+' · ID / EN');
    $('#settings').title=t.settings+' · ID / EN';
    write($('.language-code'),s.lang==='id'?'ID / EN':'EN / ID');
    $('#settings-panel form button').setAttribute('aria-label',t.close);
    $('#chapters').setAttribute('aria-label',t.chapters+' · 450 m');
    chapterButtons.forEach((button,i)=>{
      write(button.querySelector('.chapter-n'),t.titles[i]);
      if(s.zone===i)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');
    });
    $('.range-row').hidden=!active||s.mode!=='explorer';
    $('#eraRange').value=s.era;
    $('#eraRange').setAttribute('aria-label',t.eraSlider);
    $('#eraRange').setAttribute('aria-valuetext',s.era<.5?t.period:s.era<1.5?'2026':'2045');
    $('#reduced').setAttribute('aria-checked',String(s.reduced));
    $('#reduced').setAttribute('aria-label',t.reduce);
    write($('#audioState'),s.muted?t.audioOff:t.audioOn);
    $('.audio-button use').setAttribute('href',s.muted?'#i-muted':'#i-audio');
    $('.audio-button').setAttribute('aria-pressed',String(!s.muted));
    $('.audio-button').setAttribute('aria-label',t.sound+' · '+(s.muted?t.audioOff:t.audioOn));
    $('#volume').value=s.volume;
    write($('#keysGuide'),touchInput()?t.touch:t.keys);
    for(const k of ['era','lang','lens','quality']){
      for(const btn of $$('[data-action="'+k+'"]')){
        btn.setAttribute('aria-pressed',String(k==='era'?Number(btn.dataset.value)===Math.round(s.era):s[k]===btn.dataset.value));
        if(k==='era'&&btn.dataset.value==='0')write(btn,t.period);
      }
    }
    $('#scenario').hidden=s.era<1.5||s.lens!=='data';write($('#scenario'),t.scenario);
    $('#transect').hidden=s.lens!=='data'||s.aerial;
    $('#gis').hidden=s.lens!=='data'||s.aerial;
    $('#map').setAttribute('aria-label',(s.aerial?t.back:t.map)+' (M)');
    $('#map').setAttribute('aria-pressed',String(s.aerial));
    write($('#map span'),s.aerial?t.back:t.map);
    $('#mapTools').hidden=!s.aerial;
    $('#mapTools button:first-child').setAttribute('aria-label',t.zoomIn);
    $('#mapTools button:last-child').setAttribute('aria-label',t.zoomOut);
    $('#mapCredit').hidden=!s.aerial;
    $('#joystick').hidden=!touchInput()||s.aerial||!active;
    $('#enter').disabled=!loaded;
    $('#free-explore').disabled=!loaded;
    $('#free-explore').hidden=!s.webgl;
    if(loaded&&!s.webgl){
      $('#enter').dataset.action='archive';
      write($('#enter span'),t.archive);
      $('.archive-open').hidden=true;
      $('#loader').classList.remove('ready');
      $('#progress').hidden=true;
      write($('#load-status'),t.noWebGL);
    }else if(!loaded)progress(percent/100);
    paintContext();guide.render(s);
  }
  function closeMenus(){
    if(!chapters.hidden)setChapters(false);
    if(document.body.classList.contains('tools-open'))setTools(false);
  }
  document.addEventListener('pointerdown',e=>{
    document.body.classList.remove('keyboard-navigation');
    if(!chapters.hidden&&!e.target.closest('.chapter-switch'))setChapters(false);
    if(document.body.classList.contains('tools-open')&&!e.target.closest('#tools-sheet,#tools-toggle,dialog'))setTools(false);
  });
  document.addEventListener('keydown',e=>{
    if(e.code==='Tab')document.body.classList.add('keyboard-navigation');
    if(brief.open&&['Enter','Space'].includes(e.code)){
      e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)act('begin');return;
    }
    if(settings.open||brief.open)return;
    if(!chapters.hidden){
      if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();setChapters(false,true);return;}
      if(['ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault();e.stopImmediatePropagation();
        const i=chapterButtons.indexOf(document.activeElement);
        chapterButtons[(i+(e.key==='ArrowDown'?1:3))%4].focus();
      }
    }else if(e.key==='Escape'&&document.body.classList.contains('tools-open')){
      e.preventDefault();e.stopImmediatePropagation();setTools(false,true);
    }
  },true);
  $('#app').addEventListener('click',e=>{
    const btn=e.target.closest('button');if(!btn||btn.disabled)return;
    if(btn.dataset.local==='chapters'){setTools(false);setChapters(chapters.hidden);return;}
    if(btn.dataset.local==='tools'){setChapters(false);setTools(!document.body.classList.contains('tools-open'));return;}
    if(btn.dataset.local==='settings'){closeMenus();settings.showModal();overlay();return;}
    let k=btn.dataset.action,v=btn.dataset.value;
    if(!k)return;
    if(['era','zone','zoom'].includes(k))v=Number(v);
    if(['muted','reduced','aerial'].includes(k))v=!state[k];
    if(['zone','inspect','notebook','next','prev','synthesis','archive','aerial','gis'].includes(k))closeMenus();
    act(k,v);
  });
  $('#app').addEventListener('input',e=>{if(e.target.dataset.input)act(e.target.dataset.input,Number(e.target.value));});
  settings.addEventListener('click',e=>{
    if(e.target!==settings)return;
    const r=settings.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)settings.close();
  });
  settings.addEventListener('close',()=>{
    const target=state.started&&compact.matches?$('#tools-toggle'):$('#settings');
    target.focus({preventScroll:true});overlay();
  });
  brief.addEventListener('close',()=>{if(!state.started)$('#enter').focus({preventScroll:true});overlay();});
  for(const m of [compact,touch])m.addEventListener('change',()=>{closeMenus();render(state);});
  $('#tools-toggle').setAttribute('aria-expanded','false');
  render(state);
  return {render,progress,closeMenus,
    revealTools(){if(compact.matches)setTools(true);},
    brief(){if(!brief.open){brief.showModal();$('#orientation-start').focus();overlay();}},
    endBrief(){if(brief.open)brief.close();},
    ready(){loaded=true;$('#loader').classList.add('ready');render(state);},
    context(id,label){recordId=id;recordLabel=label;paintContext();}
  };
}
