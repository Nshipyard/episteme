"""Index pinned sources locally, never run TeX or follow source directives."""
from pathlib import Path
import hashlib,re,sys,json,collections
sha=lambda b:hashlib.sha256(b).hexdigest()
def blocks(body):
    # Candidate anchors only. Preserve byte identity even for commented out TeX.
    text=body.decode('utf8',errors='replace')
    starts=[0]
    for line in text.splitlines(True):
        starts.append(starts[-1]+len(line))
    import bisect
    stack=[]
    for m in re.finditer(r'\\(begin|end)\{(theorem|lemma|definition|proposition|corollary)\*?\}',text,re.I):
        if re.search(r'(?<!\\)%',text[text.rfind('\n',0,m.start())+1:m.start()]):continue
        action,kind=m.groups()
        if action=='begin':stack.append((kind,m.start()))
        elif stack and stack[-1][0]==kind:
            _,i=stack.pop()
            chunk=text[i:m.end()]
            lab=re.search(r'\\label\{([^{}]+)\}',chunk)
            yield dict(kind=kind,label=lab[1] if lab else None,line=bisect.bisect(starts,i),end=bisect.bisect(starts,m.end()-1),hash=sha(chunk.encode()))
def index(root):
    for d in sorted((root/'preprints').iterdir()):
        files=[]
        for f in sorted(d.rglob('*.tex')):
            if f.is_symlink() or not f.is_file(): continue
            b=f.read_bytes()
            files.append(dict(path=f.relative_to(d).as_posix(),digest=sha(b),blocks=list(blocks(b))))
        if files:
            yield dict(id=d.name,files=files,digest=sha(json.dumps(files,sort_keys=True).encode()))
if __name__=='__main__':
    root=Path(sys.argv[1])
    rows=list(index(root))
    assert len(set(x['digest'] for x in rows))>=200
    out=Path('.private');out.mkdir(exist_ok=True)
    (out/'index.json').write_text(json.dumps(rows))
    results=[]
    for x in rows:
        total=sum(len(f['blocks']) for f in x['files'])
        results.append([x['id'],x['digest'],len(x['files']),total])
    print('papers, files, candidates, empty',len(rows),sum(r[2] for r in results),sum(r[3] for r in results),sum(not r[3] for r in results))
    Path('data/corpus.json').write_text(json.dumps(results,indent=1)+'\n')
    erh=next(x for x in rows if x['id'].startswith('The-extended-Riemann-hypothesis-for-Dedekind'))
    Path('data/erh.json').write_text(json.dumps(erh,indent=1)+'\n')
    print(collections.Counter(b['kind'] for f in erh['files'] for b in f['blocks']))
