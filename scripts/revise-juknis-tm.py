"""Revise only TM Peserta schedule in the current official PDF; never change scoring pages."""
import sys, re, fitz
from pathlib import Path
src=Path(sys.argv[1] if len(sys.argv)>1 else 'public/juknis-lbb-muallimin-2027-revisi-20261228.pdf')
out=Path(sys.argv[2] if len(sys.argv)>2 else 'public/juknis-lbb-muallimin-2027-revisi-20261229.pdf')
doc=fitz.open(src)
assert len(doc)==27, 'Unexpected edition; inspect PDF before editing'
font_path='/usr/share/fonts/opentype/urw-base35/NimbusSansNarrow-Regular.otf'
bold_path='/usr/share/fonts/opentype/urw-base35/NimbusSansNarrow-Bold.otf'
font=fitz.Font(fontfile=font_path)
bold=fitz.Font(fontfile=bold_path)
affected={1,3,6,7,16,23}
def lines(page):
    return [l for b in page.get_text('dict')['blocks'] for l in b.get('lines',[])]
def txt(l): return ''.join(s['text'] for s in l['spans']).strip()
def find(page,prefix):
    hits=[l for l in lines(page) if txt(l).startswith(prefix)]
    if len(hits)!=1:raise ValueError(f'Expected exactly one line on page {page.number+1}: {prefix}, got {len(hits)}')
    return hits[0]
def replace(page,pairs,extra=()):
    pending=[]
    for prefix,new,limit in pairs:
        l=find(page,prefix); r=fitz.Rect(l['bbox'])
        page.add_redact_annot(fitz.Rect(r.x0-.15,r.y0+.5,r.x1+.15,r.y1-.3),fill=False,cross_out=False)
        pending.append((l,new,limit))
    page.apply_redactions(images=0,graphics=0,text=0)
    for l,new,limit in pending:
        if not new:continue
        sp=l['spans'][0]; x,y=sp['origin']; color=tuple(((sp['color']>>v)&255)/255 for v in (16,8,0))
        is_bold='Bold' in sp['font']; f=bold if is_bold else font
        size=min(11,(limit-x)/f.text_length(new,fontsize=1))
        if size<9.7:raise ValueError(f'Line too crowded p{page.number+1}: {new} ({size:.2f})')
        page.insert_text((x,y),new,fontname='TMbold' if is_bold else 'TMreg',fontfile=bold_path if is_bold else font_path,fontsize=size,color=color)
    for x,y,t in extra:page.insert_text((x,y),t,fontname='TMreg',fontfile=font_path,fontsize=10,color=(0,0,0))
replace(doc[1],[
 ('b. Pertemuan Teknis','b. Pertemuan Teknis (Technical Meeting) & Verifikasi Berkas Fisik: Senin, 11 Januari 2027, bakda Zuhur.',526),
 ('16.30 WIB di Aula','Jam pasti menyusul; lokasi sebelumnya Aula Kampus Induk Mu’allimin Wirobrajan (konfirmasi menyusul).',526),
])
replace(doc[3],[
 ('Technical Meeting (Sabtu','Technical Meeting (Senin, 11 Januari 2027, bakda Zuhur; jam registrasi menyusul).',526),
 ('Wirobrajan). Bagi sekolah','Lokasi sebelumnya Aula Mu’allimin Wirobrajan (konfirmasi menyusul). Bagi sekolah yang mengirimkan',526),
 ('proses verifikasi kedua','2 (dua) peleton, delegasi yang hadir berhak mewakili proses verifikasi kedua peleton tersebut sekaligus.',526),
])
replace(doc[6],[
 ('1. Waktu dan Tempat Pelaksanaan: Dilaksanakan pada hari Sabtu, 9','1. Waktu dan Tempat Pelaksanaan: Senin, 11 Januari 2027, bakda Zuhur (jam pasti menyusul).',526),
 ("bertempat di Aula Kampus Induk Madrasah Mu'allimin","Lokasi sebelumnya: Aula Kampus Induk Madrasah Mu’allimin Muhammadiyah Yogyakarta (Jl. Letjen",526),
 ('No. 68, Patangpuluhan','S. Parman No. 68, Patangpuluhan, Wirobrajan, Kota Yogyakarta); konfirmasi lokasi menyusul.',526),
])
replace(doc[7],[
 ('3. Agenda Registrasi dan Verifikasi Berkas Fisik Asli','3. Agenda Registrasi dan Verifikasi Berkas Fisik Asli: Sebelum memasuki ruang rapat',526),
 ('4. Pemaparan Materi Teknis & Juknis Lomba','4. Pemaparan Materi Teknis & Juknis Lomba: Divisi Acara dan Perwakilan Dewan Juri',526),
 ('5. Sesi Tanya Jawab Teknis','5. Sesi Tanya Jawab Teknis: Peserta diberikan ruang diskusi langsung bersama Dewan',526),
 ('6. Pengundian Resmi (Lotting) Nomor Urut Tampil','6. Pengundian Resmi (Lotting) Nomor Urut Tampil: Panitia memimpin undian terbuka',526),
 ('mengisi survei kesediaan uji coba lapangan','mengisi survei melalui lbb.tontimuallimin.com paling lambat 12 Januari 2027 pukul 23.59 WIB.',526),
 ('7. Konfirmasi Uji Coba Lapangan & Penutupan','7. Konfirmasi Uji Coba Lapangan & Penutupan: Official peleton diarahkan untuk',526),
])
replace(doc[16],[
 ('1. Waktu dan Tempat: Technical Meeting','1. Waktu dan Tempat: Technical Meeting (TM) Peserta dilaksanakan Senin, 11 Januari 2027,',526),
 ('pukul 13.00 - 16.30 WIB','bakda Zuhur (jam pasti menyusul). Lokasi sebelumnya: Kampus Induk Madrasah Mu’allimin',526),
 ('(Jl. Letjen S. Parman No. 68, Wirobrajan','Muhammadiyah Yogyakarta (Jl. Letjen S. Parman No. 68, Wirobrajan); konfirmasi menyusul.',526),
])
# Rundown: remove only absolute clock times in the TM table. Retain agenda and
# duration estimates, with an explicit qualifier, and preserve grid/background.
p=doc[23]
pairs=[
 ('1. Hari, Tanggal: Sabtu, 9','1. Hari, Tanggal: Senin, 11 Januari 2027, bakda Zuhur (jam pasti menyusul).',526),
 ('2. Tempat: Aula Kampus Induk','2. Lokasi sebelumnya: Aula Kampus Induk Mu’allimin Wirobrajan, Jl. S. Parman No. 68 (konfirmasi menyusul).',526),
 ('Waktu','Urutan',115),
]
replace(p,pairs,extra=[(90,202,'Jam rinci menyusul. Durasi di tabel merupakan estimasi.')])
times=[l for l in lines(p) if l['bbox'][0]<115 and 224<l['bbox'][1]<494 and re.fullmatch(r'\d\d\.\d\d(?:\s*[–-])?',txt(l))]
assert len(times)==14,len(times)
for l in times:p.add_redact_annot(fitz.Rect(l['bbox']),fill=False,cross_out=False)
p.apply_redactions(images=0,graphics=0,text=0)
for i,l in enumerate(times[::2],1):
 p.insert_text((85,l['spans'][0]['origin'][1]),str(i),fontname='TMbold',fontfile=bold_path,fontsize=11,color=(0,0,0))
# Actual deadline remains Jan 8 as separately approved; original Juknis only said
# before TM. State fixed digital/self-service deadline without changing eligibility.
replace(doc[3],[
 ('c. Pergantian Personel: Perubahan data personel','c. Batas unggah berkas digital dan perubahan personel (nama, susunan, posisi, foto, maupun',526),
 ('pergantian individu, diperbolehkan sampai dengan sebelum pelaksanaan Technical Meeting','pergantian individu), diperbolehkan hingga 10 Januari 2027 pukul 23.59 WIB.',526),
])
doc.save(out,garbage=4,deflate=True)
check=fitz.open(out)
assert len(check)==len(doc)
all_text='\n'.join(p.get_text() for p in check)
assert '9 Januari 2027' not in all_text
assert all_text.count('11 Januari 2027')>=5
assert '10 Januari 2027 pukul 23.59 WIB' in all_text
assert '12 Januari 2027 pukul 23.59 WIB' in all_text
for i in range(len(doc)):
 if i not in affected:
  assert fitz.open(src)[i].get_text()==check[i].get_text(),f'Unrelated page changed: {i+1}'
print(f'Saved {out}: {len(check)} pages, 6 affected; all other page text unchanged.')
