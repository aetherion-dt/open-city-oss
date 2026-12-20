// The map can identify a use and storey count, but rarely a finish. Use
// the same deterministic palette and floor spacing for geometry and glazing.
export const finish = {
  stone: 1,
  glass: 2,
  terrace: 3,
  ceramic: 4,
  marina: 5,
  spire: 6,
}
export function elevation(b) {
  const [id, name, , , h, base, , , , levels, use] = b
  let value = 2166136261
  for (const c of String(id))
    value = Math.imul(value ^ c.charCodeAt(0), 16777619)
  const seed = (value >>> 0) / 4294967296
  const floorHeight = (h - base) / (levels || 1)
  const storey =
    levels && floorHeight >= 2.5 && floorHeight <= 5.5
      ? floorHeight
      : (h - base) / Math.max(1, Math.round((h - base) / 3.5))
  let kind
  if (/^(116801004|172307471|172307472)$/.test(id)) kind = finish.marina
  else if (name === '롯데월드타워') kind = finish.spire
  else if (/apartments|residential|hotel|dormitory/.test(use))
    kind = finish.terrace
  else if (
    /public|civic|school|university|church|hospital/.test(use) ||
    name === 'Empire State Building'
  )
    kind = finish.stone
  else if (/office|commercial/.test(use)) kind = finish.glass
  else if (/retail|mall/.test(use)) kind = finish.ceramic
  else if (h > 78)
    kind =
      seed < 0.23 ? finish.stone : seed < 0.49 ? finish.terrace : finish.glass
  else
    kind =
      seed < 0.36 ? finish.ceramic : seed < 0.69 ? finish.stone : finish.glass
  return [kind, seed, Math.max(1, storey)]
}

// Executed only on vertical elevations. Preserve the original historical
// and landmark treatments where they supply the silhouette.
export const articulation = `
 if(!bk && abs(n.y)<.5 && !palace && r<.9998){
   float style=profile.x,seed=profile.y;
   // Broad palette and coursing survive the transition from close bays
   // to a whole block. Use local metres, independent of the terrain datum.
   vec2 ashlar=v/vec2(1.25,.56);
   ashlar.x+=.5*mod(floor(ashlar.y),2.);
   vec2 joint=abs(fract(ashlar)-.5);
   float groove=smoothstep(.45,.5,max(joint.x,joint.y));
   float stoneDetail=1.-smoothstep(.17,.72,df.y*scale/.56);
   float course=1.+stoneDetail*(.13*(rng(floor(ashlar)+seed)-.5)-.26*groove);
   float evening=1.-smoothstep(-.42,.21,day);
   float floorSeed=rng(vec2(id.y,seed*731.));
   float sideSeed=rng(vec2(floor(id.x*.25),seed*59.));
   vec3 ivory=mix(vec3(.67,.59,.47),vec3(.88,.86,.79),seed);
   vec3 rock=ivory*weather*(vec3(.39,.46,.56)*(.36+.64*haze())+vec3(.83,.66,.51)*a*haze());
   vec3 interiorTint=mix(vec3(1.,.65,.34),vec3(.69,.84,1.),smoothstep(.32,.96,floorSeed));
   float penumbra=smoothstep(.49,.87,local.y);
   float frame=smoothstep(.408-aa.x,.449+aa.x,fx);
   float office=step(.52,floorSeed)*(.42+.58*smoothstep(.18,.71,sideSeed));
   float cap=1.-smoothstep(.8,3.+df.y*2.,h-y);
   float amber=step(.53,seed);
   vec3 trim=mix(vec3(.52,.81,1.),vec3(1.,.66,.31),amber);
   if(style<1.5){
      // Masonry and deep reveals. A lintel casts a short shadow into the bay.
      float slit=1.-smoothstep(.27-aa.x,.30+aa.x,fx);
      float opening=slit*(1.-smoothstep(.33-aa.y,.37+aa.y,fy));
      vec3 relief=mix(rock*course,glass*(.73-.34*penumbra),opening);
      relief*=1.-.23*step(.28,fx)*(1.-step(.36,fx))-.16*band;
      relief+=rock*.48*slit*(1.-smoothstep(.011,.037+aa.y,abs(local.y-.14)));
      c=mix(c,relief,fine*.81);
      light*=.69+.52*slit;
      c+=rock*evening*.49*pow(1.-fx,6.)*smoothstep(.8,.98,y/h);
   }else if(style<2.5 || style>4.5){
      float jumbo=1.-smoothstep(.026,.047+aa.x*.43,abs(fract(uv.x*.25)-.5));
      float blind=step(.75,rnd)*smoothstep(.1+.55*sideSeed,.15+.55*sideSeed,local.y);
      vec3 alloy=mix(vec3(.65,.76,.79),vec3(.75,.48,.26),seed);
      float panel=rng(vec2(floor(uv.x*.5),id.y)+seed);
      float anodized=step(.63,seed);
      vec3 tint=mix(vec3(.78,.97,1.14),vec3(1.14,.92,.72),anodized);
      vec3 skyPane=glass*tint*(.93+.13*panel)*mix(vec3(.73,.97,1.02),vec3(.99,.90,.82),seed)*(.94-.37*penumbra);
      vec3 cover=mix(skyPane,rock*.83,blind*.59);
      float rails=1.-smoothstep(.045,.113+aa.y,abs(local.y-.145));
      cover=mix(cover,steel*.47,rails*.79);
      cover=mix(cover,alloy*(.26+.43*haze()+a*.57),max(jumbo*.89,frame*.56));
      c=mix(c,cover,.68*fine);
      light+=interiorTint*evening*office*(.24+.26*rnd)*gl*(1.-frame*.86)*fine;
      light*=1.-.51*blind;
      if(style>4.5){
         vec3 pearl=style>5.5?vec3(.56,.84,1.):vec3(1.,.67,.36);
         float spine=1.-smoothstep(.018,.048+aa.x*.14,abs(fract(uv.x/9.)-.5));
         c+=pearl*glow*(.29*spine+.28*cap+.081*ht);
         c+=pearl*evening*.25*(1.-smoothstep(.025,.082+aa.y*.28,abs(fract(uv.y/11.)-.5)));
      }
   }else if(style<3.5){
      vec3 plaster=mix(rock,vec3(.32,.38,.43)*(.36+.64*haze()),step(.73,sideSeed));
      vec3 balcony=mix(glass*.57,plaster,frame);
      balcony*=.93-.52*penumbra;
      balcony=mix(balcony,plaster,1.-smoothstep(.083,.16+aa.y,local.y));
      c=mix(c,balcony,fine*.69);
      light*=vec3(1.22,.97,.72);
   }else{
      vec3 clay=mix(vec3(.56,.235,.124),vec3(.74,.543,.33),seed)*weather*(.33+.47*haze()+.58*a);
      float rib=1.-smoothstep(.046,.19+aa.x,abs(fract(uv.x*3.)-.5));
      float panels=max(band*.88,max(rib*.83,frame));
      float glaze=pow(max(0.,dot(refl,sun)),22.);
      clay=clay*course*(.85+.24*sideSeed)+vec3(.47,.29,.14)*glaze*L*haze();
      c=mix(c,mix(glass*.71,clay,panels),.81*fine);
      light*=1.-.61*panels;
      c+=vec3(1.,.53,.17)*glow*.13*panels*(1.-penumbra);
   }
   c+=trim*cap*evening*(.17+.46*step(73.,h));
   c+=interiorTint*evening*(.056+.084*floorSeed)*ht;
   light*=1.+evening*.48;
 }
`
