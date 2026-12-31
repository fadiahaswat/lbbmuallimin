"""Operational revision from 29 December schedule edition; preserve drawings, penalties and scoring."""
import fitz, sys
from pathlib import Path
src=Path('public/juknis-lbb-muallimin-2027-revisi-20261229.pdf')
out=Path('public/juknis-lbb-muallimin-2027-revisi-operasional-20261229.pdf')
doc=fitz.open(src); orig=fitz.open(src)
assert len(doc)==27
fp='/usr/share/fonts/opentype/urw-base35/NimbusSansNarrow-Regular.otf'
bp='/usr/share/fonts/opentype/urw-base35/NimbusSansNarrow-Bold.otf'
font=fitz.Font(fontfile=fp); bold=fitz.Font(fontfile=bp)
changed=set()
def replace(num,pairs):
 p=doc[num-1]; changed.add(num-1)
 lines=[l for b in p.get_text('dict')['blocks'] for l in b.get('lines',[])]
 pending=[]
 for prefix,new,limit in pairs:
  matches=[l for l in lines if ''.join(s['text'] for s in l['spans']).strip().startswith(prefix)]
  assert len(matches)==1,(num,prefix,len(matches))
  l=matches[0];r=fitz.Rect(l['bbox']);p.add_redact_annot(fitz.Rect(r.x0-.1,r.y0+.45,r.x1+.1,r.y1-.35),fill=False,cross_out=False);pending.append((l,new,limit))
 p.apply_redactions(images=0,graphics=0,text=0)
 for l,new,limit in pending:
  if not new:continue
  sp=l['spans'][0];x,y=sp['origin'];color=tuple(((sp['color']>>v)&255)/255 for v in (16,8,0))
  isbold='Bold' in sp['font'];f=bold if isbold else font
  size=min(sp['size'],(limit-x)/f.text_length(new,fontsize=1))
  assert size>=min(8.5,sp['size']-.9),(num,new,size)
  p.insert_text((x,y),new,fontname='OPbold' if isbold else 'OPreg',fontfile=bp if isbold else fp,fontsize=size,color=color)
replace(2,[
('a. Kuota total peserta dibatasi','a. Kapasitas awal maksimal 36 peleton se-Daerah Istimewa Yogyakarta (18 per jenjang).',526),
('pembagian berimbang:', 'Realisasi: 27 peleton lunas dari 19 sekolah (9 SD/MI dan 18 SMP/MTs).',526)])
replace(3,[
('e. Setiap peleton terdaftar berhak mendapatkan fasilitas:', 'e. Fasilitas: 1 ruang kelas basecamp dan 1 LO per sekolah (19 masing-masing), 1 (satu) dus air',526)])
replace(8,[
('a. Tingkat SD/MI: Nomor undian','a. SD/MI: 111, 113, 115, 117, 119, 131, 133, 135, 137 (urutan 1–9).',526),
('a. Arena 1 (Lapangan Basket Kampus Terpadu Sedayu): Khusus','a. Arena 1 (Lapangan Basket Kampus Terpadu Sedayu): 9 peleton terdaftar tingkat SD/MI',526)])
replace(9,[
('3. Alokasi Waktu Resmi per Peleton:', '3. Alokasi Waktu Resmi per Peleton: Setiap peleton memperoleh slot total 15 menit, dengan',526),
('b. 5 (lima) menit: Waktu transisi','b. SD: 5 menit transisi + 2 menit buffer; SMP: 3 menit transisi keluar-masuk peleton.',526),
('c. Manajemen waktu dikendalikan','c. Manajemen waktu dikendalikan secara ketat oleh Timekeeper Panitia didampingi LO',526),
('masing-masing peleton.', 'masing-masing sekolah.',526)])
replace(10,[
('a. Lima peleton dengan urutan tampil','a. Peleton SD urutan tampil 6–9 (4 peleton) dan SMP urutan 6–10 (5 peleton) WAJIB',526),
('1) SD/MI: Nomor urut SD-131','1) SD/MI: SD-131, SD-133, SD-135, SD-137',526)])
replace(18,[
('c. Setiap peleton akan menerima fasilitas resmi berupa:', 'c. Fasilitas: satu ruang kelas basecamp per sekolah, 1 (satu) dus Air Minum',526),
('d. Peleton diarahkan dan dikawal oleh LO pendamping','d. Peleton dikawal LO sekolah ke ruang kelas basecamp resmi (19 ruang dan 19 LO)',526),
('ditentukan.', 'yang ditentukan panitia.',526),
('2. Upacara pembukaan resmi wajib diikuti','2. Upacara pembukaan wajib bagi SD urutan 6–9 (4 peleton) dan SMP urutan 6–10 (5 peleton)',526),
('(SD-131, SD-133, SD-135, SD-137, SD-139','(SD-131, SD-133, SD-135, SD-137 dan SMP-242, SMP-244, SMP-246, SMP-248, SMP-260)',526)])
replace(19,[
('2. Setiap 1 (satu) ruang kelas difungsikan','2. Setiap sekolah memperoleh 1 ruang kelas basecamp. Dua peleton dari sekolah yang sama',526),
('pembagian resmi yang ditetapkan oleh panitia. Akses', 'berbagi satu ruang; 19 ruang untuk 19 sekolah. Akses masuk dijaga ketat dan HANYA',526),
('3. Penentuan pasangan peleton dalam satu ruangan','3. Panitia menetapkan satu ruang basecamp dan satu LO pendamping bagi setiap sekolah.',526),
('skala prioritas. Prioritas utama diberikan kepada sekolah','Tidak ada penggabungan peleton dari sekolah yang berbeda.',526),
('dalam satu ruang yang sama. Jika kuota tersebut','LO sekolah mengarahkan kedua peleton menuju ruang yang sama sesuai denah resmi.',526),
('mengelompokkan peleton homogen','Penempatan ditetapkan oleh panitia dan diinformasikan melalui portal peserta.',526),
('adalah penggabungan peleton secara heterogen','',526)])
replace(21,[
('hadiah dan penghargaan berikut:', '20 trofi pengadaan mandiri panitia (10 per jenjang, termasuk 2 piala JU bergilir total), sebagai berikut:',526),
('sesuai dengan prestasi yang telah diraih.', 'sesuai dengan prestasi yang telah diraih. Pembinaan total Rp9.600.000 untuk 8 pemenang.',526)])
# Additional concise amount note in whitespace below prize section.
p=doc[20];p.insert_text((108,690),'Peleton I–III dan Danton I tiap jenjang; nominal per kategori menyusul.',fontname='OPreg',fontfile=fp,fontsize=11)
replace(22,[
('3. Nilai setiap peleton akan ditampilkan','3. Enam juri menilai pada lembar fisik; 2 Asisten Juri Teknis Lapangan membantu pengawasan.',526),
('web https://lbb.tontimuallimin.com dengan sistem rilis','Divisi Juri & Penilaian merekap digital dari lembar fisik, memverifikasi dan mengesahkan.',526),
('peserta selesai tampil. Rekapitulasi nilai diperkirakan','Rilis bertahap di https://lbb.tontimuallimin.com dengan estimasi waktu ±1 jam pascatampil,',526),
('(satu) jam setelah peleton menyelesaikan materi','setelah pengesahan nilai. Official atau perwakilan sekolah mengakses secara privat',526),
('peleton hanya dapat mengakses rekapitulasi nilai','rekap nilai peletonnya sendiri melalui akun Gmail yang terdaftar.',526),
('yang telah didaftarkan.','',526)])
replace(24,[
('sistem e-penilaian, dan tata tertib','penilaian fisik + rekap digital terverifikasi; tata tertib.',511),
('Lotting resmi nomor dada: SD (SD-111','Lotting SD: 111, 113, 115, 117, 119, 131, 133, 135, 137.',511),
('(SMP-222 s.d. SMP-286). Pencatatan','SMP: 222 s.d. 286 (18 nomor resmi). Catat urutan tampil.',511),
('survei kesediaan melalui portal digital','survei portal: maks. 12 Januari 2027, 23.59 WIB, doa dan',511)])
replace(25,[
('Embung untuk SMP/MTs). Setiap peleton','Embung untuk SMP/MTs). Slot 15 menit: SD 8 orientasi + 5 transisi + 2 buffer; SMP 12 orientasi',526),
('lomba + 5 menit transisi).','+ 3 transisi. Maksimum 9 slot SD dan 18 slot SMP; penempatan setelah konfirmasi UCL.',526),
*[(f'Peleton Urutan {i} SD/MI','Tidak ada slot SD',310) for i in range(10,19)]])
replace(26,[
('Upacara: Urutan tampil 6 s.d. 10 (SD-131 s.d. SD-139 dan','Upacara: SD urutan 6–9 (SD-131 s.d. SD-137);',460),
('SMP-242 s.d. SMP-260). Penyambutan Dewan Juri di','SMP urutan 6–10 (SMP-242 s.d. SMP-260). Juri di',460),
('• Arena 1 (Basket): SD-111 s.d. SD-157 (14 Peleton)','• Arena 1: SD-111 s.d. SD-137 (9 peleton, urut 1–9)',460),
('Estimasi rolling release e-nilai ±1 jam setelah tampil.','Rekap fisik; rilis ±1 jam pascatampil jika sah.',460),
('Lanjutan penampilan 4 peleton terakhir:','Lanjutan 4 peleton SMP terakhir:',460),
('• Arena 1 (Basket): SD-159 s.d. SD-175 (4 Peleton)','• Arena 1 (Basket): Tidak ada penampilan SD.',460)])
doc.save(out,garbage=4,deflate=True)
check=fitz.open(out);assert len(check)==27
for i in range(27):
 if i not in changed:assert orig[i].get_text()==check[i].get_text(),i+1
alltext='\n'.join(p.get_text() for p in check)
for t in ['27 peleton lunas','19 sekolah','SD-137','Rp9.600.000','12 Januari 2027','10 Januari 2027','3 menit transisi','6–9','20 trofi']:
 assert t in alltext,t
for t in ['SD-139','SD-175','SD-157','SD-159','13 – 17 menit','Peleton Urutan 10 SD/MI']:
 assert t not in alltext,t
print('Verified 27 pages; changed:', sorted(i+1 for i in changed))
