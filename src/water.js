// Shade the water plane in world metres. The mirrored city already has
// atmospheric attenuation, so only the body colour receives a second fog term.
export const waterSurface = `
varying vec3 pt;
uniform sampler2D mirror,district;
uniform vec2 size;

float swell(vec2 p,vec2 k,float rate,float phase){
  float x=dot(p,k);
  float resolved=1.-smoothstep(.84,3.4,fwidth(x));
  return sin(x+rate*clock+phase)*resolved;
}
vec3 reflectionTap(vec2 uv,float lod){
  return textureLod(mirror,clamp(uv,vec2(.001),vec2(.999)),lod).rgb;
}
void main(){
  vec2 p=pt.xz;
  vec3 view=normalize(cameraPosition-pt);
  float incidence=clamp(view.y,.0,1.);
  float fresnel=pow(1.-incidence,4.);
  float sky=haze(),noon=max(.0,day);
  float night=1.-sky;
  vec2 uv=gl_FragCoord.xy/size;
  uv.y=1.-uv.y;
  float fetch=noise(p*.041+clock*.064);
  float chop=noise(p*vec2(.53,1.31)-clock*vec2(.21,.48))-.5;
  float wavelength=max(length(dFdx(p)),length(dFdy(p)));
  float a=swell(p,vec2(.53,-.89),1.37,fetch*4.);
  float b=swell(p,vec2(-1.63,-2.14),-2.34,fetch*5.2);
  float c=swell(p,vec2(1.29,-5.42),3.18,a);
  float micro=chop*(1.-smoothstep(.62,2.1,wavelength));
  vec2 slope=vec2(a*.34-b*.29+.21*c,.46*a+.34*b+.33*c)+micro*1.28;
  slope+=vec2(swell(p,vec2(.19,.265),.78,fetch*2.3),swell(p,vec2(-.22,.34),.62,fetch*3.))*.37;
  slope*=.57+.64*fetch;
  vec2 forward=normalize(view.xz+vec2(.00001));
  vec2 lateral=vec2(-forward.y,forward.x);
  float broken=dot(slope,forward);
  vec2 offset=vec2(dot(slope,lateral)*.0036,broken*(.017+.013*night));
  vec2 tap=uv+offset*smoothstep(.0,.042,min(uv.y,1.-uv.y));
  float lod=.19+.86*abs(broken)+.28*night;
  // Suppress high frequency ripples as their world-space footprint grows.
  float distant=smoothstep(.48,3.4,length(fwidth(p)));
  tap=mix(tap,uv,.42*distant);
  lod+=.72*distant;
  vec3 image=reflectionTap(tap,lod);
  vec3 shine=vec3(.0);
  if(quality>.5){
    vec2 spread=vec2(.00028,.0033+.0042*abs(broken)+.0027*night);
    vec3 wide=reflectionTap(tap-spread,lod+.43)+reflectionTap(tap+spread,lod+.43);
    image=.56*image+.22*wide;
    // Longer vertical footprints for bright lights seen at a grazing angle.
    if(day<.5){
      for(int i=1;i<=4;i++){
        float k=float(i);
        vec2 reach=vec2(.00043*slope.x,.008+.005*fresnel)*k;
        vec3 trail=reflectionTap(tap+reach,.85)+reflectionTap(tap-reach,.85);
        shine+=max(vec3(.0),trail-vec3(.28,.29,.39))*(.15-.019*k);
      }
    }
  }
  float visible=lighting(pt);
  vec3 shore=texture2D(district,p*vec2(1.,-1.)/2688.+.5,1.5).rgb;
  vec3 deep=mix(vec3(.009,.038,.071),vec3(.025,.195,.233),sky);
  vec3 shallow=mix(vec3(.014,.081,.118),vec3(.068,.395,.406),sky);
  float shoal=clamp(shore.b*.92+.16*noise(p*.027)+.33*noon,.0,1.);
  vec3 body=mix(deep,shallow,shoal)*(.77+.25*visible*sky+.11*fetch+.061*broken);
  if(districtScene)body*=vec3(.83,.88,1.02);
  vec3 result=mix(fog(body,pt),image*vec3(.89,.963,1.),.29+.57*fresnel+.17*night);
  result+=(1.-noon)*(.52+night*1.28)*shine;
  result+=image*night*vec3(.65,.53,.38)*(.86+.19*broken);
  result+=vec3(1.,.58,.23)*shore.b*(.13+.16*fetch+.084*broken)*(1.-noon);
  vec3 halfRay=normalize(sun+view+vec3(.00001));
  vec2 error=halfRay.xz-slope*.065;
  float lobe=dot(error,lateral)*dot(error,lateral)*240.+dot(error,forward)*dot(error,forward)*44.;
  float glitter=exp(-lobe)*(.24+.78*smoothstep(.22,.68,fetch+.36*broken));
  result+=vec3(1.,.738,.41)*sky*visible*glitter*(1.07-.52*noon);
  if(edition==4.)result+=shine*vec3(1.46,1.14,.86)+vec3(.0,.043,.046)*(.52+.41*fetch);
  vec3 excess=max(vec3(.0),result-.53);
  result+=excess/(1.+2.31*excess)-excess;
  gl_FragColor=vec4(facade(pt,result,.46),1.);
}`
