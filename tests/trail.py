import sys,tempfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'src'))
from bonds import Archive

with tempfile.TemporaryDirectory() as root:
    def open_archive(actor='p_x',epoch='first'):
        a=Archive(actor,Path(root))
        a.scoped(epoch)
        return a
    a=open_archive()
    for actor,zone,query in [('p_x','port',{'all':'1'}),('p_x','port',{'all':'1'}),
                              ('p_y','hills',{'all':'1'}),('p_x','lookout',{'target':'p_y'})]:
        data=dict(me=dict(id=actor),zone=dict(id=zone))
        a.capture('/api/look',data,query,'first')
        if zone=='port':assert data['trail']==dict(epoch='first',zones=['port'])
    assert a.visited()==['port']
    a.close()
    for actor,world,want in [('p_x','first',['port']),('p_x','second',[]),('p_y','first',[])]:
        a=open_archive(actor,world)
        assert a.visited()==want
        a.close()
print('PASS · footprint isolation, restart, visiting vs looking')
