# Lists every pair of picturable words (nouns.txt) that differ by one letter, to find new puzzles for The Letter Thief.
# Run from this folder: python search.py
import re,sys,collections,itertools
D=set()
for l in open(r'C:/Program Files/RStudio/resources/app/resources/dictionaries/en_US.dic',encoding='latin-1'):
    w=l.strip().split('/')
    if re.fullmatch(r'[a-z]+',w[0]):
        D.add(w[0])
        if len(w)>1 and 'S' in w[1]:
            b=w[0]; D.add(b[:-1]+'ies' if b[-1]=='y' and b[-2:-1] not in list('aeiou') else b+('es' if b[-1] in 'sxzh' else 's'))
N=sorted(set(open('nouns.txt').read().split()))
NS=set(N)
def rem(w): return {(w[i],w[:i]+w[i+1:]) for i in range(len(w))}
ab=collections.defaultdict(list)
for w in N:
    for c,r in rem(w):
        if r in NS: ab[c].append((w,r))      # w = r + c
give=collections.defaultdict(set)
for c,L in ab.items():
    for (a,a2) in L:
        for (b2,b) in L:
            if a!=b2 or a2!=b:
                if a!=b: give[(a,b)].add((c,a2,b2))
if __name__=='__main__':
    print(len(N),'nouns',sum(map(len,give.values())),'moves')
    for c in sorted(ab): print(c.upper(),' '.join(f'{a}>{r}' for a,r in sorted(ab[c])))
