// Full-resolution, depth-aware treatments for the exploration camera.
export const studioTools = `
uniform float tableRadius;
uniform bool study;
float paperHash(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float fibre(vec2 uv){
 vec2 i=floor(uv),f=fract(uv);
 f=f*f*(3.-2.*f);
 return mix(mix(paperHash(i),paperHash(i+vec2(1,0)),f.x),
 mix(paperHash(i+vec2(0,1)),paperHash(i+1.),f.x),f.y);
}
float grey(vec3 c){return dot(c,vec3(.25,.63,.12));}
vec3 miniature(vec3 color,vec3 ray){
 vec3 pos=eye+ray;
 float night=study?1.-smoothstep(-.35,.32,day):0.;
 float r=tableRadius;
 vec2 span=abs(pos.xz);
 if(max(span.x,span.y)<r+1. && pos.y<900.){
   float focus=study?0.:smoothstep(.08,.6,abs(v.y-.52)*1.7);
   float coc=focus*min(2.55,1.45+s.y/1200.);
   vec3 soft=textureLod(pic,v,coc).rgb;
   vec3 clay=mix(color,soft,.79*focus);
   clay=mix(vec3(grey(clay)),clay,1.34);
   if(study){
     vec3 base=mix(color,clay,.38)*vec3(1.04,1.035,1.03)+vec3(.017);
     vec3 halo=max(textureLod(pic,v,2.6).rgb-vec3(.33,.35,.42),vec3(0.));
     float dusk=1.-smoothstep(.0,.48,abs(day-.1));
     // A restrained local contrast pass keeps roof edges legible in paired views.
     vec3 surround=textureLod(pic,v,1.7).rgb;
     vec3 detail=clamp(color-surround,vec3(-.12),vec3(.12));
     base+=detail*(.22+.14*night);
     base+=vec3(.038,.021,.002)*dusk*pow(1.-abs(dot(normalize(ray),vec3(0.,1.,0.))),2.);
     return base+night*halo*vec3(.39,.29,.19)+dusk*vec3(.09,.033,.004)*smoothstep(.29,.9,grey(base));
   }
   return clay*vec3(1.12,1.13,1.05)+vec3(.034,.026,.013);
 }
 // Intersect the camera ray with a layered basswood base and shadow plane.
 vec3 d=normalize(ray);
 vec3 at=eye+d*((-r*.105-eye.y)/min(-.001,d.y));
 vec2 outside=max(abs(at.xz)-r,vec2(0.));
 float gap=length(outside);
 vec3 desk=mix(vec3(.93,.889,.787),vec3(.54,.675,.67),smoothstep(.12,.82,length(v-vec2(.43,.64))));
 vec3 velvet=mix(vec3(.027,.056,.109),vec3(.118,.225,.283),exp(-gap/(r*.58)));
 velvet+=vec3(.09,.042,.012)*exp(-gap/(r*.07));
 desk=mix(desk,velvet,night);
 if(study){
    vec2 tile=abs(fract(at.xz/100.+.5)-.5)/max(fwidth(at.xz/100.),vec2(.0001));
    float grid=1.-smoothstep(.1,1.,min(tile.x,tile.y));
    desk+=mix(vec3(-.052,-.041,-.028),vec3(.045,.084,.099),night)*grid*exp(-gap/r);
 }
 desk*=1.-.25*exp(-gap/(r*.135))-.24*exp(-gap/(r*.028));
 vec2 entry=(sign(-d.xz)*r-eye.xz)/(d.xz+vec2(.0000001));
 float t=max(entry.x,entry.y);
 vec3 wall=eye+d*t;
 if(t>0. && wall.y<=.4 && wall.y>=-r*.105 && max(abs(wall.x),abs(wall.z))<r+.5){
   float h=-wall.y/r;
   vec3 ply=mix(vec3(.93,.77,.54),vec3(.56,.35,.195),h*6.);
   ply*=.96+.038*sin(h*612.+fibre(wall.xz*.045)*4.);
   if(h<.013)ply=vec3(.27,.38,.35);
   if(h>.082)ply=vec3(.105,.185,.203);
   ply=mix(ply,ply*vec3(.34,.39,.51)+vec3(.52,.33,.13)*exp(-abs(h-.018)*340.),night);
   return ply*(entry.x>entry.y?.81:1.);
 }
 return desk;
}
vec3 wash(vec3 c,float edge){
 vec2 p=v*s;
 float tooth=paperHash(floor(p)), fine=fibre(p*.51);
 float stain=.52*fibre(p*.014)+.28*fibre(p*.056)+.20*fibre(p*.24);
 vec2 warp=vec2(fine-.5,fibre(p*.32+17.)-.5)+1.8*(stain-.5);
 vec2 q=v+warp*2.5/s;
 vec3 wet=textureLod(pic,q,1.25+stain*1.65).rgb;
 vec3 pool=mix(c,wet,.66);
 float l=grey(pool);
 float sunTone=smoothstep(-.055,.157,pool.r-pool.b);
 vec3 pigment=mix(vec3(.19,.405,.53),vec3(.78,.395,.195),sunTone);
 pigment+=vec3(-.08,.12,-.06)*smoothstep(.005,.09,pool.g-pool.r);
 vec3 paper=vec3(1.,.974,.894);
 float water=smoothstep(.06,.71,l+.18*(stain-.5));
 vec3 tint=mix(pigment*.52,pigment*1.26,smoothstep(.03,.32,l));
 vec3 result=mix(tint,paper,.17+.83*water);
 result+=.43*(pool-l);
 float rim=smoothstep(.026,.18,grey(wet)-grey(c));
 float nib=smoothstep(.022,.25,edge)*(.33+.53*fine);
 result=mix(result,vec3(.106,.184,.205),clamp(.29*rim+.64*nib,0.,.76));
 return result+(.047*(tooth-.5)+.038*(fine-.5)+.089*(stain-.5));
}
vec3 nocturne(vec3 c,vec3 halo){
 vec3 flare=vec3(0.);
 for(int i=1;i<=6;i++){
   vec2 delta=vec2(float(i*i)*1.75/s.x,0.);
   flare+=max(textureLod(pic,v+delta,1.35).rgb-.49,0.)/float(i);
   flare+=max(textureLod(pic,v-delta,1.35).rgb-.49,0.)/float(i);
 }
 float l=grey(c);
 vec3 shadow=vec3(.012,.028,.054)+vec3(.68,1.08,1.09)*c;
 vec3 lit=c*vec3(1.16,1.02,.84)+vec3(.063,.012,.01);
 vec3 mood=mix(shadow,lit,smoothstep(.1,.46,l));
 mood+=vec3(.12,.034,.006)*smoothstep(.01,.10,c.r-c.b);
 mood+=vec3(.34,.44,.72)*flare+.63*halo;
 return mood*(1.-.27*dot(v-.5,v-.5));
}
`
