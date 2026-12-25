def mk(rnd,n):
    cards=[{'type':'x','name':f'c{i}','layout':{'key':f'k{i}'}} for i in range(n)]
    # valid non-overlapping start: shelf rows with uneven sizes
    lay=[];h=[0]*12
    for i in range(n):
        w=rnd.choice([2,3,4,6]);ht=rnd.choice([2,3,4,5]);x=rnd.randrange(0,13-w);y=max(h[x:x+w]);h[x:x+w]=[y+ht]*w
        lay.append({'width':w,'height':ht,'posX':x,'posY':y,'key':f'k{i}'})
    return {'views':[{'type':'custom:grid-dnd','cards':cards,'layout':lay}]}
