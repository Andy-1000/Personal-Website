# Builds farm/words.txt: every word of 2 to 15 letters that word game players use, packed small.
#   python _src/farm/words.py <folder>     from the repo root
# The folder holds two lists given to the public domain for word games: enable1.txt (ENABLE, by Alan Beale and
# M. Cooper) and yawl.txt (YAWL 0.3.2, by M. L. Cooper, word.list in github.com/elasticdog/yawl). Newer words are
# in newer.txt. The game's own first list, kept in base.txt and easy.txt, came from the Hunspell dictionaries.
# Words of abuse are left out, as the official lists have done since 2021; leftout.txt knows them by their hashes.
import re,sys,hashlib
d=sys.argv[1]; rd=lambda p:open(p,encoding='latin-1').read().split(); ok=re.compile('[a-z]{2,15}')
L={w for f in (d+'/enable1.txt',d+'/yawl.txt','_src/farm/newer.txt','farm/easy.txt') for w in rd(f) if ok.fullmatch(w)}
# ordinary words the public lists are too old for
L|={w for w in rd('_src/farm/base.txt') if len(w)>6}
bad=set(rd('_src/farm/leftout.txt')); L={w for w in L if hashlib.sha1(w.encode()).hexdigest()[:10] not in bad}
# Each word is written as how many letters it shares with the one before (as a capital, A for none), then the rest.
out=[]; p=''
for w in sorted(L):
    k=0
    while k<min(len(w),len(p)) and w[k]==p[k]: k+=1
    out.append(chr(65+k)+w[k:]); p=w
open('farm/words.txt','w',newline='\n').write(''.join(out))
print(len(L),'words,',sum(len(w)==2 for w in L),'of two letters,',sum(map(len,out)),'bytes')
