import * as T from 'three'

// Capture one roof/wall depth buffer with the uncropped source intrinsics.
// It stays fixed while the viewing camera turns and when output aspect changes.
export function capturePlate(renderer, city, U, shot, cam) {
  const aspect = shot.aspect,
    extent = 1536
  const w = Math.round(extent * Math.min(1, aspect)),
    h = Math.round(extent * Math.min(1, 1 / aspect))
  const target = new T.WebGLRenderTarget(w, h, {
    depthTexture: new T.DepthTexture(w, h),
  })
  const view = new T.PerspectiveCamera(
    (2 * Math.atan(0.5 / (shot.focal * aspect)) * 180) / Math.PI,
    aspect,
    0.35,
    35000,
  )
  view.position.copy(cam.position)
  view.quaternion.copy(cam.quaternion)
  view.updateMatrixWorld()
  U.projectionPhoto.value.multiplyMatrices(
    view.projectionMatrix,
    view.matrixWorldInverse,
  )
  U.photoEye.value.copy(view.position)
  const scene = new T.Scene(),
    depth = new T.MeshBasicMaterial({ side: T.DoubleSide, colorWrite: false })
  scene.add(new T.Mesh(city.geometry, depth))
  const previous = renderer.getRenderTarget()
  try {
    renderer.setRenderTarget(target)
    renderer.render(scene, view)
  } finally {
    renderer.setRenderTarget(previous)
    depth.dispose()
  }
  U.photoDepth.value = target.depthTexture
  U.hasPlate.value = 1
  return () => {
    U.hasPlate.value = 0
    U.photoDepth.value = null
    target.dispose()
  }
}

export const photoTransfer = `
uniform sampler2D photoDepth;
uniform vec3 photoEye;
// Reject roofs, back faces and surfaces hidden behind nearer buildings.
vec3 wallPhoto(vec3 p,vec3 n,vec3 c){
 if(hasPlate<.5)return facade(p,c,.91);
 if(drape<.001||abs(n.y)>.5)return c;
 vec4 q=projectionPhoto*vec4(p,1.);
 vec2 uv=.5+.5*q.xy/max(.01,q.w);
 vec2 border=min(uv,1.-uv);
 if(min(border.x,border.y)<0.||q.w<1.)return c;
 vec3 V=normalize(photoEye-p);
 float incidence=dot(n,V);
 float projected=texture2D(photoDepth,uv).x;
 float distanceM=.35/(1.-projected*(1.-.35/35000.));
 float tolerance=.24+q.w*.0022/max(.22,incidence);
 float visibility=1.-smoothstep(tolerance,2.*tolerance,abs(distanceM-q.w));
 float mask=smoothstep(.01,.077,min(border.x,border.y))*smoothstep(.12,.48,incidence)*visibility;
 vec3 sampleColor=textureLod(plate,uv,1.05).rgb;
 vec3 baseColor=textureLod(plate,uv,3.6).rgb;
 vec3 grain=clamp(sampleColor-baseColor,vec3(-.19),vec3(.19));
 return mix(c,baseColor+grain*.91,mask*drape);
}
`
