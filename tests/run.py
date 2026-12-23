"""Run from any directory with Python 3 and Node.js. No external network calls."""
import pathlib, subprocess, sqlite3, datetime, hashlib, sys, tempfile, shutil
root=pathlib.Path(__file__).resolve().parent.parent
site=root/'site' if (root/'site/index.html').is_file() else root
cases=[('Static assets and UI contracts','contracts.cjs'),('Provider boundary','provider.cjs'),('Property, gallery, shortlist, enquiry and WhatsApp','flow.cjs')]
for mode in ['manual','auto']:
 for width in [320,360,390,430,1440]:
  cases.append((f'{mode} simulated map at width {width}','test.cjs','ok',str(width),mode))
 for failure in ['auth','offline','libraries','init','marker','late','late-auth']:
  cases.append((mode+' '+failure,'test.cjs',failure,'390',mode))
with tempfile.TemporaryDirectory() as folder:
 work=pathlib.Path(folder)
 shutil.copytree(root/'tests',work/'tests')
 target=work/'site'
 target.mkdir()
 for item in ['css','js','assets']:shutil.copytree(site/item,target/item)
 for item in ['index.html','settings.js','catalog.js']:shutil.copy2(site/item,target/item)
 digest=hashlib.sha256()
 for p in sorted(target.rglob('*')):
  if p.is_file():digest.update(str(p.relative_to(target)).replace(chr(92),'/').encode()+b'\0'+hashlib.sha256(p.read_bytes()).digest())
 build=digest.hexdigest()
 now=datetime.datetime.now(datetime.timezone.utc).isoformat()
 db=sqlite3.connect('smoke.sqlite')
 db.execute('CREATE TABLE IF NOT EXISTS results (run_utc TEXT, build TEXT, test TEXT, result TEXT, PRIMARY KEY(run_utc,test))')
 rows=[]
 for label,*args in cases:
  try:
   check=subprocess.run(['node',*args],cwd=work/'tests',capture_output=True,text=True,timeout=20)
   ok=check.returncode==0 and 'PASS' in check.stdout
  except subprocess.TimeoutExpired:ok=False
  state='PASS' if ok else 'FAIL'
  print(state,label)
  db.execute('INSERT INTO results VALUES (?,?,?,?)',(now,build,label,state))
  rows.append((label,state))
 db.commit()
 db.close()
 passed=sum(state=='PASS' for _,state in rows)
 summary=f'{passed}/{len(rows)} offline smoke cases passed'
 pathlib.Path('Smoke_Report.md').write_text(f"""# Pinku’s Home smoke test
{summary}

Build `{build}`

Run in UTC {now}

These checks use the application scripts with simulated DOM and Maps responses. The widths test JavaScript branches only. Chrome layout, real Google tiles, device fullscreen, real WhatsApp delivery and backend writes remain unverified.

| Case | Result |
|---|---|
"""+''.join(f'| {a} | {b} |\n' for a,b in rows),encoding='utf-8')
 print(summary)
 sys.exit(int(passed!=len(rows)))
