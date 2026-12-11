import {anchorIdTitles,anchorPrompts,climateId,glossaryId,metrics} from './storyData.js';
import {authoredBoundary,displayPlace,evidenceLabels as badgeText,glossaryCategory,stagingNote,coreTerms,culturalTerms,extraRecords,pinLabel,termReadings} from './fieldData.js';

export {pinLabel};
const officialC=new Set(['C01','C02','C06','C07','C08','C13']);
const aliases={'banjir rob':'rob','tidal flood':'rob','TPI (tempat pelelangan ikan)':'TPI'};
const file=name=>new URL('../data/'+name,import.meta.url).href;
const choose=(pair,lang)=>pair?.[lang==='en'?1:0]||'';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
const makeButton=(cls,label,action,value)=>{
  const b=el('button',cls,label);b.type='button';b.dataset.fieldAction=action;
  if(value!=null)b.dataset.value=value;return b;
};
function asSource(url){
  if(!url)return null;const u=new URL(url,location.href);return /^https?:$/.test(u.protocol)?u:null;
}

export async function createInspection({
  lang='id',getArchive=()=>null,onFullRecord=()=>{},onJumpTerm=()=>{},onMap=()=>{},onArchive=()=>{},
  onReplay=()=>{},onClose=()=>{},onDiscover=()=>{}
}={}){
  const [cultural,glossary,climate]=await Promise.all(
    ['grounded_cultural_ledger.json','bilingual_glossary.json','climate_parameters.json'].map(async n=>{
      const r=await fetch(file(n));if(!r.ok)throw Error(n+' '+r.status);return r.json();
    })
  );
  const anchors=new Map(cultural.map(a=>[a.id,a]));
  const words=new Map(glossary.map((g,i)=>[aliases[g.term]||g.term,{...g,i}]));
  const records=new Map(Object.values(climate).filter(Array.isArray).flat().map(r=>[r.id,r]));
  const sheetURL=new URL('../css/inspection.css',import.meta.url).href;
  if(!document.querySelector('link[data-field-style]')){
    const css=el('link');css.rel='stylesheet';css.href=sheetURL;css.dataset.fieldStyle='';document.head.append(css);
  }
  const panel=el('aside','field-drawer');panel.id='field-drawer';panel.hidden=true;
  panel.setAttribute('role','region');panel.setAttribute('aria-labelledby','field-title');
  document.body.append(panel);
  new ResizeObserver(()=>{
    document.body.style.setProperty('--field-drawer-height',panel.hidden?'0px':Math.ceil(panel.getBoundingClientRect().height)+'px');
  }).observe(panel);
  let mode=null,recordId=null,landmark=null,state={},signature='',returnFocus=null;
  let currentWord=null,libraryKey='index',libraryBack=null,recordBack=null;
  const L=(id,en)=>lang==='en'?en:id;
  const pick=pair=>choose(pair,lang);
  const format=v=>new Intl.NumberFormat(lang==='en'?'en-US':'id-ID',{maximumFractionDigits:3}).format(v);
  const gathered=()=>new Set(state.journey?.discovered||[]);
  const chapter=()=>Math.max(0,Number(state.zone)||0);

  function canonical(id){
    if(typeof id!=='string')return null;
    if(/^G\d\d$/.test(id)){
      const g=glossary[Number(id.slice(1))-1];return g?(aliases[g.term]||g.term):null;
    }
    return aliases[id]||id;
  }
  function sourceLink(url,label){
    const target=asSource(url);
    if(!target)return el('span','field-source',L('Sumber langsung belum tersedia','No direct source supplied'));
    const a=el('a','field-source',label||target.hostname.replace(/^www\./,''));a.href=target.href;
    a.target='_blank';a.rel='noopener noreferrer';return a;
  }
  function summaryRecord(){
    const id=recordId;
    if(landmark){
      return {title:displayPlace(landmark.name),category:'instrument',code:'OSM '+landmark.id,
        summary:L('Nama dan tapak berasal dari OpenStreetMap. Sampel elevasi medan model ini sebesar ','OpenStreetMap supplies the name and footprint. The model samples terrain elevation at ')+format(landmark.elev_m)+' m.',
        prompt:L('Apa yang luput saat kehidupan di bangunan ini diwakili satu nilai elevasi?','What does one terrain elevation leave out about life inside this building?'),
        url:file('muara_baru_aerial_twin.json'),source:'OpenStreetMap contributors · Copernicus DEM'};
    }
    if(anchors.has(id)){
      const a=anchors.get(id),i=Number(id.slice(1))-1;
      return {title:lang==='en'?a.title:anchorIdTitles[i],summary:a['summary_'+lang],
        code:id,category:officialC.has(id)?'official':'field',word:culturalTerms[id],prompt:pick(anchorPrompts[i]),url:a.source_url};
    }
    if(words.has(id)){
      const g=words.get(id);return {title:g.term,summary:lang==='en'?g.ecocritical_note:glossaryId[g.i][1],
        code:'G'+String(g.i+1).padStart(2,'0'),category:glossaryCategory(g.i),word:id,url:g.source_url,
        prompt:termReadings[id]?pick(anchorPrompts[Number(termReadings[id].archive.slice(1))-1]):
          L('Dalam konteks apa Anda akan mempertahankan istilah lokal ini?','When would you keep the local term in a translation?')};
    }
    if(records.has(id)){
      const r=records.get(id),tr=climateId[id];
      const unknown=r.value==null,unit=lang==='en'?r.unit:r.unit?.replace('/year','/tahun');
      const value=unknown?L('Belum terverifikasi','Unverified'):format(r.value)+' '+(unit||'');
      let summary=(lang==='en'?displayPlace(r.place):tr[0])+'. '+value+'. '+(lang==='en'?r.claim_boundary?.replace(authoredBoundary,'').trim()||r.method:tr[2]);
      if(id==='F-03')summary=L('Di Sunda Kelapa, skenario bersyarat memberi muka air pasang +117 cm relatif terhadap MSL 2021. Angka itu bukan prakiraan kedalaman genangan di jalan.','At Sunda Kelapa, the conditional scenario gives a high-tide water surface of +117 cm relative to 2021 MSL. It is not a street-depth forecast.');
      if(id==='N-11'||id==='N-12')summary=(lang==='en'?displayPlace(r.place):tr[0])+' · '+value+'. '+L('BPBD melaporkan genangan saat hujan lebat pada 18 Januari 2026, pukul 21.00 WIB. Porsi yang berasal dari pasang belum diketahui.','BPBD reported inundation during heavy rain on 18 January 2026 at 21:00 WIB. The tidal contribution remains unresolved.');
      if(id==='N-03'||id==='N-04')summary=(lang==='en'?displayPlace(r.place):tr[0])+' · ≈'+value+'. '+L('Survei GPS Dinas SDA tahun 2023. Dinas melaporkan hasilnya pada Juni 2026.','Dinas SDA measured the GPS network in 2023 and reported these results in June 2026.');
      const cat=unknown?'gap':id[0]==='F'?'scenario':/official|reported project/.test(r.evidence_type)?'official':'instrument';
      return {title:pick(metrics[r.metric]),code:id,summary,category:cat,url:r.source_url,
        prompt:L('Pengukuran atau kesaksian apa yang Anda perlukan untuk membaca angka ini pada satu jalan?','What measurement or account would let you read this number at the scale of one street?')};
    }
    if(extraRecords[id]){
      const r=extraRecords[id];return {title:pick(r.title),summary:pick(r.summary),prompt:pick(r.prompt),
        category:r.type,code:id,url:r.url,source:r.source};
    }
    return null;
  }

  function header(title,eyebrow){
    const head=el('header','field-head');
    const label=el('div','field-head-text');label.append(el('p','field-kicker',eyebrow));
    const heading=el('h2','field-title',title);heading.id='field-title';heading.dataset.fieldTitle='';heading.tabIndex=-1;
    label.append(heading);const close=makeButton('field-close','×','close');
    close.setAttribute('aria-label',L('Tutup catatan','Close field note'));head.append(label,close);
    return head;
  }
  function comparison(key){
    const g=words.get(key);if(!g)return null;
    const core=termReadings[key];
    const block=el('section','field-comparison');block.dataset.fieldTerm=key;
    const pair=el('dl','field-pair');
    const local=el('div','field-word-local');
    local.append(el('dt','',L('Istilah setempat','Local term')),el('dd','',g.term));
    const flat=el('div','field-word-flat');flat.dataset.fieldLiteral='';
    flat.append(el('dt','',L('Terjemahan singkat','Short translation')),
      el('dd','',core?.flat||g.english_cultural_translation));
    const english=flat.querySelector('dd');english.lang='en';
    pair.append(local,flat);block.append(pair);
    const exp=el('p','field-local-meaning',core?pick(core.local):(lang==='en'?g.english_cultural_translation:glossaryId[g.i][0]));
    exp.dataset.fieldContext='';block.append(exp);
    block.append(el('h3','field-sub',L('Apa yang hilang dalam terjemahan?','What gets erased in translation?')),
      el('p','field-erasure',core?pick(core.erased):(lang==='en'?g.ecocritical_note:glossaryId[g.i][1])));
    return block;
  }
  function boundary(){
    return el('p','field-boundary',pick(stagingNote));
  }
  function drawRecord(){
    const r=summaryRecord();if(!r)return;
    const body=el('div','field-body');body.tabIndex=0;
    body.setAttribute('aria-label',L('Isi catatan yang dapat digulir','Scrollable field note'));
    if(r.word){
      currentWord=coreTerms.includes(r.word)?r.word:null;
      const split=comparison(r.word);if(split)body.append(split);
    }
    if(!words.has(recordId)){
      body.append(el('h3','field-sub',L('Apa isi catatan ini','What this record says')),el('p','field-takeaway',r.summary));
    }
    const prompt=el('section','field-reading-prompt');prompt.append(
      el('h3','field-sub',L('Coba pikirkan','Something to think about')),el('p','',r.prompt));
    body.append(prompt);
    const citations=el('div','field-citations');
    citations.append(el('span','field-citation-code',r.code),sourceLink(r.url,r.source));
    if(r.word && words.get(r.word)?.source_url!==r.url){
      citations.append(sourceLink(words.get(r.word).source_url,L('Sumber kosakata','Vocabulary source')+' · '+words.get(r.word).term));
    }
    body.append(citations,boundary());
    const foot=el('footer','field-foot');
    if(recordBack)foot.append(makeButton('field-ink-link',L('← Kembali','← Back'),'back'));
    foot.append(makeButton('field-full',L('Sumber dan batas data ↗','Sources and limits ↗'),'full'));
    const title=termReadings[recordId]?pick(termReadings[recordId].heading):r.title;
    panel.replaceChildren(header(title,pick(badgeText[r.category])),body,foot);
  }
  function listTerms(discovered,includeFound=true){
    const list=el('ul','field-checklist');
    for(const key of coreTerms){
      const found=discovered.has(key);if(found&&!includeFound)continue;
      const li=el('li','');const b=makeButton('field-check','',found?'review':'jump',key);
      b.setAttribute('aria-label',(found?L('Baca kembali','Read again'):L('Kunjungi tempat','Visit stop'))+' · '+termReadings[key].term);
      const status=el('span','field-check-status',found?'✓':'○');status.ariaHidden='true';
      b.append(status,el('strong','',termReadings[key].term),el('span','field-check-action',found?L('Baca ↗','Read ↗'):L('Kunjungi ↗','Visit ↗')));
      li.append(b);list.append(li);
    }return list;
  }
  function tabs(){
    const nav=el('nav','field-tabs');
    nav.setAttribute('aria-label',L('Koleksi jejak','Trail collections'));
    for(const [key,label] of [['notebook',L('4 Kata','4 Words')],['library',L('Sumber data','Sources')]]){
      const tab=makeButton('field-tab',label,key);
      if(key===mode)tab.setAttribute('aria-current','page');
      nav.append(tab);
    }
    return nav;
  }
  function trailHeader(){
    return header(L('Kata yang sudah kamu baca','Words you have read'),L('Catatan jalan','Walk notes')+' · '+gathered().size+'/4');
  }
  function drawNotebook(){
    const discovered=gathered(),body=el('div','field-body');body.tabIndex=0;
    body.append(listTerms(discovered));
    if(state.journey?.finished||discovered.size>=4||chapter()===3){
      body.append(makeButton('field-ink-link',L('Buka sintesis','Open the synthesis'),'synthesis'));
    }
    panel.replaceChildren(trailHeader(),tabs(),body);
  }
  function drawLibrary(keepScroll){
    // Keep the current archive page and scroll position when the locale changes.
    if(keepScroll && panel.querySelector('.embedded-archive')){
      panel.querySelector('.field-head').replaceWith(trailHeader());
      panel.querySelector('.field-tabs').replaceWith(tabs());
      return;
    }
    const container=el('div','field-library');
    panel.replaceChildren(trailHeader(),tabs(),container);
    getArchive()?.mount(container,libraryKey,libraryBack);
  }
  function drawSynthesis(){
    const discovered=gathered(),body=el('div','field-body');body.tabIndex=0;
    body.append(el('h3','field-sub',L('Empat kata yang kamu kumpulkan','The four words you collected')),
      el('p','field-takeaway',L('Tris adalah kerja memilah dan menimbang ikan. Di Kampung Pojok, banjir rob memutus jembatan dan pekerja harus naik perahu memutar untuk sampai ke kapal.','Tris is the work of sorting and weighing fish. In Kampung Pojok, banjir rob forced workers to take a boat the long way round to reach their vessels.')),
      el('p','',L('Rumah panggung mengingatkan kita pada kehidupan sehari-hari di kolong rumah, seperti yang dicatat di Kamal Muara. Langgar adalah ruang ibadah kecil, berbeda dari masjid. Kamus mencatat katanya, sedangkan letak paviliunnya di jalur ini dipilih kurator.','Rumah panggung points to daily life under the raised floor, as recorded in Kamal Muara. A langgar is a small prayer house, different from a mosque. Dictionaries record the word, and the curator chose where its pavilion stands on this path.')),
      el('h3','field-sub',L('Apa yang bisa dan tidak bisa dikatakan angka?','What the numbers can and cannot say')),
      el('p','',L('Sepuluh catatan iklim di arsip ini masih kosong. Mengisinya dengan nol akan memberi kesan pasti yang palsu. Untuk Sunda Kelapa pada 2045, angka +117 cm adalah muka air pasang yang diandaikan, dihitung dari rata-rata muka laut (MSL) 2021. Ini bukan prakiraan kedalaman banjir di tiap jalan.','Ten climate records in this archive are still blank, and filling them with zeroes would fake certainty. For Sunda Kelapa in 2045, +117 cm is a conditional high-tide level above 2021 mean sea level (MSL). It is not a flood-depth forecast for any street.')));
    const references=el('div','field-inline-links');
    for(const [key,title] of [['C04',L('Perahu Pojok','Pojok boat access')],['F-03',L('Skenario +117 cm (2045)','The +117 cm scenario (2045)')],['gaps',L('10 celah data','10 evidence gaps')]]){
      references.append(makeButton('field-ink-link',title+' ↗','source',key));
    }
    body.append(references,el('h3','field-sub',L('Kata yang sudah kamu baca','Words you have read')+' · '+discovered.size+'/4'),listTerms(discovered));
    body.append(makeButton('field-ink-link',L('Berikutnya: modul Pekalongan (rencana) ↗','Next: a Pekalongan module (planned) ↗'),'source','T-01'));
    const actions=el('div','field-exit-actions');
    for(const [a,t] of [['map',L('Peta GIS','GIS map')],['archive',L('Semua sumber','All sources')],['replay',L('Jalan lagi','Walk again')]]){
      actions.append(makeButton('field-ink-link',t,a));
    }
    const foot=el('footer','field-synthesis-foot');foot.append(actions);
    panel.replaceChildren(header(L('Yang kamu bawa pulang','What you take with you'),L('Anjungan 2045','2045 overlook')),body,foot);
  }
  function render(keepScroll=false){
    currentWord=null;
    const previous=keepScroll?panel.querySelector('.field-body')?.scrollTop:0;
    panel.dataset.fieldMode=mode;panel.lang=lang;
    if(mode==='record')drawRecord();else if(mode==='notebook')drawNotebook();else if(mode==='library')drawLibrary(keepScroll);else if(mode==='synthesis')drawSynthesis();
    const body=panel.querySelector('.field-body');if(body&&previous)body.scrollTop=previous;

  }
  function show(next){
    if(panel.hidden){returnFocus=document.activeElement;panel.hidden=false;document.body.classList.add('field-reading')}
    mode=next;render();
    if(returnFocus?.matches(':focus-visible')&&returnFocus!==document.body){
      panel.querySelector('#field-title')?.focus({preventScroll:true});
    }
  }
  function open(id,back=null){
    recordBack=back;
    if(typeof id==='object'&&id?.name){landmark=id;recordId='OSM-'+id.id;}
    else{
      const key=canonical(id);
      if(!key||(!anchors.has(key)&&!words.has(key)&&!records.has(key)&&!extraRecords[key]))return false;
      landmark=null;recordId=key;
    }
    show('record');
    if(currentWord&&!gathered().has(currentWord))onDiscover(currentWord);
    return true;
  }
  function close(){
    if(panel.hidden)return;
    const hadFocus=panel.contains(document.activeElement);
    panel.hidden=true;panel.replaceChildren();libraryBack=recordBack=null;
    document.body.classList.remove('field-reading');
    mode=null;recordId=null;landmark=null;currentWord=null;
    if(hadFocus){
      const visible=node=>node?.isConnected&&node.getClientRects().length;
      const target=visible(returnFocus)?returnFocus:['#guide-next','#inspect','#notebook-button','#tools-toggle'].map(selector=>document.querySelector(selector)).find(visible);
      target?.focus({preventScroll:true});
    }
    onClose();
  }
  function setLanguage(next){
    if(!['id','en'].includes(next)||lang===next)return;lang=next;if(!panel.hidden)render(true);
  }
  function update(next){
    if(!next)return;state=next;
    if(next.lang)setLanguage(next.lang);
    const key=[next.zone,next.journey?.finished,(next.journey?.discovered||[]).join(',')].join(':');
    if(signature!==key){signature=key;if(mode==='notebook'||mode==='synthesis')render(true)}
  }
  function here(){
    if(mode==='notebook')return ()=>notebook();
    if(mode==='synthesis')return ()=>synthesis();
    if(mode==='record'){const id=landmark||recordId,back=recordBack;return ()=>open(id,back);}
    return null;
  }
  function library(key='index',fromTab=false){
    if(!getArchive()){onFullRecord(key);return;}
    libraryBack=fromTab?null:here();libraryKey=key;recordId=null;landmark=null;show('library');
  }
  function notebook(next){if(next)update(next);recordId=null;landmark=null;show('notebook')}
  function synthesis(next){if(next)update(next);recordId=null;landmark=null;show('synthesis')}
  panel.addEventListener('click',event=>{
    const b=event.target.closest('[data-field-action]');if(!b)return;
    const action=b.dataset.fieldAction,v=b.dataset.value;
    switch(action){
      case 'close':close();break;
      case 'full': onFullRecord(landmark||recordId);break;
      case 'jump': onJumpTerm(v);break;
      case 'review':open(v,here());break;
      case 'back':recordBack?.();break;
      case 'source':library(v);break;
      case 'library':if(mode!=='library')library('index',true);break;
      case 'notebook':if(mode!=='notebook')notebook();break;
      case 'synthesis':synthesis();break;
      case 'map': onMap();break;
      case 'archive':onArchive('index');break;
      case 'climate':onArchive('climate');break;
      case 'replay':onReplay();break;
    }
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!panel.hidden&&!document.querySelector('dialog[open],#chapter-trigger[aria-expanded="true"]')){
      close();e.preventDefault();
    }
  });
  return {open,close,setLanguage,notebook,library,synthesis,update,current:()=>recordId||mode,isOpen:()=>!panel.hidden,
    bounds:()=>panel.hidden?[]:[panel.getBoundingClientRect()]};
}
