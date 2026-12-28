/* 產生 js/geo.js 的路線圖海岸線。用法(VS Code 終端機):
   npm i --no-save world-atlas@2 topojson-client@3
   node tools/mkgeo.js js/data.js node_modules/world-atlas/land-10m.json ./node_modules/topojson-client/dist/topojson-client.js js/geo.js
   改了 data.js 裡每天的地點後才需要重跑。 */
const fs=require('fs'),vm=require('vm');
const [dataPath,landPath,tcPath,outPath]=process.argv.slice(2);
const ctx={window:{}};vm.runInNewContext(fs.readFileSync(dataPath,'utf8'),ctx);const T=ctx.window.TRIP;
const tc=require(require('path').resolve(tcPath));const topo=JSON.parse(fs.readFileSync(landPath,'utf8'));
const land=tc.feature(topo,topo.objects.land);
// collect rings near Kansai
const rings=[];
const geoms=land.type==='FeatureCollection'?land.features.map(f=>f.geometry):[land.geometry];
geoms.forEach(g=>{const polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;polys.forEach(p=>p.forEach(r=>{if(r.some(([x,y])=>x>133.5&&x<137&&y>33.5&&y<36.5))rings.push(r);}));});
const W=360,H=240;
function clipRing(ring,b){ // Sutherland-Hodgman against lon/lat box
  const edges=[[p=>p[0]>=b.x0,(a,c)=>{const t=(b.x0-a[0])/(c[0]-a[0]);return [b.x0,a[1]+t*(c[1]-a[1])]}],
   [p=>p[0]<=b.x1,(a,c)=>{const t=(b.x1-a[0])/(c[0]-a[0]);return [b.x1,a[1]+t*(c[1]-a[1])]}],
   [p=>p[1]>=b.y0,(a,c)=>{const t=(b.y0-a[1])/(c[1]-a[1]);return [a[0]+t*(c[0]-a[0]),b.y0]}],
   [p=>p[1]<=b.y1,(a,c)=>{const t=(b.y1-a[1])/(c[1]-a[1]);return [a[0]+t*(c[0]-a[0]),b.y1]}]];
  let out=ring;
  for(const [inside,isect] of edges){const inp=out;out=[];if(!inp.length)break;let S=inp[inp.length-1];for(const E of inp){if(inside(E)){if(!inside(S))out.push(isect(S,E));out.push(E);}else if(inside(S))out.push(isect(S,E));S=E;}}
  return out;
}
function make(keys,padF,off=[0,0]){ // off:整張圖往右、往下移幾格(route.shift)
  const pts=keys.map(k=>T.places[k]);
  let x0=Math.min(...pts.map(p=>p.lo)),x1=Math.max(...pts.map(p=>p.lo)),y0=Math.min(...pts.map(p=>p.la)),y1=Math.max(...pts.map(p=>p.la));
  const kx=Math.cos((y0+y1)/2*Math.PI/180);
  let w=Math.max((x1-x0)*kx,.012),h=Math.max(y1-y0,.008);
  const pad=padF;w*=1+2*pad;h*=1+2*pad;
  const s=Math.min(W/w,H/h);const cx=(x0+x1)/2,cy=(y0+y1)/2;
  const lon0=cx-(W/s)/kx/2-off[0]/s/kx,lat0=cy+(H/s)/2+off[1]/s;
  const t=[+lon0.toFixed(5),+lat0.toFixed(5),+kx.toFixed(5),+s.toFixed(3)];
  const box={x0:lon0-.02,x1:lon0+(W/s)/kx+.02,y0:lat0-H/s-.02,y1:lat0+.02};
  let d='';
  rings.forEach(r=>{const c=clipRing(r,box);if(c.length<3)return;let last=null,seg='';let n=0;
    c.forEach(([lo,la])=>{const x=(lo-lon0)*kx*s,y=(lat0-la)*s;if(last&&Math.hypot(x-last[0],y-last[1])<0.7)return;seg+=(n?'L':'M')+x.toFixed(1)+' '+y.toFixed(1);last=[x,y];n++;});
    if(n>2)d+=seg+'Z';});
  return {t,p:d};
}
const G={};
T.days.forEach(d=>{G[d.id]=make(d.route.nodes.map(n=>n.p),d.id==='d4'?0.35:0.2,d.route.shift);});
G.ov=make([...new Set(T.days.flatMap(d=>d.route.nodes.map(n=>n.p)))],0.1);
fs.writeFileSync(outPath,'/* 路線圖底圖(Natural Earth 1:10m 海岸線),由 tools/mkgeo.js 產生,請勿手改。 */\nwindow.GEO='+JSON.stringify(G)+';\n');
Object.entries(G).forEach(([k,v])=>console.log(k,v.t,v.p.length));
