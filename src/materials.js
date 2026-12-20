// Architectural finishes in metres. The procedural grain is bound to the
// wall, and octave weights drop to zero before details become subpixel.
export const finishes = `
float plaster(vec2 metres){
 vec2 footprint=fwidth(metres);
 float size=max(footprint.x,footprint.y);
 float grain=(noise(metres*3.7)-.5)*(1.-smoothstep(.08,.29,size));
 float streak=noise(metres*vec2(.97,.076));
 float patches=noise(metres*.12);
 return .95+.16*grain+.15*(patches-.5)-.19*smoothstep(.59,.91,streak);
}

// Trace the view ray from the glazing to the first wall, ceiling or floor.
// All room geometry lives in facade-local coordinates, behind the window.
vec3 interior(vec2 cell,vec2 id,vec3 view,vec3 n,float seed,float daylight,
              float lit,vec3 lamp,float pixel){
 vec2 p=clamp((cell-.5)*vec2(1.14,1.29)+.5,.002,.998);
 vec3 tangent=vec3(-n.z,0.,n.x);
 vec2 slope=-vec2(dot(view,tangent),view.y)/max(.15,abs(dot(view,n)));
 vec2 face=step(vec2(0.),slope);
 vec2 time=abs(face-p)/max(abs(slope),vec2(.001));
 float depth=1.13+.46*seed;
 float t=min(depth,min(time.x,time.y));
 vec2 hit=p+slope*t;
 float side=step(time.x,t);
 float ceiling=step(time.y,t)*face.y;
 float back=step(depth,t);
 float u=mix(t/depth,hit.x,back);
 float seam=1.-smoothstep(.02,.13,min(u,1.-u));
 vec3 plasterTint=mix(vec3(.65,.54,.45),vec3(.94,.95,1.),seed);
 vec3 wall=plasterTint*(.21+.28*side+.19*back+.47*ceiling);
 wall*=1.-.28*seam;
 // Dark silhouettes at the rear, luminous pendant or ceiling strip.
 float furniture=1.-smoothstep(.2,.26,hit.y);
 wall*=1.-back*furniture*smoothstep(.15,.21,hit.x)*.74;
 float fixture=(1.-smoothstep(.014,.052,abs(hit.x-.5)))*ceiling;
 float curtain=1.-smoothstep(.04,.07+pixel*.4,min(p.x,1.-p.x)-.27*step(.73,seed));
 float folds=.77+.19*sin(47.*p.x)*(1.-smoothstep(.01,.13,pixel));
 wall=mix(wall+fixture*.96,plasterTint*.73*folds,curtain);
 float shade=step(.54,rng(id+7.))*smoothstep(.35+.51*seed,.42+.51*seed,p.y);
 wall=mix(wall,vec3(.3+.045*cos(69.*p.y)*(1.-smoothstep(.015,.11,pixel))),shade);
 return wall*(lamp*lit*1.63+vec3(.10,.14,.17)*daylight);
}
`

// Approximate hemispherical occlusion at two scales from nearby roof heights.
// Shadows near the base pick up warm pavement and cooler skylight above.
export const bounce = `
vec3 indirect(vec3 p,vec3 n,float localHeight){
 vec2 side=vec2(n.z,-n.x);
 vec2 uv=mapUV(p.xz+n.xz*12.);
 vec2 offset=side*vec2(1.,-1.)/2688.;
 vec2 farUV=mapUV(p.xz+n.xz*56.);
 vec4 h=1.-vec4(textureLod(heights,uv+offset*7.,0.).x,
                textureLod(heights,uv-offset*7.,0.).x,
                textureLod(heights,farUV+offset*32.,0.).x,
                textureLod(heights,farUV-offset*32.,0.).x);
 float block=dot(smoothstep(vec4(0.),vec4(23.,23.,89.,89.),1024.*h-p.y),vec4(.25));
 float sky=1.-block;
 vec3 spill=textureLod(district,uv,3.4).rgb;
 vec3 warm=vec3(1.,.57,.29)*(.08+.38*spill.r+.45*spill.b);
 // Broad diffuse return off a sun-facing neighbour. Use local height
 // for pavement spill on hills and world height for occlusion.
 float nearWall=dot(vec2(.5),smoothstep(vec2(2.),vec2(24.),1024.*h.xy-p.y));
 float sunFacing=max(.0,dot(-n,sun));
 vec3 returnLight=vec3(.107,.076,.053)*nearWall*sunFacing*haze();
 return returnLight+warm*exp(-max(0.,localHeight)*.041)*(1.-.67*max(day,0.))
   + vec3(.052,.078,.115)*sky*(.44+.56*haze())-block*vec3(.042,.051,.059);
}
`
