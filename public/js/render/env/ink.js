// Hand-worked surfaces. Every big material gets pattern drawn into it by the shader, in world space, so there are no seams and nothing to download:
// cracked mud and brushed colour on open ground, tufts where it turns green, blown ridges on snow, chiselled and painted bands on rock.
const LIB = /* glsl */`
varying vec3 vWP; varying vec3 vWN;
float ih(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float in2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(ih(i),ih(i+vec2(1,0)),f.x),mix(ih(i+vec2(0,1)),ih(i+vec2(1,1)),f.x),f.y); }
float ifb(vec2 p){ return in2(p)*0.55+in2(p*2.1+7.0)*0.3+in2(p*4.3+3.0)*0.15; }
float crack(vec2 p){ vec2 n=floor(p), f=fract(p); float a=8.0, b=8.0; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)), o=vec2(ih(n+g),ih(n+g+17.3))*0.85, r=g+o-f; float d=dot(r,r); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return sqrt(b)-sqrt(a); }
float tuft(vec2 p, float w){ vec2 n=floor(p), f=fract(p)-0.5; float a=(ih(n)-0.5)*1.5, l=f.x*cos(a)-f.y*sin(a)+(ih(n+3.1)-0.5)*0.4, m=f.x*sin(a)+f.y*cos(a); return smoothstep(w+0.05,w,abs(l+m*m*0.5))*smoothstep(0.48,0.3,abs(m))*step(0.25,ih(n+9.7)); }
float zig(float x, float y, float n){ return abs(fract(x*n)-0.5)*2.0-y; }
`;
const GROUND = /* glsl */`{
  vec3 c=diffuseColor.rgb; vec2 p=vWP.xz; float dist=length(vWP-cameraPosition), near=exp(-dist/70.0), mid=exp(-dist/220.0), steep=smoothstep(0.86,0.6,vWN.y);
  float green=smoothstep(0.0,0.09,c.g-c.r*0.94), snow=smoothstep(0.42,0.62,min(c.r,min(c.g,c.b))), dry=(1.0-green)*(1.0-snow);
  float b=ifb(p*0.09+ifb(p*0.05)*1.6), q=floor(b*5.0+0.5*in2(p*1.7))/5.0; c*=mix(1.0,0.7+q*0.62,mid*(1.0-0.6*snow)); c=mix(c,c*vec3(1.12,0.92,1.1),step(0.62,b)*0.5*dry); // broad brush marks
  float e=crack(p*0.42+in2(p*0.6)*0.5); c*=1.0-near*dry*(1.0-steep)*0.62*smoothstep(0.075,0.02,e)*smoothstep(0.35,0.55,ifb(p*0.03+4.0)+0.12);
  float t1=tuft(p*1.5,0.07), t2=tuft(p*2.3+5.0,0.08); c=mix(c,c*vec3(0.5,0.62,0.55),t1*near*green); c=mix(c,c*vec3(1.5,1.35,0.8),t2*near*green);
  float ridge=sin(p.x*0.9+p.y*0.5+ifb(p*0.12)*9.0); c=mix(c,c*vec3(0.62,0.74,0.98),snow*mid*smoothstep(0.35,0.85,ridge)*0.75);
  float bed=vWP.y*0.55+in2(p*0.12)*1.3; c*=mix(1.0,0.66+0.5*step(0.34,fract(bed)),steep*(1.0-snow)*mid); diffuseColor.rgb=c; }`;
const ROCK = /* glsl */`{
  vec3 c=diffuseColor.rgb; float dist=length(vWP-cameraPosition), near=exp(-dist/110.0), mid=exp(-dist/420.0), wall=smoothstep(0.75,0.35,abs(vWN.y)); float x=abs(vWN.x)>abs(vWN.z)?vWP.z:vWP.x, y=vWP.y;
  float snow=smoothstep(0.5,0.68,min(c.r,min(c.g,c.b)));
  float chis=ifb(vec2(x*0.8,y*0.11)); c*=mix(1.0,0.6+0.75*floor(chis*4.0+0.5)/4.0,wall*mid*(1.0-snow*0.7)); // vertical chisel marks
  float cr=crack(vec2(x*0.16,y*0.09)+in2(vec2(x,y)*0.2)*0.7); c*=1.0-0.55*near*smoothstep(0.06,0.015,cr);
  float row=y/17.0+in2(vec2(x*0.015,1.0))*0.5, id=floor(row), v=fract(row)*17.0; if(ih(vec2(id,4.0))>0.35&&wall>0.4&&snow<0.4){ // a painted frieze round the cliff, worn away in places
    float worn=step(0.4,ifb(vec2(x,y)*0.5+id*9.0)), k=0.0; if(v<2.6){ float yy=v/2.6; k=ih(vec2(id,8.0))>0.5?step(0.0,zig(x,yy,0.24))*step(zig(x,yy,0.24),0.42):step(abs(fract(x*0.22)-0.5)*2.0+abs(yy-0.5)*2.0,0.8)*step(0.34,abs(fract(x*0.22)-0.5)*2.0+abs(yy-0.5)*2.0); } else if(v>2.9&&v<3.2) k=1.0;
    c=mix(c,mix(uPaint,uPaint2,step(0.5,ih(vec2(id,2.0)))),k*worn*0.72*mid); }
  diffuseColor.rgb=c; }`;
// Years of weather on anything that stands up: rain streaks, soot, damp, seams and flaked paint. uWear says how bad it has got.
const WEAR = /* glsl */`
vec3 worn(vec3 c, float x, float y, float k, float amt, float wall){
  float st=ifb(vec2(x*1.9*k,y*0.13*k)), fine=in2(vec2(x*7.0*k,y*0.4*k)), blot=ifb(vec2(x,y)*0.33*k+3.0), edge=ifb(vec2(x,y)*1.1*k+blot*3.0);
  float run=smoothstep(0.5,0.72,st)*(0.55+0.45*fine), damp=smoothstep(0.56,0.62,blot), flake=smoothstep(0.66,0.69,edge)*smoothstep(0.38,0.6,blot);
  c*=1.0-amt*wall*0.55*floor(run*4.0+0.4)/4.0; c=mix(c,c*vec3(0.62,0.6,0.55),amt*damp*0.6); float g=dot(c,vec3(0.3,0.59,0.11)); c=mix(c,vec3(g)*vec3(1.5,1.4,1.22)+0.012,amt*flake*wall*0.55);
  float rust=smoothstep(0.63,0.75,ifb(vec2(x*0.9*k+9.0,y*0.1*k)))*smoothstep(0.45,0.7,fine); c=mix(c,g*vec3(1.5,0.72,0.34)+vec3(0.02,0.006,0.0),amt*rust*wall*0.5); return c; }`;
const MEGA = /* glsl */`{
  vec3 c=diffuseColor.rgb; float wall=smoothstep(0.8,0.4,abs(vWN.y)), x=abs(vWN.x)>abs(vWN.z)?vWP.z:vWP.x, y=vWP.y; c=worn(c,x,y,0.09,min(1.0,uWear+0.15),wall);
  vec2 g=vec2(x/17.0+floor(y/23.0)*0.5,y/23.0), f=abs(fract(g)-0.5), w=max(fwidth(g),vec2(0.012)); float seam=max(smoothstep(0.5-w.x*1.4,0.5,f.x),smoothstep(0.5-w.y*1.4,0.5,f.y)); c*=1.0-0.38*seam*wall*step(w.x,0.2); c*=0.84+0.3*ih(floor(g+0.5)); diffuseColor.rgb=c; }`;
const PROP = /* glsl */`{
  vec3 c=diffuseColor.rgb; float near=exp(-length(vWP-cameraPosition)/60.0); float g=ifb(vec2((vWP.x+vWP.z)*2.6,vWP.y*2.2)); c*=mix(1.0,0.72+0.56*floor(g*5.0)/4.0,near); float x=abs(vWN.x)>abs(vWN.z)?vWP.z:vWP.x; c=worn(c,x,vWP.y,1.0,uWear*(0.35+0.65*exp(-length(vWP-cameraPosition)/160.0)),smoothstep(0.8,0.4,abs(vWN.y))); diffuseColor.rgb=c; }`;
const ROAD = /* glsl */`{
  vec3 c=diffuseColor.rgb; vec2 p=vWP.xz; float near=exp(-length(vWP-cameraPosition)/75.0), snow=smoothstep(0.5,0.7,min(c.r,min(c.g,c.b))); float b=floor(ifb(p*0.16)*5.0+in2(p*2.2)*0.6)/5.0; c*=mix(1.0,0.8+b*0.4,near);
  float e=crack(p*0.3+in2(p*0.4)*0.7); c*=1.0-near*(1.0-snow)*0.34*smoothstep(0.05,0.012,e); diffuseColor.rgb=c; }`;
const KIND = { ground: GROUND, rock: ROCK, prop: PROP, road: ROAD, mega: MEGA };
export function inked(mat, kind, th) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uPaint = { value: th.inkA }; s.uniforms.uPaint2 = { value: th.inkB }; s.uniforms.uWear = { value: th.wear ?? 0.5 };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uPaint, uPaint2; uniform float uWear;\n${LIB}${WEAR}`).replace('#include <color_fragment>', `#include <color_fragment>\n${KIND[kind]}`);
    if (kind === 'mega') s.vertexShader = s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n#ifdef USE_FOG\nvFogDepth *= .35;\n#endif'); // giants show through the murk
  };
  mat.customProgramCacheKey = () => `ink-${kind}`; return mat;
}
