"""Turns the parsing tests of a web-platform-tests checkout into the table that `css` tests read.

    python3 -I tools/wpt-css.py <checkout>/css out.tsv
    PLASMA_WPT_CSS=out.tsv blood test css -k web-platform

Nothing in the checkout is run: calls whose arguments are string literals are picked out of the scripts."""
import re,sys,os,html
root=sys.argv[1]; out=open(sys.argv[2],'w')
K=('test_valid_value','test_invalid_value','test_computed_value','test_valid_selector','test_invalid_selector','test_shorthand_value','fuzzy_test_computed_color')
rx=re.compile(r'\b('+'|'.join(K)+r')\(')
def lit(s,i):
    q=s[i]; j=i+1; r=[]
    while s[j]!=q:
        c=s[j]
        if q=='`' and c=='$': return None,j
        if c=='\\':
            j+=1; c=s[j]
            m={'n':'\n','t':'\t','r':'\r','f':'\f'}
            if c in m: r.append(m[c])
            elif c=='u':
                if s[j+1]=='{':
                    e=s.index('}',j); r.append(chr(int(s[j+2:e],16))); j=e
                else: r.append(chr(int(s[j+1:j+5],16))); j+=4
            elif c=='x': r.append(chr(int(s[j+1:j+3],16))); j+=2
            elif c=='\n': pass
            else: r.append(c)
        else: r.append(c)
        j+=1
    return ''.join(r),j+1
def ws(s,i):
    while True:
        while s[i].isspace(): i+=1
        if s.startswith('//',i): i=s.index('\n',i)
        elif s.startswith('/*',i): i=s.index('*/',i)+2
        else: return i
def arg(s,i):
    i=ws(s,i)
    if s[i] in '"\'`':
        v,i=lit(s,i)
        if v is None: return None,i
        while True:
            j=ws(s,i)
            if s[j]=='+':
                j=ws(s,j+1)
                if s[j] in '"\'`':
                    w,i=lit(s,j)
                    if w is None: return None,i
                    v+=w; continue
                return None,j
            return v,j
    if s[i]=='[':
        l=[];i+=1
        while True:
            i=ws(s,i)
            if s[i]==']': return l,i+1
            v,i=arg(s,i)
            if not isinstance(v,str): return None,i
            l.append(v); i=ws(s,i)
            if s[i]==',': i+=1
    m=re.compile(r'(undefined|null)\b').match(s,i)
    if m: return '',m.end()
    return None,i
esc=lambda t:t.replace('\\','\\\\').replace('\n','\\n').replace('\t','\\t').replace('\r','\\r').replace('\f','\\f').replace('\0','\\0')
n=skip=0
for d,_,fs in sorted(os.walk(root)):
    if '/parsing' not in d: continue
    for f in sorted(fs):
        if not f.endswith('.html'): continue
        p=os.path.join(d,f); s=open(p,encoding='utf-8',errors='replace').read()
        css=' '.join(re.findall(r'<style>(.*?)</style>',s,re.S))
        css=re.sub(r'/\*.*?\*/','',css,flags=re.S)
        tgt=' '.join(re.findall(r'#target\s*\{(.*?)\}',css,re.S)); con=' '.join(re.findall(r'#container\s*\{(.*?)\}',css,re.S))
        for body in re.findall(r'<script>(.*?)</script>',s,re.S):
            body+='\n'
            for m in rx.finditer(body):
                ls=body.rfind('\n',0,m.start())+1
                if '//' in body[ls:m.start()]: continue
                a=[];i=m.end()
                try:
                    while len(a)<4:
                        v,i=arg(body,i)
                        if v is None: a=None;break
                        a.append(v); i=ws(body,i)
                        if body[i]==',':
                            i+=1
                            if body[ws(body,i)]==')': break
                        else: break
                except (IndexError,ValueError): a=None
                if not a or (len(a)==1 and 'selector' not in m[1]):
                    # an object or name as a later argument is fine
                    skip+=1; continue
                k=m[1]
                if k=='fuzzy_test_computed_color': k='color'; a=['color']+a
                if 'selector' in k: a=['']+a
                k=k.replace('test_','').replace('_value','')
                if not isinstance(a[1],str): continue
                e=a[2] if len(a)>2 else ''
                if isinstance(e,list): e='\x1f'.join(e)
                if e=='': e=a[1]
                out.write('\t'.join([k,a[0],esc(a[1]),esc(e),esc(con.strip()),esc(tgt.strip()),os.path.relpath(p,root)])+'\n'); n+=1
print(n,skip)
