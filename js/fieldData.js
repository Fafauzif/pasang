// Editorial comparisons read beside their cited records. The simplified labels
// are examples of translation loss, never evidence of a speaker's own words.
export const coreTerms=['tris','rob','rumah panggung','langgar'];
export const termReadings={
  tris:{
    term:'tris',heading:['Tris di timbangan','Tris at the scales'],flat:'basket',
    shortLoss:['Kerja menyortir dan menimbang ikan.','Sorting and weighing the catch.'],
    local:['Keranjang plastik dari survei pelelangan Muara Baru tahun 2009 untuk menimbang dan memindahkan ikan. Adegan 1990-an di sini meminjam catatan itu untuk memperagakan alur kerjanya.','A plastic basket recorded in the 2009 Muara Baru auction survey for weighing and moving catch. The 1990s dock scene borrows this later record to show how the work moved.'],
    erased:['Kata “basket” hanya menyebut wadahnya. Pekerjaan memilah, menimbang, dan mengangkut hasil tangkapan ikut hilang bersama istilah itu.','“Basket” only names the container, leaving out the sorting, weighing, and hauling.'],
    archive:'C03'
  },
  rob:{
    term:'banjir rob',heading:['Sesudah jembatan rusak','After the bridge gave way'],flat:'tidal flood',
    shortLoss:['Rute memutar menuju kapal kerja.','The detour to a working boat.'],
    local:['Di Kampung Pojok, banjir rob memutus jembatan. Pekerja terpaksa naik perahu untuk menjangkau kapal di balik tanggul.','When tidal floods broke the bridge in Kampung Pojok, workers had to take boats to reach vessels on the far side of the seawall.'],
    erased:['“Tidal flood” hanya menamai air yang naik, tanpa menceritakan rute memutar yang harus ditempuh pekerja untuk mencari nafkah.','“Tidal flood” names the rising water, not the detour workers had to make just to reach their boats.'],
    archive:'C04'
  },
  'rumah panggung':{
    term:'rumah panggung',heading:['Ruang di bawah lantai','The space beneath the floor'],flat:'stilt house',
    shortLoss:['Kehidupan sehari-hari di kolong rumah.','Daily life beneath the floor.'],
    local:['Studi di Kamal Muara mencatat bagaimana rembesan air laut mengubah cara warga memakai kolong rumah panggung Bugis.','A study in Kamal Muara traced how seawater seepage changed the way residents used the space beneath Bugis stilt houses.'],
    erased:['“Stilt house” hanya menggambarkan tiang penyangganya. Aktivitas sehari-hari di kolong dan pergeseran fungsinya tidak ikut terbaca. Kamal Muara di sini dipakai sebagai pembanding.','“Stilt house” points to the posts and misses daily life under the floor. Kamal Muara serves here as a comparison site.'],
    archive:'C14'
  },
  langgar:{
    term:'langgar',heading:['Ruang ibadah kecil','A small prayer house'],flat:'mosque',
    shortLoss:['Skala dan fungsi ruang ibadah kecil.','Scale and use of a small prayer house.'],
    local:['Dalam kosakata Betawi dan Indonesia, langgar adalah ruang ibadah kecil yang berbeda dari masjid. Paviliun di jalur ini sengaja ditempatkan oleh kurator.','In Betawi and Indonesian usage, a langgar is a small prayer house, distinct from a mosque. The pavilion along this path was placed here by the curator.'],
    erased:['Menyamakannya dengan “mosque” menghapus perbedaan skala dan fungsi ruangnya. Daftar cagar budaya memang mencatat Masjid Luar Batang, sementara kamus merekam kata langgar tanpa menunjuk satu titik pun di Muara Baru.','Translating it as “mosque” flattens the difference in scale and use. Heritage records list Luar Batang mosque, while dictionaries attest the word langgar without placing one in Muara Baru.'],
    archive:'C09'
  }
};
export const culturalTerms={
  C01:'perahu',C02:'TPI',C03:'tris',C04:'rob',C05:'perahu',
  C06:'TPI',C08:'perahu',C09:'langgar',C10:'lopi',C11:'pinisi',
  C14:'rumah panggung',C15:'tanggul laut'
};
export const pinLabels={
  C01:['Gerbang pelabuhan','Port gate'],C02:['Pasar ikan modern','Modern fish market'],
  C03:['Keranjang lelang','Auction basket'],C04:['Perahu di balik tanggul','Boat beyond the wall'],
  C05:['Ongkos relokasi','Cost of relocation'],C06:['Pasar Heksagon','Pasar Heksagon'],
  C07:['Gudang Museum Bahari','Maritime warehouses'],C08:['Menara Syahbandar','Harbourmaster’s tower'],
  C09:['Masjid Luar Batang','Luar Batang mosque'],C10:['Lorong kampung','Kampung lane'],
  C11:['Bengkel jaring','Net workshop'],C12:['Kepulangan warga','Residents’ return'],
  C13:['Kampung Susun Akuarium','Kampung Susun Akuarium'],C14:['Kolong rumah panggung','Beneath the stilt house'],
  C15:['Masjid Waladuna','Waladuna mosque'],'N-11':['Genangan Jalan Muara Baru','Muara Baru road flood mark'],
  'N-12':['Genangan gerbang pelabuhan','Port entrance flood mark'],'N-03':['Penurunan Muara Baru','Muara Baru subsidence'],
  'N-04':['Rerata penurunan Jakarta','Jakarta mean subsidence'],'S-01':['Rembesan & pompa','Seepage and the pump'],
  'F-03':['Muka air skenario 2045','2045 scenario water level'],'T-01':['Catatan Pekalongan','Pekalongan research note'],
  tris:['Tris · keranjang ikan','Tris · catch basket'],rob:['Banjir rob','Banjir rob · tidal flooding'],
  langgar:['Langgar · rumah ibadah','Langgar · prayer house'],'rumah panggung':['Rumah panggung','Rumah panggung · stilt house']
};
export function pinLabel(id,lang='id'){
  return pinLabels[id]?.[lang==='en'?1:0]??String(id?.name??id);
}
export const authoredCategory=['Panduan kuratorial','Curatorial guide'];
export const stagingNote=['Adegan dan pertanyaan ini disusun oleh kurator. Kesaksian warga hanya dikutip dari sumber yang tercantum.', 'The scenes and questions here are staged by the curator. Residents’ accounts appear only through the cited sources.'];
export const displayPlace = name => name?.replace(/Pluit Se View/gi,'Pluit Sea View').replace(/Masjid Wal Adhuna/gi,'Masjid Waladuna');
const fieldG=new Set([2,3,4,5,6,7,13]);
export function glossaryCategory(i){
  if(i===7 || (i>=8 && i<=12))return 'lexical';
  return fieldG.has(i)?'field':'official';
}
export const evidenceLabels={
  field:['Catatan lapangan','Field account'],official:['Rekaman resmi','Official record'],
  instrument:['Observasi instrumen','Instrument observation'],scenario:['Skenario bersyarat','Conditional scenario'],
  author:authoredCategory,lexical:['Sumber kosakata','Lexical source'],gap:['Celah data','Evidence gap']
};
export const authoredBoundary='[UNVERIFIED / AUTHORED FICTION BOUNDARY]';
export const extraRecords={
  'S-01':{
    title:['Rembesan Muara Baru','Seepage at Muara Baru'],
    summary:['Pada 6 Agustus 2026, Beritajakarta memberitakan persiapan penanganan rembesan di Muara Baru. Titik rembesan di samping rumah pompa pada adegan ini adalah penempatan kurator.','On 6 August 2026, Beritajakarta reported preparations to handle seepage in Muara Baru. The seepage shown beside the pump house here is a curatorial placement.'],
    prompt:['Bagaimana penempatan satu adegan kuratorial memengaruhi cara kita membaca berita tentang rembesan?','How does placing a staged scene here change the way you read the seepage report?'],
    source:'Karyati · Beritajakarta · 2026',url:'https://m.beritajakarta.id/read/154583/sda-jakut-siapkan-solusi-atasi-rembesan-air-di-muara-baru',type:'official'
  },
  'T-01':{
    title:['Pekalongan sebagai lokasi berikut','A future Pekalongan module'],
    summary:['Saputra dkk. (2025) meneliti siapa yang memegang pengetahuan dan kuasa saat bencana pesisir ditangani di Pekalongan. Modul lanjutan di sana tetap membutuhkan arsip, izin, dan acuan elevasi setempat.','Saputra and colleagues (2025) examine who holds knowledge and power during coastal disaster responses in Pekalongan. A module there would still need local archives, permissions, and a local vertical datum.'],
    prompt:['Siapa yang akan memilih kosakata dan rute dalam modul Pekalongan?','Who would choose the words and route for a Pekalongan module?'],
    source:'Saputra et al. · Geo · 2025',url:'https://doi.org/10.1002/geo2.70006',type:'author'
  }
};
