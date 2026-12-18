"""Import edges only, deliberately separate from compiled declaration dependencies."""
import re,json,hashlib,sys
from pathlib import Path
folder=Path(sys.argv[1])/'lean/OAI/NumberTheory/ExtendedRiemannHypothesis'
ns='OAI.NumberTheory.ExtendedRiemannHypothesis.'
files={}
for f in sorted(folder.rglob('*.lean')):
    name='.'.join(f.relative_to(folder).with_suffix('').parts)
    deps=re.findall(r'^(?:public +)?import +([A-Za-z0-9_.]+)',f.read_text(),re.M)
    files[name]={'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'imports':[x[len(ns):] for x in deps if x.startswith(ns)],'external':[x for x in deps if not x.startswith(ns)]}
seen=set()
def visit(name,path):
    if name in path:raise ValueError('import cycle')
    if name in seen:return
    seen.add(name)
    for dep in files[name]['imports']:visit(dep,path+[name])
visit('Main',[])
print(len(files),len(seen),sum(len(files[k]['imports']) for k in seen))
Path('data/modules.json').write_text(json.dumps({'root':'Main','reachable':len(seen),'files':files},indent=1)+'\n')
