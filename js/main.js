// Scene 01 - The Mystery Beneath the Sea
(function(){
  var N = window.NZ, E = window.ENV, CAM = window.CAM;
  var params = new URLSearchParams(location.search);
  var still = params.get('still') === '1';
  var fixedT = params.has('t') ? parseFloat(params.get('t')) : null;
  var dbgCam = params.get('cam'), dbgLook = params.get('look'), dbgFov = parseFloat(params.get('fov')||'40');
  var dbgFocus = params.has('focus') ? parseFloat(params.get('focus')) : 0;

  var canvas = document.getElementById('c');
  var renderer = new THREE.WebGLRenderer({canvas:canvas, antialias:false, alpha:false, powerPreference:'high-performance', preserveDrawingBuffer:true});
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  var isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  var maxPR = isMobile ? 1.4 : 1.75;
  var curPR = Math.min(window.devicePixelRatio||1, maxPR);

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020a12);

  var camera = new THREE.PerspectiveCamera(40, 16/9, 0.05, 320);

  // ---------------- lights ----------------
  var sun = new THREE.DirectionalLight(0xc6e8ff, 3.6);
  sun.position.set(9, 30, 12);
  sun.target.position.set(0, 0, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(isMobile?1024:2048, isMobile?1024:2048);
  sun.shadow.camera.left = -16; sun.shadow.camera.right = 16;
  sun.shadow.camera.top = 16; sun.shadow.camera.bottom = -16;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 70;
  sun.shadow.bias = -0.0009;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 2.5;
  scene.add(sun); scene.add(sun.target);

  var hemi = new THREE.HemisphereLight(0x2a6484, 0x05121a, 0.95);
  scene.add(hemi);
  var amb = new THREE.AmbientLight(0x0e3044, 0.80);
  scene.add(amb);

  // ---------------- world ----------------
  var seabed = E.seabed(scene);
  E.walls(scene);
  E.rubble(scene);
  var wreck = window.WRECK.build(scene);

  var mechPos = new THREE.Vector3(3.42, E.heightAt(3.42, 6.0)+0.105, 6.0);
  var mech = window.MECH.build(scene, mechPos);

  var caustics = E.caustics(scene);
  var shafts = E.shafts(scene);
  var snow = E.snow(scene, isMobile?4500:9000);

  // a soft warm-ish rim light so the bronze separates from the sand
  var rim = new THREE.PointLight(0x7fb6d8, 1.6, 3.2, 2.0);
  rim.position.set(mechPos.x-0.5, mechPos.y+0.55, mechPos.z-0.55);
  scene.add(rim);

  // a shaft of light pooling on the artifact (the light that finds it)
  var hero = new THREE.SpotLight(0xe6f1f6, 16.0, 7.0, 0.62, 0.55, 1.6);
  hero.position.set(mechPos.x-1.1, mechPos.y+4.4, mechPos.z+0.9);
  hero.target.position.copy(mechPos);
  hero.castShadow = true;
  hero.shadow.mapSize.set(1024,1024);
  hero.shadow.camera.near = 0.5; hero.shadow.camera.far = 9;
  hero.shadow.bias = -0.0015;
  scene.add(hero); scene.add(hero.target);

  var heroKey = new THREE.PointLight(0xcfe2ea, 2.4, 1.9, 2.0);
  heroKey.position.set(mechPos.x+0.25, mechPos.y+0.95, mechPos.z+0.55);
  scene.add(heroKey);

  var post = new window.POST(renderer);

  // ---------------- sizing (16:9 stage, letterboxed) ----------------
  var stage = document.getElementById('stage');
  function resize(){
    var W = window.innerWidth, H = window.innerHeight;
    var w = W, h = Math.round(W*9/16);
    if(h > H){ h = H; w = Math.round(H*16/9); }
    canvas.style.width = w+'px'; canvas.style.height = h+'px';
    renderer.setPixelRatio(curPR);
    renderer.setSize(w, h, false);
    var db = renderer.getDrawingBufferSize(new THREE.Vector2());
    post.setSize(db.x, db.y);
    camera.aspect = 16/9;
    camera.updateProjectionMatrix();
    snow.material.uniforms.uPR.value = curPR;
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------------- loop ----------------
  var DUR = CAM.DUR;
  var clock = new THREE.Clock();
  var elapsed = 0;
  var frames = 0, acc = 0, slowStreak = 0;

  function fadeFor(t){
    var tt = t % DUR;
    var fin = N.smoothstep(0.0, 3.0, tt);
    var fout = 1.0 - N.smoothstep(DUR-5.5, DUR-0.15, tt);
    return Math.min(fin, fout);
  }

  function frame(){
    var dt = Math.min(clock.getDelta(), 0.1);
    elapsed += dt;
    var t = fixedT !== null ? fixedT : elapsed;
    var shot = CAM.update(camera, t);
    if(dbgCam){
      var cp = dbgCam.split(',').map(Number), cl = dbgLook.split(',').map(Number);
      camera.position.set(cp[0],cp[1],cp[2]); camera.lookAt(cl[0],cl[1],cl[2]);
      camera.fov = dbgFov; camera.updateProjectionMatrix();
      if(dbgFocus>0) shot = {focus: dbgFocus, aperture: 0.35};
    }
    var tt = t % DUR;
    caustics.material.uniforms.uTime.value = t;
    shafts.children.forEach(function(s){ s.material.uniforms.uTime.value = t; });
    snow.material.uniforms.uTime.value = t;
    snow.material.uniforms.uCam.value.copy(camera.position);
    snow.material.uniforms.uFocus.value = shot.focus;

    var deep = N.smoothstep(0.0, 1.0, tt);
    post.render(scene, camera, {
      focus: shot.focus,
      aperture: shot.aperture,
      exposure: 1.55,
      time: t,
      fade: still ? 1.0 : fadeFor(t),
      fogDensity: 0.045,
      fogColor: new THREE.Color(0x03101a),
      threshold: 0.80,
      bloom: 0.8
    });

    // adaptive resolution, only when not capturing a still
    if(!still){
      acc += dt; frames++;
      if(frames >= 45){
        var avg = acc/frames;
        if(avg > 0.034 && curPR > 0.7){ slowStreak++; if(slowStreak>=2){ curPR = Math.max(0.7, curPR-0.35); resize(); slowStreak=0; } }
        else slowStreak = 0;
        acc = 0; frames = 0;
      }
    }
    if(still){
      window.__frames = (window.__frames||0)+1;
      if(window.__frames > 8){ document.title = 'READY'; return; }
    }
    requestAnimationFrame(frame);
  }

  window.__scene = {scene:scene, camera:camera, renderer:renderer, mech:mech, mechPos:mechPos, DUR:DUR, rerender:frame};
  requestAnimationFrame(frame);
})();
