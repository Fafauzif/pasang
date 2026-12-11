import {displayPlace,evidenceLabels as badges,glossaryCategory,stagingNote} from './fieldData.js';
import {zones,anchorIdTitles,anchorLimits,anchorPrompts,glossaryId,glossaryRegisters,metrics,climateId} from './storyData.js';

const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const boundary='[UNVERIFIED / AUTHORED FICTION BOUNDARY]';
const dataDir=new URL('../data/',import.meta.url);
const figDir=new URL('../assets/figures/',import.meta.url);
const urls=['grounded_cultural_ledger','bilingual_glossary','climate_parameters','building_elevation_stats','sentinel2_change_metrics','climate_baseline_vs_recent','muara_baru_aerial_twin'];
const sectionNames={index:['Indeks bukti','Evidence index'],zones:['Bab pesisir','Coastal chapters'],anchors:['Catatan budaya','Cultural ledger'],glossary:['Glosarium pesisir','Coastal glossary'],climate:['Catatan iklim','Climate records'],gis:['GIS & satelit','GIS & satellite'],landmarks:['Bangunan bernama','Named landmarks']};
const shortSections=['zones','anchors','glossary','climate','gis'];
const glossaryKey=t=>t==='banjir rob'?'rob':t.startsWith('TPI (')?'TPI':t;
const officialC=new Set(['C01','C02','C06','C07','C08','C13']);
const absoluteSource=(url)=>{if(!url)return null;const r=new URL(url,location.href);return /^https?:$/.test(r.protocol)?r.href:null};
const datumId={'mean sea level, as stated by Dinas SDA':'Muka laut rata-rata menurut Dinas SDA','lowest low water level (LLWL)':'Muka air terendah (LLWL)','above sea level, specific datum unstated':'Di atas muka laut, datum rinci tidak disebutkan','lowest seawater level, as described':'Muka laut terendah menurut laporan','2021 mean sea level':'Muka laut rata-rata tahun 2021','mean sea level':'Muka laut rata-rata'};
const placeId=s=>s.replace('Luar Batang and Kampung Akuarium','Luar Batang dan Kampung Akuarium').replace('Pasar Ikan and Sunda Kelapa','Pasar Ikan dan Sunda Kelapa').replace('; comparator',' (pembanding)');
const periodId=s=>s.replaceAll(' to ',' hingga ').replaceAll(' and ',' dan ').replace('1990s','1990-an').replace('series shown','dalam deret').replace('reported ','dilaporkan ').replace(', disclosed June 2026',', dilaporkan Juni 2026').replace(', 21:00 WIB update',', pembaruan pukul 21.00 WIB').replace('2019 plan','rencana 2019').replace('2045 relative to 2021','2045 relatif terhadap 2021').replace('2021 fitted tide used in 2045 scenario','Pasang hasil pencocokan 2021 dalam skenario 2045');
const unitId=u=>u?.replace('/year','/tahun')||'';

export async function createArchive({lang='id',onChange=()=>{},onLanguage=()=>{},onZone=null}={}){
  const [anchors,glossary,climate,elev,satellite,series,twin]=await Promise.all(urls.map(async n=>{
    const res=await fetch(new URL(n+'.json',dataDir));if(!res.ok)throw new Error('Archive: '+n+' '+res.status);return res.json();
  }));
  const records=new Map(Object.values(climate).filter(Array.isArray).flat().map(r=>[r.id,r]));
  const cultural=new Map(anchors.map(a=>[a.id,a]));
  const terms=new Map(glossary.map((g,i)=>[glossaryKey(g.term),{...g,i}]));
  const pins=new Map(twin.named_buildings.map(p=>['OSM-'+p.id,p]));
  const dialog=document.createElement('dialog');
  const embedded=document.createElement('div');embedded.className='embedded-archive';
  let root=dialog,backToNote=null;
  dialog.id='evidence-dialog'; dialog.setAttribute('aria-labelledby','ev-title');
  (document.getElementById('archive-root')||document.body).append(dialog);
  let key='index',stack=[],query='',priorFocus;
  const L=(id,en)=>lang==='en'?en:id;
  const pick=pair=>pair[lang==='en'?1:0];
  const num=v=>new Intl.NumberFormat(lang==='en'?'en-US':'id-ID',{maximumFractionDigits:3}).format(v);
  const recordBtn=(k,label,cls='ev-link')=>'<button type="button" class="'+cls+'" data-record="'+E(k)+'">'+label+'</button>';
  const h=(title,eyebrow='')=>(eyebrow?'<p class="ev-kicker">'+E(eyebrow)+'</p>':'')+'<h2 id="ev-title" tabindex="-1">'+E(title)+'</h2>';
  const sub=t=>'<h3 class="ev-sub">'+E(t)+'</h3>';
  const facts=items=>'<dl class="ev-facts">'+items.map(([k,v])=>'<div><dt>'+E(k)+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>';
  const badge=b=>'<div class="ev-badge ev-b-'+b+'"><i aria-hidden="true"></i>'+E(pick(badges[b]))+'</div>';
  const fiction=()=>'<aside class="ev-bound"><strong>'+L('Mengenai adegan','About the staging')+'</strong><span>'+E(pick(stagingNote))+'</span></aside>';
  const source=(url,title=null)=>{const href=absoluteSource(url);return href?'<div class="ev-source"><small>'+L('Sumber','Source')+'</small><a href="'+E(href)+'" target="_blank" rel="noopener noreferrer">'+E(title||new URL(href).hostname.replace(/^www\./,''))+' <span aria-hidden="true">↗</span></a></div>':'<div class="ev-source">'+L('Sumber langsung belum tersedia.','No direct source supplied.')+'</div>'};
  const local=(name,title)=>source(new URL(name,dataDir),title);
  const para=s=>'<p>'+E(s)+'</p>';
  const aliasList=[...terms.entries()].map(([k,g])=>[k,k==='rob'?'banjir rob':k==='TPI'?'TPI':g.term]).concat([['rob','rob']]).sort((a,b)=>b[1].length-a[1].length);
  const rx=new RegExp('\\b('+aliasList.map(e=>e[1]).join('|')+')\\b','gi');
  function linked(s){
    return E(s).replace(rx,word=>{const pair=aliasList.find(e=>e[1].toLowerCase()===word.toLowerCase());return recordBtn(pair[0],word,'ev-term')});
  }
  const row=(id,code,title,note='')=>recordBtn(id,'<span class="ev-code">'+E(code)+'</span><span><b>'+E(title)+'</b>'+(note?'<small>'+E(note)+'</small>':'')+'</span><i aria-hidden="true">↗</i>','ev-row');
  const rows=items=>'<div class="ev-rows">'+items.join('')+'</div>';
  const readTitle=a=>lang==='en'?a.title:anchorIdTitles[Number(a.id.slice(1))-1];
  const place=r=>lang==='en'?displayPlace(r.place):climateId[r.id][0];
  const val=r=>r.value==null?L('Belum terverifikasi','Unverified'):num(r.value)+' '+(lang==='en'?(r.unit||''):unitId(r.unit));
  const recordRow=id=>{
    if(cultural.has(id)){const a=cultural.get(id);return row(id,id,readTitle(a),lang==='en'?a.place:placeId(a.place))}
    if(/^G\d{2}$/.test(id)){
      const g=glossary[Number(id.slice(1))-1];return row(glossaryKey(g.term),id,g.term,lang==='en'?g.english_cultural_translation:glossaryId[Number(id.slice(1))-1][0]);
    }
    if(records.has(id)){const r=records.get(id);return row(id,id,pick(metrics[r.metric]),place(r)+' · '+val(r))}
    const extra=extras()[id];return row(id,id,pick(extra.title));
  };
  function extras(){return {
    'S-01':{title:['Rembesan Muara Baru','Seepage in Muara Baru'],badge:'official',
      body:['Pada 6 Agustus 2026, Beritajakarta memberitakan persiapan solusi atas rembesan air di Muara Baru. Lokasi rembesan dalam adegan merupakan ilustrasi. Catatan ini tidak menetapkan kedalaman di rumah pompa.','On 6 August 2026, Beritajakarta reported preparations to address water seepage in Muara Baru. The scene illustrates seepage. This record supplies no depth at the pump station.'],url:'https://m.beritajakarta.id/read/154583/sda-jakut-siapkan-solusi-atasi-rembesan-air-di-muara-baru',citation:'Karyati · Beritajakarta · 2026'},
    'T-01':{title:['Membaca Pekalongan','Reading Pekalongan'],badge:'author',
      body:['Untuk modul Pekalongan, siapa yang menentukan rute, istilah, dan bukti yang masuk arsip? Kajian Saputra dkk. membahas peran pengetahuan dan kuasa dalam respons bencana pesisir di Pekalongan. Rancang arsip baru bersama warga dan uji sumber, izin, serta datum di tempat itu. Angka Sunda Kelapa berlaku dalam skenario studi Jakarta.','For a Pekalongan module, who would choose the route, vocabulary and evidence? Saputra and colleagues examine knowledge and power in responses to coastal disaster in Pekalongan. Build a new ledger with residents and verify its sources, permissions and local vertical datum. The Sunda Kelapa figures belong to the Jakarta scenario.'],url:'https://doi.org/10.1002/geo2.70006',citation:'Saputra et al. · Geo · 2025'}
  }}
  function index(){
    const opts=[
      ['zones','01',pick(sectionNames.zones),L('Empat titik baca di sepanjang koridor','Four reading stops along the corridor')],
      ['anchors','02',pick(sectionNames.anchors),L('15 catatan sejarah dan kehidupan pesisir','15 records of coastal history and daily life')],
      ['glossary','03',pick(sectionNames.glossary),L('15 istilah dan catatan penerjemahan','15 terms with notes on translation')],
      ['climate','04',pick(sectionNames.climate),L('37 catatan pengukuran, prakiraan, dan batas bukti','37 measurements, forecasts and evidence limits')],
      ['gis','05',pick(sectionNames.gis),L('Citra, elevasi, iklim, dan bangunan bernama','Imagery, elevation, climate and named landmarks')]];
    return h(pick(sectionNames.index),L('Arsip pesisir · Modul 01','Coastal archive · Module 01'))+'<p class="ev-lede">'+L('Telusuri pesisir melalui sumber, kata, dan tempat. Setiap entri menunjukkan jangkauan buktinya.','Explore the coast through sources, words and places. Each entry identifies what its evidence can establish.')+'</p>'+rows(opts.map(x=>row(...x)));
  }
  function zone(i){
    const z=zones[i];return h(pick(z.title),'0'+(i+1)+' / 04 · '+z.place)+badge('author')+'<p class="ev-lede">'+linked(pick(z.text))+'</p>'+fiction()+(onZone&&!document.body.classList.contains('has-no-webgl')?'<button class="ev-visit" data-action="visit">'+L('Kunjungi bab','Visit chapter')+' ↗</button>':'')+sub(L('Bukti terkait','Linked evidence'))+rows(z.ids.map(recordRow));
  }
  function anchor(a){
    const i=Number(a.id.slice(1))-1;
    return h(readTitle(a),a.id+' / '+(lang==='en'?a.place:placeId(a.place)))+badge(officialC.has(a.id)?'official':'field')+
      '<p class="ev-lede">'+linked(a['summary_'+lang])+'</p>'+source(a.source_url)+sub(L('Jangkauan bukti','Scope of evidence'))+
      '<p>'+linked(lang==='en'?a.claim_boundary.split('[UNVERIFIED')[0].trim():anchorLimits[i])+'</p>'+sub(L('Pertanyaan pembaca','A question to carry'))+
      '<p class="ev-reading">'+linked(pick(anchorPrompts[i]))+'</p>'+fiction();
  }
  function gloss(g){
    const i=g.i;
    return h(g.term,'G'+String(i+1).padStart(2,'0')+' / '+pick(sectionNames.glossary))+badge(glossaryCategory(i))+
      '<p class="ev-lede" lang="'+lang+'">'+E(lang==='en'?g.english_cultural_translation:glossaryId[i][0])+'</p>'+
      facts([['English',E(g.english_cultural_translation)],['Indonesia',E(glossaryId[i][0])],[L('Pemakaian','Register'),E(lang==='en'?g.language:glossaryRegisters[i])]])+
      sub(L('Catatan ekokritik','Ecocritical note'))+para(lang==='en'?g.ecocritical_note:glossaryId[i][1])+source(g.source_url)+fiction();
  }
  function parameter(r){
    const id=r.id,un=r.value==null,tr=climateId[id],b=un?'gap':id[0]==='F'?'scenario':(/official|reported project/.test(r.evidence_type)?'official':'instrument');
    const missing=L('Tidak dilaporkan','Unreported');
    const method=(lang==='en'?r.method:tr[1])||missing;
    const datum=(lang==='en'?r.datum:datumId[r.datum])||missing;
    const unc=r.uncertainty?(r.uncertainty.plus_minus?'± '+num(r.uncertainty.plus_minus)+' '+(lang==='en'?r.uncertainty.unit:unitId(r.uncertainty.unit))+' · '+L('tingkat kepercayaan tidak disebutkan','confidence level unspecified'):'RMSE '+num(r.uncertainty.fit_rmse)+' m · '+L('galat pencocokan harmonik','harmonic fit error')):missing;
    const raw=r.claim_boundary?.replace(boundary,'').trim();
    const scope=id==='F-03'?L('Di Sunda Kelapa, +117 cm adalah skenario muka air pasang tahun 2045 terhadap muka laut rata-rata (MSL) 2021. Kedalaman di jalan perlu bukti setempat.','At Sunda Kelapa, +117 cm is the conditional 2045 high-tide level relative to 2021 mean sea level (MSL). Street depths require local evidence.'):lang==='en'?(raw||'The supplied record specifies the method and uncertainty above.'):tr[2];
    return h(pick(metrics[r.metric]),id+' / '+place(r))+badge(b)+'<p class="ev-value">'+E(val(r))+'</p>'+facts([
      [L('Lokasi','Place'),E(place(r))],[L('Periode','Period'),E(lang==='en'?r.period:periodId(r.period))],[L('Metode','Method'),E(method)],[L('Acuan vertikal','Vertical datum'),E(datum)],[L('Ketidakpastian','Uncertainty'),E(unc)]
    ])+sub(L('Jangkauan bukti','Scope of evidence'))+para(scope)+source(r.source_url)+fiction();
  }
  function climateList(){
    return h(pick(sectionNames.climate),L('37 entri · Iklim dan pesisir','37 entries · Climate and coast'))+para(L('Bandingkan lokasi, periode, dan datum yang sesuai. Nilai kosong menandai bukti yang belum tersedia.','Match location, period and vertical datum before comparing records. A missing value marks an evidence gap.'))+
      [[climate.Past_1990s,L('Arsip 1990-an','1990s archive')],[climate.Present_2026,L('Catatan hingga 2026','Records through 2026')],[climate.Projected_2045,L('Skenario 2045','2045 scenario')]].map(([arr,label])=>'<details class="ev-group" open><summary>'+E(label)+' <small>'+arr.length+'</small></summary>'+rows(arr.map(r=>recordRow(r.id)))+'</details>').join('');
  }
  const figure=(file,caption,alt)=>'<figure class="ev-figure"><a href="'+new URL(file,figDir).href+'" target="_blank" rel="noopener noreferrer" aria-label="'+E(L('Buka gambar ukuran penuh','Open full-size figure')+' · '+caption)+'"><img loading="lazy" alt="'+E(alt)+'" src="'+new URL(file,figDir).href+'"></a><figcaption>'+E(caption)+'</figcaption></figure>';
  function gis(){
    return h(pick(sectionNames.gis),L('Atlas pengamatan · Jakarta Utara','Observational atlas · North Jakarta'))+
      rows([row('landmarks','OSM',pick(sectionNames.landmarks),L('Cari 116 nama pada peta','Search 116 names on the map'))])+badge('instrument')+
      sub('Sentinel-2 · 2018 / 2025')+para(L('Bagian piksel yang memenuhi MNDWI > 0 turun dari '+num(satellite.water_mndwi_gt0_pct_early)+'% ke '+num(satellite.water_mndwi_gt0_pct_late)+'%. Ambang spektral ini mengelompokkan permukaan air. Perbandingan dua citra tidak mengisolasi penyebab perubahan.','Pixels meeting MNDWI > 0 fell from '+num(satellite.water_mndwi_gt0_pct_early)+'% to '+num(satellite.water_mndwi_gt0_pct_late)+'%. This spectral threshold classifies water surfaces. Two mosaics alone cannot establish the cause of change.'))+
      figure('muara_baru_sentinel2_comparison.png',L('Dua mosaik RGB, indeks air 2025, dan selisih indeks.','Two RGB mosaics, the 2025 water index, and index change.'),L('Empat panel citra pesisir Muara Baru pada 5 April 2018 dan 26 Agustus 2025. Bagian piksel terklasifikasi air turun 2,06 poin persentase.','Four panels of the Muara Baru coast on 5 April 2018 and 26 August 2025. The share classified as water fell 2.06 percentage points.'))+
      facts([[L('Awan lokal','Local cloud'),num(satellite.early_local_cloud_pct)+'% / '+num(satellite.late_local_cloud_pct)+'%'],['NDVI > 0.25',num(satellite.vegetation_ndvi_gt025_pct_early)+'% / '+num(satellite.vegetation_ndvi_gt025_pct_late)+'%'],['NDBI > 0',num(satellite.built_ndbi_gt0_pct_early)+'% / '+num(satellite.built_ndbi_gt0_pct_late)+'%']])+local('sentinel2_change_metrics.json','Sentinel-2 L2A · MNDWI / NDVI / NDBI')+
      sub(L('Bangunan dan elevasi','Buildings and elevation'))+para(L('Model ini memasangkan tapak bangunan OpenStreetMap dengan sampel elevasi Copernicus DEM. Hitungan berikut bersifat kumulatif. Elevasi sampel tidak menentukan kedalaman banjir atau elevasi lantai.','This model pairs OpenStreetMap building footprints with Copernicus DEM samples. These counts are cumulative. A sampled elevation cannot establish flood depth or floor height.'))+
      figure('muara_baru_building_exposure_map.png','OpenStreetMap × Copernicus DEM',L('Peta 5.170 tapak bangunan yang diwarnai menurut elevasi sampel.','Map of 5,170 building footprints coloured by sampled elevation.'))+
      facts(['0','1','2'].map((n,i)=>['≤ '+(i?'+':'')+n+' m',num(elev['at_or_below_'+n+'m'])+' / '+num(elev.total_buildings)+' · '+num(elev['at_or_below_'+n+'m_pct'])+'%']))+local('building_elevation_stats.json',L('Tabel paparan elevasi','Elevation exposure table'))+
      sub(L('Iklim pesisir 1990–2026','Coastal climate 1990–2026'))+para(L('Suhu rata-rata bergerak dari 26,18 °C (1990–1999) ke 27,08 °C (2017–2026) dalam reanalisis ERA5. Tahun 2026 memuat 335 hari. Rata-rata hujan periode akhir hanya memakai 2017–2025.','ERA5 reanalysis gives a mean temperature of 26.18 °C for 1990–1999 and 27.08 °C for 2017–2026. The 2026 row covers 335 days. Recent rainfall averages use 2017–2025.'))+
      figure('muara_baru_climate_1990_2026.png','Open-Meteo · ERA5',L('Grafik hari hujan lebat dan suhu rata-rata menurut tahun. Pada 2025, curah hujan mencapai 3.003,9 mm.','Annual rain-day counts and mean temperature. Precipitation reached 3,003.9 mm in 2025.'))+
      facts([[L('Suhu rata-rata','Mean temperature'),'+'+num(series.temp_shift_c)+' °C'],[L('Hari hujan ≥20 mm¹','Rain days ≥20 mm¹'),num(series['1990_1999_avg_extreme_rain_days'])+' → '+num(series['2017_2025_avg_extreme_rain_days'])],[L('Curah hujan tahunan','Annual precipitation'),num(series['1990_1999_avg_precip_mm'])+' → '+num(series['2017_2025_avg_precip_mm'])+' mm']])+
      '<p class="ev-note">'+L('¹ Grafik menuliskan ≥20 mm dan judul kolom CSV menuliskan gt20mm. Nilai disajikan sesuai berkas sumber.','¹ The figure labels this threshold ≥20 mm. The CSV header reads gt20mm. Values follow the supplied summary.')+'</p>'+local('climate_baseline_vs_recent.json',L('Ringkasan iklim','Climate summary'))+local('muara_baru_annual_climate_1990_2026.csv',L('Deret tahunan lengkap (CSV)','Full annual series (CSV)'))+fiction();
  }
  function landmark(p){
    return h(displayPlace(p.name),'OSM / '+p.id)+badge('instrument')+facts([[L('Elevasi DEM','DEM elevation'),E(num(p.elev_m))+' m'],[L('Luas tapak OSM','OSM footprint area'),E(num(p.area_m2))+' m²'],[L('Tag peta','Map tag'),'<code>'+E(p.type||L('Tanpa tag','Untagged'))+'</code>']])+para(L('Nama dan tapak mengikuti OpenStreetMap. Sampel DEM menunjukkan elevasi medan pada model ini. Survei tapak diperlukan untuk mengetahui tinggi lantai atau kedalaman air di gedung.','The name and footprint come from OpenStreetMap. The DEM sample describes terrain elevation in this model. Floor height and water depth at the building would require site measurements.'))+local('muara_baru_aerial_twin.json','© OpenStreetMap contributors · Copernicus DEM')+fiction();
  }
  function pinRows(){
    const filtered=Array.from(pins.entries()).filter(([,p])=>displayPlace(p.name).toLowerCase().includes(query.toLowerCase()));
    return '<p class="ev-note" aria-live="polite">'+filtered.length+' '+L('hasil','results')+'</p>'+rows(filtered.map(([k,p])=>row(k,'OSM',displayPlace(p.name),num(p.elev_m)+' m · DEM')));
  }
  function page(){
    if(key==='index')return index();
    if(key==='zones')return h(pick(sectionNames.zones),'01 / 04')+rows(zones.map((z,i)=>row('Z0'+(i+1),'0'+(i+1),pick(z.title),z.place)));
    if(key==='anchors')return h(pick(sectionNames.anchors),'C01 / C15')+rows(anchors.map(a=>recordRow(a.id)));
    if(key==='glossary')return h(pick(sectionNames.glossary),'G01 / G15')+rows(glossary.map((g,i)=>row(glossaryKey(g.term),'G'+String(i+1).padStart(2,'0'),g.term,lang==='en'?g.english_cultural_translation:glossaryId[i][0])));
    if(key==='climate')return climateList();
    if(key==='gaps'){
      const missing=Array.from(records.values()).filter(record=>record.value===null);
      return h(L('Sepuluh celah data','Ten evidence gaps'),pick(sectionNames.climate))+para(L('Sumber belum menetapkan nilai untuk sepuluh entri ini. Setiap catatan menjelaskan bukti yang masih dibutuhkan.','The sources supply no value for these ten entries. Each record explains what further evidence is needed.'))+rows(missing.map(record=>recordRow(record.id)));
    }
    if(key==='gis')return gis();
    if(key==='landmarks')return h(pick(sectionNames.landmarks),'GIS / OpenStreetMap')+'<label class="ev-search">'+L('Cari nama bangunan','Find a building by name')+'<input type="search" value="'+E(query)+'" id="ev-search" autocomplete="off"></label><div id="ev-pinrows">'+pinRows()+'</div>';
    if(/^Z0[1-4]$/.test(key))return zone(Number(key.slice(-1))-1);
    if(cultural.has(key))return anchor(cultural.get(key));
    if(terms.has(key))return gloss(terms.get(key));
    if(records.has(key))return parameter(records.get(key));
    if(pins.has(key))return landmark(pins.get(key));
    if(extras()[key]){const e=extras()[key];return h(pick(e.title),key)+badge(e.badge)+'<p class="ev-lede">'+linked(pick(e.body))+'</p>'+source(e.url,e.citation)+fiction()}
    return index();
  }
  function close(){if(dialog.open)dialog.close()}
  function render({focus=true,y=0}={}){
    root.lang=lang;
    const nav='<header class="ev-bar"><button class="ev-home" type="button" data-record="index" aria-label="'+pick(sectionNames.index)+'"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3zm9 2v15"/></svg>PASANG</button><span>'+L('ARSIP','ARCHIVE')+'</span><div class="ev-actions"><button type="button" data-action="language" aria-label="'+L('Read in English','Baca dalam bahasa Indonesia')+'">'+L('EN','ID')+'</button><button type="button" class="ev-cross" data-action="close" aria-label="'+L('Tutup arsip','Close archive')+'">×</button></div></header>'+
      '<nav class="ev-tabs" aria-label="'+L('Koleksi','Collections')+'">'+shortSections.map(k=>'<button type="button" data-record="'+k+'"'+(k===section()?' aria-current="page"':'')+'>'+E(pick(sectionNames[k]))+'</button>').join('')+'</nav>';
    root.innerHTML=(root===dialog?nav:'')+'<div class="ev-scroll"><article class="ev-sheet">'+((key==='index'&&!backToNote)?'':'<button type="button" class="ev-back" data-action="back">← '+L('Kembali','Back')+'</button>')+page()+'</article></div>';
    const disclosure=root.querySelector('.ev-bound');
    if(disclosure&&root===dialog)root.append(disclosure);
    if(focus)root.querySelector('#ev-title')?.focus({preventScroll:true});
    root.querySelector('.ev-scroll').scrollTop=y;
  }
  function section(){
    if(shortSections.includes(key))return key;if(key==='landmarks'||pins.has(key))return 'gis';
    if(records.has(key))return 'climate';if(terms.has(key))return 'glossary';if(cultural.has(key))return 'anchors';
    if(/^Z0/.test(key)||extras()[key])return 'zones';return '';
  }
  function normalize(k){
    if(k?.id && k?.name)return 'OSM-'+k.id;
    if(/^G\d{2}$/.test(k)){const g=glossary[Number(k.slice(1))-1];if(g)return glossaryKey(g.term);}
    return k==='banjir rob'?'rob':k;
  }
  function route(k){
    k=normalize(k);
    if(k===key && root.querySelector('.ev-scroll'))return;
    stack.push({key,y:root.querySelector('.ev-scroll')?.scrollTop||0});
    key=k;render();
  }
  function open(k='index'){
    root=dialog;
    if(dialog.open){route(k);return;}
    backToNote=null;priorFocus=document.activeElement;stack=[];key=normalize(k);
    render({focus:false});dialog.showModal();dialog.querySelector('#ev-title').focus({preventScroll:true});onChange(true);
  }
  function mount(host,k='index',back=null){
    root=embedded;
    host.append(embedded);backToNote=back;stack=[];key=normalize(k);
    render({focus:false});
  }
  function dispatch(e){
    const b=e.target.closest('button');
    if(!b){
      if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}
      return;
    }
    const k=b.dataset.record,a=b.dataset.action;
    if(k){route(k);return;}
    if(a==='close')close();
    if(a==='back'){
      const prev=stack.pop();
      if(!prev && backToNote){backToNote();return;}
      key=prev?.key||(section()&&section()!==key?section():'index');render({y:prev?.y||0});
    }
    if(a==='language'){const next=lang==='en'?'id':'en';setLanguage(next);onLanguage(next);root.querySelector('[data-action="language"]').focus();}
    if(a==='visit'){const i=Number(key.slice(-1))-1;close();onZone?.(i);}
  }
  for(const host of [dialog,embedded]){
    host.addEventListener('click',dispatch);
    host.addEventListener('input',e=>{if(e.target.id==='ev-search'){query=e.target.value;host.querySelector('#ev-pinrows').innerHTML=pinRows();}});
  }
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    dialog.replaceChildren();onChange(false);
    if(priorFocus?.isConnected)priorFocus.focus({preventScroll:true});
  });
  function setLanguage(next){
    if(!['en','id'].includes(next)||next===lang)return;
    lang=next;
    if(dialog.open||embedded.isConnected){const y=root.querySelector('.ev-scroll')?.scrollTop||0;render({y,focus:false});}
  }
  return {open,close,mount,setLanguage,isOpen:()=>dialog.open,openLandmark:p=>{const k='OSM-'+p.id;if(pins.has(k))open(k);}};
}
