profiles={'Luna':'endpoint','James':'whole-seconds','Fable':'final-velocity',
          'Pip':'cadence','Astra':'full-trace'}
def project(c,name):
    t=c['ticks']
    return {'Luna':t[-1][-1][0],'James':[a[0] for i,r,g,b,a in t if not i%r],
            'Fable':t[-1][-1][1],'Pip':len(t)//5,'Astra':t}[name]

def reference(c,name):
    x,u,a,r=c['parameters']
    return {'Luna':4*x+20*u+50*a,'James':c['projection'],
            'Fable':2*u+10*a,'Pip':r,'Astra':c['ticks']}[name]

