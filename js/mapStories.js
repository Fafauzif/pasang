// The three camera stops use named buildings only to orient visitors.
// These are not coordinates of flood observations, survey stations or faults.
export const elevationColours={
  memory:['#e7c49b','#e7c49b','#e7c49b','#e7c49b'],
  data:['#ce5661','#eeb158','#59c3b6','#798b9a']
};
export const mapStories=[
  {
    id:'port', landmarks:[525515389,210111756], zoom:.27,
    title:['Pelabuhan Nizam Zachman · TPI','Nizam Zachman Port · TPI'],
    short:['Pelabuhan TPI','Port & auction'],
    lines:[
      ['Di pelabuhan perikanan skala industri ini, pelelangan menghubungkan kapal, pekerja sortir, dan pedagang.','At this industrial fishing hub, the auction connects vessels, sorters and traders.'],
      ['Dalam survei GPS 2023, stasiun tertinggi di Muara Baru mencatat penurunan sekitar 10 cm/tahun. Posisi stasiun terhadap TPI belum diketahui.','In the 2023 GPS survey, Muara Baru’s highest reported station recorded about 10 cm/yr of subsidence. Its position relative to the auction is unknown.']
    ],refs:['C01','C03','N-03']
  },
  {
    id:'seawall',landmarks:[1444315259,366423090],zoom:.54,
    title:['Kampung Pojok & Pompa Pluit','Kampung Pojok & Pluit Pump'],
    short:['Pojok & Pluit','Pojok & Pluit'],
    lines:[
      ['Jembatan rusak di balik tanggul NCICD membuat pekerja Pojok naik perahu. Laporan Agustus 2026 mencatat rembesan di Muara Baru.','Behind the NCICD wall, a damaged bridge left Pojok workers reaching vessels by boat. An August 2026 report describes seepage in Muara Baru.'],
      ['Saat hujan lebat 18 Januari 2026, BPBD mencatat 30 cm dekat Pluit Sea View dan 40 cm di gerbang pelabuhan. Porsi pasang belum terukur.','During heavy rain on 18 January 2026, BPBD reported 30 cm near Pluit Sea View and 40 cm at the port gate. Neither reading measures pump seepage or isolates the tide.']
    ],refs:['C04','N-11','N-12','S-01']
  },
  {
    id:'heritage',landmarks:[210917133,525515403,211354060],zoom:.33,
    title:['Sunda Kelapa & Luar Batang','Sunda Kelapa & Luar Batang'],
    short:['Sunda Kelapa','Sunda Kelapa'],
    lines:[
      ['Daftar cagar mencatat pasar dan gudang. Catatan kampung juga menyimpan kerja jaring, ziarah, dan perjuangan warga untuk kembali.','The heritage register names a market and warehouses. Kampung records also preserve net repair, pilgrimage and residents’ struggle to return.'],
      ['Skenario bersyarat Sunda Kelapa: +117 cm terhadap MSL 2021 pada 2045. Bukan prakiraan kedalaman jalan.','Sunda Kelapa’s conditional 2045 scenario gives +117 cm relative to 2021 mean sea level. It is not a street-depth forecast.']
    ],refs:['F-03','C06','C07','C08','C09','C10','C11','C12','C13']
  }
];
