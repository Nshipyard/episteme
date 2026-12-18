"""Check the affine solution by exact substitution at two points."""
from fractions import Fraction as F
nodes=[0,F(1,8),F(3,8),F(1,2)]
def weights(e):
    return [(-5+2872*e)/27,(4-1232*e)/9,(-20-1904*e)/27,(5+1232*e)/9]
for e in [F(0), F(1), F(5,2872), F(1,1000), F(1,50)]:
    w=weights(e)
    h=(2+968*e)/27
    for k in range(4):
        assert sum(v*x**k for v,x in zip(w,nodes))==h*F(3,4)**k+[0,-2,2,-2][k]*e
    assert (w[0]<=0<=w[1] and w[2]<=0<=w[3])==(e<=F(5,2872))
    print(e,h,w[0])
