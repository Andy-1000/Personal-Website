# Builds farm/words.txt: every 3 to 12 letter word, American and British, from the
# Hunspell dictionaries that come with RStudio, with their endings filled in.
# Run from the repo root: python _src/farm/words.py
import re
DIR='C:/Program Files/RStudio/resources/app/resources/dictionaries/'
out=set(); base=set()
for name in ('en_US','en_GB'):
    txt=lambda ext:open(DIR+name+ext,encoding='latin-1').read().splitlines()
    rules={}; cross={}
    for l in txt('.aff'):
        p=l.split()
        if len(p)>=4 and p[0] in('SFX','PFX'):
            if len(p)==4 and p[2] in 'YN' and p[3].isdigit(): cross[p[1]]=p[2]=='Y'; rules.setdefault(p[1],[])
            elif len(p)>=5:
                add=p[3].split('/')[0]; cond=p[4]
                rx=None if cond=='.' else re.compile(cond+'$' if p[0]=='SFX' else '^'+cond)
                rules[p[1]].append((p[0],'' if p[2]=='0' else p[2],'' if add=='0' else add,rx))
    def apply(w,f):
        for kind,strip,add,rx in rules.get(f,()):
            if rx and not rx.search(w): continue
            if kind=='SFX' and w.endswith(strip): yield kind,w[:len(w)-len(strip)]+add
            elif kind=='PFX' and w.startswith(strip): yield kind,add+w[len(strip):]
    ok=re.compile('[a-z]{3,12}')
    for l in txt('.dic')[1:]:
        m=re.match(r"([a-z]+)(?:/(\S+))?",l)
        if not m or (len(l)>m.end(1) and l[m.end(1)] not in '/ \t'): continue
        w,fl=m.group(1),m.group(2) or ''
        if '!' in fl: continue
        forms=[w]; suf=[]
        for f in fl:
            for kind,x in apply(w,f): forms.append(x); (suf if kind=='SFX' else forms).append(x)
        for f in fl:
            if cross.get(f) and rules.get(f) and rules[f][0][0]=='PFX':
                for s in suf: forms+= [x for _,x in apply(s,f)]
        out.update(x for x in forms if ok.fullmatch(x) and re.search('[aeiouy]',x))
        if ok.fullmatch(w): base.add(w)
open('farm/words.txt','w',newline='\n').write('\n'.join(sorted(out)))
open('_src/farm/base.txt','w',newline='\n').write('\n'.join(sorted(base)))
print(len(out),'words',len(base),'base')
for t in 'hen hens tree trees planted planting heathen colour color teeth farmer zoo quiz ox ran mice children pea aa st'.split(): print(t,t in out,end='  ')
# everyday words, for hints and wishes: plain ones only, so nobody is sent looking for something strange
easy=sorted({w for f in ('nouns.txt','everyday.txt') for w in open('_src/farm/'+f).read().split() if w in out and 3<=len(w)<=9})
open('farm/easy.txt','w',newline='\n').write('\n'.join(easy)); print('\n',len(easy),'everyday words')
