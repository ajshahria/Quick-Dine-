from pathlib import Path
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from reportlab.platypus import Paragraph, Table, Spacer, PageBreak
from html.parser import HTMLParser
ns={}
exec(Path('tmp/pdfs/build_report.py').read_text(encoding='utf-8').split('doc.build(story')[0],ns)
d=Document(); sec=d.sections[0]
sec.page_width=Pt(595.276);sec.page_height=Pt(841.89)
sec.top_margin=Pt(45);sec.bottom_margin=Pt(50);sec.left_margin=sec.right_margin=Pt(57)
for name in ['Normal','Title','Heading 1','Heading 2','List Bullet']:
 st=d.styles[name];st.font.name='Times New Roman';st.font.color.rgb=RGBColor(0,0,0)
 st.font.size=Pt(10.5);st.paragraph_format.space_after=Pt(5);st.paragraph_format.line_spacing=Pt(13.5)
for name,size in [('Heading 1',14),('Heading 2',11.5)]:
 st=d.styles[name];st.font.size=Pt(size);st.font.bold=True;st.paragraph_format.space_before=Pt(8);st.paragraph_format.keep_with_next=True
class Runs(HTMLParser):
 def __init__(self,p):super().__init__();self.p=p;self.bold=False
 def handle_starttag(self,t,a):
  if t=='b':self.bold=True
  if t=='br':self.p.add_run().add_break()
 def handle_endtag(self,t):
  if t=='b':self.bold=False
 def handle_data(self,t):self.p.add_run(t).bold=self.bold
page=1
for item in ns['story']:
 if isinstance(item,PageBreak):d.add_page_break();page+=1
 elif isinstance(item,Spacer):
  p=d.add_paragraph();p.paragraph_format.space_after=Pt(0);p.paragraph_format.line_spacing=Pt(item.height);p.paragraph_format.space_before=Pt(0);p.add_run(' ').font.size=Pt(1)
 elif isinstance(item,Paragraph):
  name=item.style.name;sty={'SectionReport':'Heading 1','SubReport':'Heading 2','BulletReport':'List Bullet'}.get(name,'Normal')
  p=d.add_paragraph(style=sty);txt=item.text
  if sty=='List Bullet':txt=txt.removeprefix('- ')
  Runs(p).feed(txt)
  if page==1:
   p.alignment=WD_ALIGN_PARAGRAPH.CENTER
   if 'QuickDine'==txt.replace('<b>','').replace('</b>',''):p.style='Title'
   for r in p.runs:r.font.size=Pt(item.style.fontSize)
 elif isinstance(item,Table):
  t=d.add_table(rows=0,cols=len(item._cellvalues[0]));t.style='Table Grid';t.autofit=False
  for col,w in zip(t.columns,item._colWidths):col.width=Pt(w)
  for ri,row in enumerate(item._cellvalues):
   cells=t.add_row().cells
   for ci,it in enumerate(row):
    cells[ci].width=Pt(item._colWidths[ci]);p=cells[ci].paragraphs[0];Runs(p).feed(it.text)
    p.paragraph_format.space_after=Pt(5);p.paragraph_format.space_before=Pt(4)
    if ri==0:
     sh=OxmlElement('w:shd');sh.set(qn('w:fill'),'EDEDED');cells[ci]._tc.get_or_add_tcPr().append(sh)
   trpr=t.rows[-1]._tr.get_or_add_trPr();trpr.append(OxmlElement('w:cantSplit'))
sec.different_first_page_header_footer=True
p=sec.footer.paragraphs[0];p.add_run('QuickDine | Basic Project Report');p.add_run(' '*15)
f=OxmlElement('w:fldSimple');f.set(qn('w:instr'),'PAGE');p._p.append(f)
for r in p.runs:r.font.size=Pt(9)
path=Path('output/docx/QuickDine_Basic_Project_Report.docx');path.parent.mkdir(parents=True,exist_ok=True);d.save(path)
print(path)
