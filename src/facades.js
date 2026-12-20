import * as T from 'three'
import { checkCamera } from './alignment'
import { cornerScale, radialFactor } from './optics'
import { scoreWalls, chooseWalls } from './sources'

const colors = ['#6ff6d6', '#ffb679', '#a3bbff', '#f9a0c5']
export const tint = (i) => colors[i]
const near = 45,
  far = 35000

function capture(renderer, city, shot, count) {
  const { width: w, height: h } = shot
  const camera = checkCamera(shot, w, h)
  const margin = Math.max(1, cornerScale(shot))
  camera.near = shot.regional ? 1 : near
  camera.zoom = 1 / margin
  camera.updateProjectionMatrix()
  const width = Math.round(w * margin),
    height = Math.round(h * margin)
  const radial = new T.Vector2(w * w, h * h).multiplyScalar(radialFactor(shot))
  const target = new T.WebGLRenderTarget(width, height, {
    depthTexture: new T.DepthTexture(width, height),
  })
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      radial: { value: radial },
      extent: { value: new T.Vector2(width, height) },
      margin: { value: margin },
    },
    vertexShader: `attribute vec4 meta;
 varying vec3 point,N;varying float id;
 void main(){point=position;N=normal;id=meta.z+1.;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 point,N;varying float id;
 uniform vec2 radial,extent;uniform float margin;
 void main(){
 vec2 d=(gl_FragCoord.xy/extent-.5)*margin;
 d*=1.+dot(d*d,radial);
 float edge=.5-max(abs(d.x),abs(d.y));
 float front=dot(N,normalize(cameraPosition-point));
 float weight=(1.-step(.5,abs(N.y)))*smoothstep(.14,.8,front)*smoothstep(.012,.09,edge);
 gl_FragColor=vec4(mod(id,256.)/255.,floor(id/256.)/255.,weight,1.);
 }`,
  })
  const scene = new T.Scene()
  scene.background = new T.Color(0)
  scene.add(new T.Mesh(city.geometry, mat))
  const prev = renderer.getRenderTarget()
  const bytes = new Uint8Array(width * height * 4)
  try {
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.readRenderTargetPixels(target, 0, 0, width, height, bytes)
  } catch (e) {
    target.dispose()
    throw e
  } finally {
    renderer.setRenderTarget(prev)
    mat.dispose()
  }
  return {
    target,
    margin,
    radial,
    eye: camera.position,
    matrix: camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse),
    scores: scoreWalls(bytes, count),
  }
}

// Compile exactly one branch per input photograph so the fragment shader
// stays within WebGL 2 sampler limits and never indexes a sampler dynamically.
export function facadeLayer(renderer, city, shots, textures, count, edits) {
  const original = city.geometry
  const clip = edits ? 1 : near
  const sources = []
  const previous = city.material
  const selection = new T.BufferAttribute(
    new Uint8Array(city.geometry.attributes.meta.count),
    1,
  )
  let material
  function dispose() {
    city.material = previous
    city.geometry.deleteAttribute('wallSource')
    if (city.geometry !== original) {
      city.geometry.dispose()
      city.geometry = original
    }
    for (const s of sources) s.target.dispose()
    material?.dispose()
  }
  try {
    if (edits?.length) {
      city.geometry = original.clone()
      const { position, meta } = city.geometry.attributes
      const changes = new Map(edits.map((e) => [e.id, e.proposed / e.original]))
      for (let i = 0; i < meta.count; i++) {
        const scale = changes.get(meta.getZ(i))
        if (scale) position.setY(i, position.getY(i) * scale)
      }
      city.geometry.computeBoundingSphere()
    }
    for (const shot of shots) sources.push(capture(renderer, city, shot, count))
    const scores = sources.map((s) => s.scores)
    const { result, counts } = chooseWalls(scores)
    const meta = city.geometry.attributes.meta
    for (let i = 0; i < meta.count; i++) selection.setX(i, result[meta.getZ(i)])
    city.geometry.setAttribute('wallSource', selection)
    const uniforms = {
      ...previous.uniforms,
      photoMix: { value: 0.82 },
      showSources: { value: false },
    }
    let declarations = '',
      branches = ''
    sources.forEach(({ target, margin, radial, eye, matrix }, i) => {
      const values = {
        pic: textures[i],
        depthMap: target.depthTexture,
        extent: margin,
        k: radial,
        origin: eye,
        transform: matrix,
        tag: new T.Color(tint(i)).convertLinearToSRGB(),
      }
      const types = [
        'sampler2D',
        'sampler2D',
        'float',
        'vec2',
        'vec3',
        'mat4',
        'vec3',
      ]
      const args = Object.entries(values).map(([name, value], j) => {
        const key = 'mv_' + name + i
        declarations += 'uniform ' + types[j] + ' ' + key + ';\n'
        uniforms[key] = { value }
        return key
      })
      branches +=
        'if(abs(sourceId-' +
        (i + 1) +
        '.)<.4)return sampleWall(p,n,c,' +
        args.join(',') +
        ');\n'
    })
    const addition = `varying float sourceId;
   uniform bool showSources;uniform float photoMix;
   ${declarations}
   vec3 sampleWall(vec3 p, vec3 n, vec3 c,sampler2D pic,sampler2D depthMap,float extent,vec2 k,vec3 origin,mat4 transform,vec3 tag){
    vec4 q=transform*vec4(p,1.);
    if(q.w<${clip}.||abs(n.y)>.5)return c;
    vec2 d=.5*q.xy/q.w;
    vec2 uv=d+.5;
    d*=extent;
    d*=1.+dot(d*d,k);
    float edge=.5-max(abs(d.x),abs(d.y));
    float face=dot(n,normalize(origin-p));
    if(edge<=.012||face<=.14)return c;
    float z=texture2D(depthMap,uv).x;
    float meters=${clip}./(1.-z*(1.-${clip}./35000.));
    float tol=.22+q.w*.0016/max(face,.22);
    float visibility=1.-smoothstep(tol,2.*tol,abs(meters-q.w));
    float mask=visibility*smoothstep(.012,.08,edge)*smoothstep(.14,.45,face);
    vec2 st=d+.5;
    float lod=clamp(log2(max(1.,length(fwidth(st)*vec2(textureSize(pic,0)))*.58)),.12,4.);
    vec3 texel=textureLod(pic,st,lod).rgb;
    vec3 low=textureLod(pic,st,lod+2.5).rgb;
    float grazing=pow(1.-abs(dot(n,normalize(cameraPosition-p))),3.);
    vec3 result=texel+clamp(texel-low,-.1,.1)*.22;
    result=mix(result,c,.08+.22*grazing)+vec3(.07,.105,.14)*grazing;
    result*=.96+.04*smoothstep(.0,.28,abs(fract(p.y/3.8)-.5));
    return mix(c,showSources?mix(c,tag,.76):result,mask*(showSources?1.:photoMix));
   }
   vec3 multiWall(vec3 p,vec3 n,vec3 c){
     ${branches}
     return c;
   }
  `
    material = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms,
      vertexShader:
        'attribute float wallSource; varying float sourceId;\n' +
        previous.vertexShader.replace(
          'void main(){',
          'void main(){sourceId=wallSource;',
        ),
      fragmentShader:
        addition +
        previous.fragmentShader.replace(
          'wallPhoto(pt,n,fog(c,pt))',
          'multiWall(pt,n,fog(c,pt))',
        ),
    })
    city.material = material
    // Read only on demand. Map the undistorted ID buffer back to photo UVs.
    function extract(id) {
      const i = result[id] - 1
      if (i < 0) return
      const { target, margin, radial } = sources[i],
        { width: w, height: h } = target
      const { width, height } = shots[i]
      const buffer = new Uint8Array(w * h * 4)
      renderer.readRenderTargetPixels(target, 0, 0, w, h, buffer)
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const g = canvas.getContext('2d')
      g.drawImage(textures[i].image, 0, 0, width, height)
      const raw = g.getImageData(0, 0, width, height),
        image = g.createImageData(w, h)
      let x0 = w,
        y0 = h,
        x1 = -1,
        y1 = -1
      for (let k = 0; k < buffer.length; k += 4) {
        if (buffer[k] + 256 * buffer[k + 1] !== id + 1 || buffer[k + 2] < 12)
          continue
        const x = (k / 4) % w,
          y = h - 1 - Math.floor(k / 4 / w)
        const u = ((x + 0.5) / w - 0.5) * margin,
          v = ((y + 0.5) / h - 0.5) * margin
        const f = 1 + u * u * radial.x + v * v * radial.y
        const sx = Math.floor((u * f + 0.5) * width),
          sy = Math.floor((v * f + 0.5) * height)
        if (sx < 0 || sx >= width || sy < 0 || sy >= height) continue
        const b = (sy * width + sx) * 4
        image.data.set(raw.data.subarray(b, b + 4), (y * w + x) * 4)
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x)
        y0 = Math.min(y0, y)
        y1 = Math.max(y1, y)
      }
      if (x1 < x0) return
      canvas.width = x1 - x0 + 1
      canvas.height = y1 - y0 + 1
      g.putImageData(image, -x0, -y0)
      return canvas
    }
    return { counts, result, scores, uniforms, dispose, extract }
  } catch (e) {
    dispose()
    throw e
  }
}
