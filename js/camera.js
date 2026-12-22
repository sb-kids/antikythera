// Cinematic camera: one continuous move, keyframed, looped
window.CAM = (function(){
  var N = window.NZ;

  // t, position, target, fov, focus distance (m), aperture strength
  var KEYS = [
    { t:  0.0, p:[ 8.0,12.0,36.0], l:[ 0.0, 5.5,-4.0], fov:42, focus:26.0, ap:0.16 },
    { t: 12.0, p:[ 5.0, 8.0,26.0], l:[-0.5, 3.0, 0.0], fov:41, focus:20.0, ap:0.20 },
    { t: 24.0, p:[ 3.8, 4.0,17.0], l:[-1.2, 1.1, 1.5], fov:42, focus:16.0, ap:0.26 },
    { t: 34.0, p:[ 1.8, 2.0,11.5], l:[-1.4, 0.9, 3.5], fov:44, focus:11.0, ap:0.32 },
    { t: 43.0, p:[ 0.2, 1.30, 7.0], l:[-1.0, 0.85,2.0], fov:46, focus: 7.0, ap:0.40 },
    { t: 51.0, p:[ 1.0, 1.05, 5.2], l:[ 2.8, 0.35, 6.2], fov:44, focus: 4.2, ap:0.40 },
    { t: 58.0, p:[ 3.98, 1.09, 7.55], l:[ 3.42, 0.16, 6.02], fov:40, focus: 1.95, ap:0.44 },
    { t: 65.0, p:[ 3.88, 0.91, 7.26], l:[ 3.42, 0.16, 6.02], fov:36, focus: 1.58, ap:0.48 },
    { t: 72.0, p:[ 3.80, 0.79, 7.06], l:[ 3.42, 0.15, 6.02], fov:33, focus: 1.32, ap:0.50 },
    { t: 79.0, p:[ 3.76, 0.71, 6.94], l:[ 3.42, 0.15, 6.02], fov:31, focus: 1.16, ap:0.52 },
    { t: 86.0, p:[ 3.75, 0.69, 6.90], l:[ 3.42, 0.15, 6.02], fov:30, focus: 1.09, ap:0.52 },
    { t: 94.0, p:[ 3.78, 0.75, 6.99], l:[ 3.42, 0.15, 6.02], fov:30, focus: 1.21, ap:0.50 },
    { t:101.0, p:[ 3.85, 0.86, 7.18], l:[ 3.42, 0.17, 6.03], fov:33, focus: 1.44, ap:0.46 },
    { t:108.0, p:[ 3.95, 0.95, 7.30], l:[ 3.4, 0.32, 6.0], fov:34, focus: 1.5, ap:0.45 },
    { t:114.0, p:[ 5.20, 2.60, 9.60], l:[ 2.2, 0.60, 5.2], fov:38, focus: 5.0, ap:0.30 }
  ];
  var DUR = KEYS[KEYS.length-1].t;

  function hermite(times, vals, t){
    var n = times.length;
    if(t <= times[0]) return vals[0];
    if(t >= times[n-1]) return vals[n-1];
    var i=0; while(i<n-2 && t>times[i+1]) i++;
    var h = times[i+1]-times[i];
    var s = (t-times[i])/h;
    var v0=vals[i], v1=vals[i+1];
    var m0, m1;
    if(i>0) m0 = (vals[i+1]-vals[i-1])/(times[i+1]-times[i-1])*h*0.9;
    else m0 = (v1-v0)*0.55;
    if(i+2<n) m1 = (vals[i+2]-vals[i])/(times[i+2]-times[i])*h*0.9;
    else m1 = (v1-v0)*0.55;
    var s2=s*s, s3=s2*s;
    return (2*s3-3*s2+1)*v0 + (s3-2*s2+s)*m0 + (-2*s3+3*s2)*v1 + (s3-s2)*m1;
  }
  function chan(getter){
    return KEYS.map(getter);
  }
  var times = KEYS.map(function(k){ return k.t; });
  var px=chan(function(k){return k.p[0];}), py=chan(function(k){return k.p[1];}), pz=chan(function(k){return k.p[2];});
  var lx=chan(function(k){return k.l[0];}), ly=chan(function(k){return k.l[1];}), lz=chan(function(k){return k.l[2];});
  var fv=chan(function(k){return k.fov;}), fo=chan(function(k){return k.focus;}), ap=chan(function(k){return k.ap;});

  function drift(t, seed, amp){
    return Math.sin(t*0.41+seed)*amp + Math.sin(t*1.13+seed*2.3)*amp*0.35 + Math.sin(t*2.7+seed*4.1)*amp*0.12;
  }

  function update(cam, t){
    var tt = t % DUR;
    var p = new THREE.Vector3(hermite(times,px,tt), hermite(times,py,tt), hermite(times,pz,tt));
    var l = new THREE.Vector3(hermite(times,lx,tt), hermite(times,ly,tt), hermite(times,lz,tt));
    var fov = hermite(times,fv,tt);
    var focus = hermite(times,fo,tt);
    var aperture = hermite(times,ap,tt);
    // organic drift, gentler as the shot gets tighter
    var tight = N.smoothstep(60.0, 95.0, tt);
    var amp = N.mix(0.055, 0.006, tight);
    p.x += drift(tt, 1.7, amp); p.y += drift(tt, 5.3, amp*0.75); p.z += drift(tt, 9.1, amp*0.9);
    l.x += drift(tt, 3.1, amp*0.5); l.y += drift(tt, 7.7, amp*0.5); l.z += drift(tt, 11.3, amp*0.5);
    // keep the lens above the sand
    var floorY = window.ENV.heightAt(p.x, p.z) + 0.22;
    if(p.y < floorY) p.y = floorY;
    cam.position.copy(p);
    cam.lookAt(l);
    cam.fov = fov;
    cam.updateProjectionMatrix();
    return {focus: focus, aperture: aperture};
  }

  return {update: update, DUR: DUR, KEYS: KEYS};
})();
