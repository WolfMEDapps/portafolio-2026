/**
 * arte.js — Sección ARTE
 * Imagen de fondo como textura (calidad perfecta)
 * Distorsión UV tipo vidrio líquido cuando los círculos pasan sobre ella
 * r182 ES Modules
 */

import * as THREE from 'three';

// ══════════════════════════════════════════════════════
//  PANEL DE CONTROL — FONDO
// ══════════════════════════════════════════════════════
var FONDO = {
    path:            'assets/Fondo/04 Nuevo.png',
    scale:           22,        // alto de la imagen en unidades world
    posX:            0,         // posición horizontal
    posY:            0,        // posición vertical
    rippleRadius:    0.4,      // radio de influencia de cada círculo (en UV, 0–1)
    rippleWaves:     5.0,       // cantidad de ondas dentro del radio
    rippleSpeed:     2.0,       // velocidad de propagación de las ondas
    rippleStrength:  0.01      // amplitud de la distorsión
};

// ══════════════════════════════════════════════════════
//  CONFIG GENERAL
// ══════════════════════════════════════════════════════
var CFG = {
    circleRadius:   1.8,
    circleSpeed:    1.5,
    bounceDamping:  0.92,
    bgColor:        0x000000,
    cameraZ:        22,
    fov:            50,
    labelFont:      'Sora, sans-serif',
    labelSize:      100,
    labelColor:     '#af6439',
    spacingMax:     50,         // píxeles extra entre letras al hover
    spacingLerp:    0.08        // velocidad de la animación
};

var CATEGORIAS = [
    { id: 'pinturas',      texto: '___PIN  TU_RAS' },
    { id: 'dibujos',       texto: '__DIBu_____JOS_' },
    { id: 'comics',        texto: 'Comics_____________' },
    { id: 'fotografia',    texto: 'FOTOGRAFÍA' },
    { id: 'instalaciones', texto: '_SERI ______Graf' },
    { id: 'afiches',       texto: 'A_____FICHES' }
];

// ══════════════════════════════════════════════════════
//  ESTADO
// ══════════════════════════════════════════════════════
var iniciado    = false;
var animRunning = false;
var scene, camera, renderer;
var imagePlane  = null;
var imageMat    = null;
var circulos    = [];
var bounds      = { left: -10, right: 10, top: 7, bottom: -7 };
var raycaster   = new THREE.Raycaster();
var mouse       = new THREE.Vector2(1e6, 1e6);
var vistaArteEl = null;
var lastTime    = 0;
var planeW      = 1;
var planeH      = 1;

// ── Pelos del cursor ─────────────────────────────────
var CURSOR_HAIR = {
    count:        0.08,        // pelos por frame (< 1 = probabilístico)
    lenMin:       0.3,
    lenMax:       10,
    thickness:    0.008,
    curvePts:     6,
    tubeSegs:     12,
    lifetime:     3000,      // ms antes de desaparecer
    growDuration: 2000,      // ms para crecer completamente
    swaySpeed:    1.0,
    swayAmp:      0.03,
    color:        0xcf7f4a,
    cursorWorldRadius: 0.4   // radio del cursor en unidades world
};
var cursorHairs = [];  // { mesh, origPos, seed, rp1, totalCount, birthTime }

// ══════════════════════════════════════════════════════
//  SHADERS
// ══════════════════════════════════════════════════════
var vertexShader = [
    'varying vec2 vUv;',
    'void main() {',
    '    vUv = uv;',
    '    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
    '}'
].join('\n');

var fragmentShader = [
    'uniform sampler2D u_texture;',
    'uniform vec2 u_circles[6];',
    'uniform float u_rippleRadius;',
    'uniform float u_rippleWaves;',
    'uniform float u_rippleSpeed;',
    'uniform float u_rippleStrength;',
    'uniform float u_time;',
    'varying vec2 vUv;',
    '',
    'void main() {',
    '    vec2 uv = vUv;',
    '',
    '    for (int i = 0; i < 6; i++) {',
    '        vec2 diff = uv - u_circles[i];',
    '        float dist = length(diff);',
    '        if (dist < u_rippleRadius && dist > 0.001) {',
    '            float fade = 1.0 - dist / u_rippleRadius;',
    '            fade = fade * fade;',
    '            float wave = sin(dist * u_rippleWaves * 6.2832 - u_time * u_rippleSpeed);',
    '            uv += normalize(diff) * wave * fade * u_rippleStrength;',
    '        }',
    '    }',
    '',
    '    vec4 color = texture2D(u_texture, uv);',
    '    gl_FragColor = color;',
    '}'
].join('\n');

// ══════════════════════════════════════════════════════
//  IMAGEN COMO PLANO CON SHADER
// ══════════════════════════════════════════════════════
function loadImage() {
    var loader = new THREE.TextureLoader();
    loader.load(FONDO.path, function (texture) {
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;

        var aspect = texture.image.width / texture.image.height;
        planeH = FONDO.scale;
        planeW = planeH * aspect;

        var geo = new THREE.PlaneGeometry(planeW, planeH);

        // Inicializar uniforms de círculos con posiciones fuera de pantalla
        var defaultCircles = [];
        for (var i = 0; i < 6; i++) defaultCircles.push(new THREE.Vector2(-99, -99));

        imageMat = new THREE.ShaderMaterial({
            uniforms: {
                u_texture:        { value: texture },
                u_circles:        { value: defaultCircles },
                u_rippleRadius:   { value: FONDO.rippleRadius },
                u_rippleWaves:    { value: FONDO.rippleWaves },
                u_rippleSpeed:    { value: FONDO.rippleSpeed },
                u_rippleStrength: { value: FONDO.rippleStrength },
                u_time:           { value: 0.0 }
            },
            vertexShader:   vertexShader,
            fragmentShader: fragmentShader,
            transparent:    true,
            depthWrite:     false
        });

        imagePlane = new THREE.Mesh(geo, imageMat);
        imagePlane.position.set(FONDO.posX, FONDO.posY, 0);
        scene.add(imagePlane);
    },
    undefined,
    function () { console.warn('[ARTE] Imagen no encontrada:', FONDO.path); }
    );
}

// Convertir posición world de un círculo a UV del plano
function worldToUV(cx, cy) {
    var localX = cx - FONDO.posX;
    var localY = cy - FONDO.posY;
    var u = (localX / planeW) + 0.5;
    var v = (localY / planeH) + 0.5;
    return new THREE.Vector2(u, v);
}

// ══════════════════════════════════════════════════════
//  CÍRCULOS (invisibles, solo texto + campo de fuerza)
// ══════════════════════════════════════════════════════

function drawTextWithSpacing(ctx, texto, x, y, spacing) {
    for (var i = 0; i < texto.length; i++) {
        ctx.fillText(texto[i], x, y);
        x += ctx.measureText(texto[i]).width + spacing;
    }
}

function measureTextWithSpacing(ctx, texto, spacing) {
    var w = 0;
    for (var i = 0; i < texto.length; i++) {
        w += ctx.measureText(texto[i]).width;
        if (i < texto.length - 1) w += spacing;
    }
    return w;
}

function buildLabel(texto) {
    var dpr = 4;
    var fuente = (CFG.labelSize * dpr) + 'px ' + CFG.labelFont;

    // Medir con spacing máximo para canvas suficientemente ancho
    var tmpCnv = document.createElement('canvas');
    var tmpCtx = tmpCnv.getContext('2d');
    tmpCtx.font = fuente;
    var maxAncho = measureTextWithSpacing(tmpCtx, texto, CFG.spacingMax * dpr) + 40 * dpr;
    var alto = CFG.labelSize * dpr + 20 * dpr;

    var cnv = document.createElement('canvas');
    cnv.width = maxAncho; cnv.height = alto;
    var ctx = cnv.getContext('2d');
    ctx.font = fuente;
    ctx.fillStyle = CFG.labelColor;
    ctx.textBaseline = 'middle';

    // Dibujar centrado sin spacing
    var textW = measureTextWithSpacing(ctx, texto, 0);
    drawTextWithSpacing(ctx, texto, (maxAncho - textW) / 2, alto / 2, 0);

    var tex = new THREE.CanvasTexture(cnv);
    var mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
    var sprite = new THREE.Sprite(mat);
    sprite.scale.set(maxAncho * 0.014 / dpr, alto * 0.014 / dpr, 1);
    sprite.renderOrder = 1001;

    // Metadata para animación
    sprite.userData = {
        texto: texto,
        canvas: cnv,
        ctx: ctx,
        fuente: fuente,
        dpr: dpr,
        alto: alto,
        maxAncho: maxAncho,
        currentSpacing: 0,
        targetSpacing: 0
    };

    return sprite;
}

function updateLabelSpacing(sprite) {
    var ud = sprite.userData;
    if (!ud || !ud.canvas) return;
    var diff = Math.abs(ud.currentSpacing - ud.targetSpacing);
    if (diff < 0.1) return;

    ud.currentSpacing += (ud.targetSpacing - ud.currentSpacing) * CFG.spacingLerp;

    var ctx = ud.ctx;
    var cnv = ud.canvas;
    ctx.clearRect(0, 0, cnv.width, cnv.height);
    ctx.font = ud.fuente;
    ctx.fillStyle = CFG.labelColor;
    ctx.textBaseline = 'middle';

    var spacing = ud.currentSpacing * ud.dpr;
    var totalW = measureTextWithSpacing(ctx, ud.texto, spacing);
    var x = (cnv.width - totalW) / 2;
    drawTextWithSpacing(ctx, ud.texto, x, ud.alto / 2, spacing);

    sprite.material.map.needsUpdate = true;
}

function buildCircles() {
    circulos = [];
    var bw = bounds.right - bounds.left;
    var bh = bounds.top - bounds.bottom;

    for (var i = 0; i < CATEGORIAS.length; i++) {
        var cat = CATEGORIAS[i];
        var r = CFG.circleRadius;

        // Disco invisible para raycasting
        var discGeo = new THREE.CircleGeometry(r, 64);
        var discMat = new THREE.MeshBasicMaterial({
            transparent: true, opacity: 0,
            side: THREE.DoubleSide, depthTest: false
        });
        var disc = new THREE.Mesh(discGeo, discMat);
        disc.renderOrder = 999;

        var label = buildLabel(cat.texto);

        var group = new THREE.Group();
        group.add(disc);
        group.add(label);
        group.position.z = 0.1;
        scene.add(group);

        var angle = (i / CATEGORIAS.length) * Math.PI * 2 + Math.random() * 0.5;
        var speed = CFG.circleSpeed * (0.7 + Math.random() * 0.6);

        var baseScale = label.scale.clone();

        circulos.push({
            group: group, disc: disc, label: label,
            x: (Math.random() - 0.5) * bw * 0.5,
            y: (Math.random() - 0.5) * bh * 0.5,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            radius: r, id: cat.id,
            _baseScale:  baseScale,
            _hoverScale: baseScale.clone().multiplyScalar(1.3)
        });
    }
}

// ══════════════════════════════════════════════════════
//  FÍSICA
// ══════════════════════════════════════════════════════
function updateCircles(dt) {
    for (var i = 0; i < circulos.length; i++) {
        var c = circulos[i];
        c.x += c.vx * dt;
        c.y += c.vy * dt;

        if (c.x - c.radius < bounds.left)  { c.x = bounds.left  + c.radius; c.vx =  Math.abs(c.vx) * CFG.bounceDamping; }
        if (c.x + c.radius > bounds.right) { c.x = bounds.right - c.radius; c.vx = -Math.abs(c.vx) * CFG.bounceDamping; }
        if (c.y - c.radius < bounds.bottom){ c.y = bounds.bottom + c.radius; c.vy =  Math.abs(c.vy) * CFG.bounceDamping; }
        if (c.y + c.radius > bounds.top)   { c.y = bounds.top   - c.radius; c.vy = -Math.abs(c.vy) * CFG.bounceDamping; }

        c.group.position.set(c.x, c.y, 0.1);
    }

    // Colisión entre círculos
    for (var i = 0; i < circulos.length; i++) {
        for (var j = i + 1; j < circulos.length; j++) {
            var a = circulos[i], b = circulos[j];
            var dx = b.x - a.x, dy = b.y - a.y;
            var dist = Math.sqrt(dx * dx + dy * dy);
            var minDist = a.radius + b.radius;
            if (dist < minDist && dist > 0.001) {
                var nx = dx / dist, ny = dy / dist;
                var overlap = (minDist - dist) * 0.5;
                a.x -= nx * overlap; a.y -= ny * overlap;
                b.x += nx * overlap; b.y += ny * overlap;
                var dvx = a.vx - b.vx, dvy = a.vy - b.vy;
                var dot = dvx * nx + dvy * ny;
                a.vx -= dot * nx * CFG.bounceDamping;
                a.vy -= dot * ny * CFG.bounceDamping;
                b.vx += dot * nx * CFG.bounceDamping;
                b.vy += dot * ny * CFG.bounceDamping;
            }
        }
    }
}

// Pasar posiciones de círculos al shader como UV
function updateShaderUniforms(timeSec) {
    if (!imageMat) return;
    imageMat.uniforms.u_time.value = timeSec;
    var uvs = imageMat.uniforms.u_circles.value;
    for (var i = 0; i < circulos.length; i++) {
        var uv = worldToUV(circulos[i].x, circulos[i].y);
        uvs[i].copy(uv);
    }
}

// ══════════════════════════════════════════════════════
//  PELOS DEL CURSOR
// ══════════════════════════════════════════════════════

// Convierte posición de pantalla a world space en z=0
function screenToWorld(sx, sy) {
    if (!camera) return new THREE.Vector3(0, 0, 0);
    var ndc = new THREE.Vector3(
        (sx / window.innerWidth)  * 2 - 1,
       -(sy / window.innerHeight) * 2 + 1,
        0.5
    );
    ndc.unproject(camera);
    var dir = ndc.sub(camera.position).normalize();
    var dist = -camera.position.z / dir.z;
    return camera.position.clone().add(dir.multiplyScalar(dist));
}

function generateCursorHairCurve(startPos, normal, length) {
    var pts = [];
    var tangent = new THREE.Vector3(Math.random()-0.5, Math.random()-0.5, 0).cross(normal);
    if (tangent.length() < 0.001) tangent.set(1, 0, 0);
    tangent.normalize();
    var bitangent = new THREE.Vector3().crossVectors(normal, tangent).normalize();

    var curlFreq = 2.0 + Math.random() * 4.0;
    var curlAmp  = 0.2 + Math.random() * 0.5;
    var phase    = Math.random() * Math.PI * 2;
    var step     = length / CURSOR_HAIR.curvePts;

    for (var i = 0; i <= CURSOR_HAIR.curvePts; i++) {
        var t = i / CURSOR_HAIR.curvePts;
        var angle = t * curlFreq * Math.PI + phase;
        var amp = curlAmp * t * t;
        var offset = new THREE.Vector3()
            .addScaledVector(normal, i * step)
            .addScaledVector(tangent, Math.sin(angle) * amp * step)
            .addScaledVector(bitangent, Math.cos(angle) * amp * step * 0.5);
        pts.push(startPos.clone().add(offset));
    }
    return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
}

var cursorHairMat = null;

function spawnCursorHairs(worldPos) {
    if (!cursorHairMat) {
        cursorHairMat = new THREE.MeshBasicMaterial({
            color: CURSOR_HAIR.color,
            transparent: true,
            opacity: 0.7,
            depthTest: false
        });
    }

    var now = performance.now();

    // count < 1 = probabilístico (0.08 = 8% chance por frame)
    if (Math.random() > CURSOR_HAIR.count) return;

    // Punto random en toda el área del círculo del cursor
    var angle = Math.random() * Math.PI * 2;
    var dist  = Math.sqrt(Math.random()) * CURSOR_HAIR.cursorWorldRadius;
    var start = new THREE.Vector3(
        worldPos.x + Math.cos(angle) * dist,
        worldPos.y + Math.sin(angle) * dist,
        0.05
    );

    // Normal: hacia afuera si está lejos del centro, random si está cerca
    var normal;
    if (dist > 0.05) {
        normal = new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0.3 + Math.random() * 0.4).normalize();
    } else {
        normal = new THREE.Vector3(Math.random()-0.5, Math.random()-0.5, 0.5).normalize();
    }

    {
        var len = CURSOR_HAIR.lenMin + Math.random() * (CURSOR_HAIR.lenMax - CURSOR_HAIR.lenMin);
        var curve = generateCursorHairCurve(start, normal, len);
        var geo = new THREE.TubeGeometry(curve, CURSOR_HAIR.tubeSegs, CURSOR_HAIR.thickness, 4, false);
        geo.setDrawRange(0, 0);

        var mesh = new THREE.Mesh(geo, cursorHairMat);
        mesh.renderOrder = 998;
        scene.add(mesh);

        var posArr = geo.attributes.position.array;
        var origPos = new Float32Array(posArr.length);
        origPos.set(posArr);

        cursorHairs.push({
            mesh: mesh,
            originalPositions: origPos,
            seed: Math.random() * Math.PI * 2,
            radialPlusOne: 5,
            totalCount: geo.index ? geo.index.count : posArr.length / 3,
            birthTime: now
        });
    }
}

function updateCursorHairs(now, timeSec) {
    var toRemove = [];

    for (var i = 0; i < cursorHairs.length; i++) {
        var h = cursorHairs[i];
        var age = now - h.birthTime;

        // Crecimiento
        var growT = Math.min(age / CURSOR_HAIR.growDuration, 1);
        h.mesh.geometry.setDrawRange(0, Math.floor(growT * h.totalCount));

        // Fade out al final de la vida
        var lifeT = age / CURSOR_HAIR.lifetime;
        if (lifeT >= 1) {
            toRemove.push(i);
            continue;
        }
        var fadeStart = 0.6; // empieza a desaparecer al 60% de la vida
        if (lifeT > fadeStart) {
            var fadeT = (lifeT - fadeStart) / (1 - fadeStart);
            h.mesh.material = cursorHairMat.clone();
            h.mesh.material.opacity = 0.7 * (1 - fadeT);
        }

        // Sway
        var positions = h.mesh.geometry.attributes.position.array;
        var orig = h.originalPositions;
        var seed = h.seed;
        var rp1  = h.radialPlusOne;
        for (var j = 0; j < positions.length; j += 3) {
            var ring = Math.floor((j / 3) / rp1);
            var t = ring / CURSOR_HAIR.tubeSegs;
            var amp = t * t * CURSOR_HAIR.swayAmp;
            var st = timeSec * CURSOR_HAIR.swaySpeed;
            positions[j]     = orig[j]     + Math.sin(st*1.0+seed+t*3.0)*amp;
            positions[j + 1] = orig[j + 1] + Math.cos(st*0.8+seed*1.3+t*2.5)*amp*0.7;
            positions[j + 2] = orig[j + 2] + Math.sin(st*1.2+seed*0.9+t*3.5)*amp*0.4;
        }
        h.mesh.geometry.attributes.position.needsUpdate = true;
    }

    // Limpiar pelos muertos (recorrer al revés)
    for (var i = toRemove.length - 1; i >= 0; i--) {
        var idx = toRemove[i];
        scene.remove(cursorHairs[idx].mesh);
        cursorHairs[idx].mesh.geometry.dispose();
        if (cursorHairs[idx].mesh.material !== cursorHairMat) {
            cursorHairs[idx].mesh.material.dispose();
        }
        cursorHairs.splice(idx, 1);
    }
}

// ══════════════════════════════════════════════════════
//  INTERACCIÓN
// ══════════════════════════════════════════════════════
function onMouseMove(e) {
    if (!animRunning) return;
    mouse.x =  (e.clientX / window.innerWidth)  * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
}

function onClick(e) {
    if (!animRunning || !camera) return;
    if (e.target.closest && e.target.closest('.arte-content-panel')) return;
    if (e.target.closest && e.target.closest('.btn-volver')) return;

    raycaster.setFromCamera(mouse, camera);
    for (var i = 0; i < circulos.length; i++) {
        var hits = raycaster.intersectObject(circulos[i].disc, false);
        if (hits.length > 0) {
            if (window.cambiarCatArte) window.cambiarCatArte(circulos[i].id);
            circulos[i].vx += (Math.random() - 0.5) * 5;
            circulos[i].vy += (Math.random() - 0.5) * 5;
            return;
        }
    }
}

function updateCursor() {
    if (!camera) return;
    raycaster.setFromCamera(mouse, camera);
    var hovering = false;
    for (var i = 0; i < circulos.length; i++) {
        var hits = raycaster.intersectObject(circulos[i].disc, false);
        if (hits.length > 0) {
            hovering = true;
            circulos[i].label.userData.targetSpacing = CFG.spacingMax;

            // Spawn pelos del cursor
            var cursorWorld = screenToWorld(window._cursorX || 0, window._cursorY || 0);
            spawnCursorHairs(cursorWorld);
        } else {
            circulos[i].label.userData.targetSpacing = 0;
        }
        updateLabelSpacing(circulos[i].label);
    }
    if (vistaArteEl) vistaArteEl.style.cursor = hovering ? 'none' : 'none';
}

// ══════════════════════════════════════════════════════
//  RESIZE
// ══════════════════════════════════════════════════════
function computeBounds() {
    if (!camera) return;
    var vFov = THREE.MathUtils.degToRad(camera.fov);
    var h = 2 * Math.tan(vFov / 2) * CFG.cameraZ;
    var w = h * camera.aspect;
    bounds.left = -w / 2; bounds.right = w / 2;
    bounds.top  =  h / 2; bounds.bottom = -h / 2;
}

function onResize() {
    if (!camera || !renderer) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    computeBounds();
}

// ══════════════════════════════════════════════════════
//  LOOP
// ══════════════════════════════════════════════════════
function animate(now) {
    if (!animRunning) return;
    requestAnimationFrame(animate);
    var dt = Math.min((now - lastTime) / 1000, 0.05) || 0.016;
    lastTime = now;

    updateCircles(dt);
    updateShaderUniforms(now * 0.001);
    updateCursor();
    updateCursorHairs(now, now * 0.001);
    renderer.render(scene, camera);
}

// ══════════════════════════════════════════════════════
//  INIT / PAUSE
// ══════════════════════════════════════════════════════
window.iniciarArte = function () {
    if (iniciado) {
        animRunning = true;
        lastTime = performance.now();
        animate(lastTime);
        return;
    }
    iniciado = true;

    var arteCanvas = document.getElementById('arte-canvas');
    vistaArteEl    = document.getElementById('vista-arte');
    if (!arteCanvas) { console.error('[ARTE] #arte-canvas no encontrado'); return; }

    scene = new THREE.Scene();
    scene.background = new THREE.Color(CFG.bgColor);

    camera = new THREE.PerspectiveCamera(CFG.fov, window.innerWidth / window.innerHeight, 0.1, 500);
    camera.position.set(0, 0, CFG.cameraZ);
    camera.lookAt(0, 0, 0);

    renderer = new THREE.WebGLRenderer({ canvas: arteCanvas, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    computeBounds();
    buildCircles();
    loadImage();

    vistaArteEl.addEventListener('mousemove', onMouseMove);
    vistaArteEl.addEventListener('click', onClick);
    window.addEventListener('resize', onResize);

    animRunning = true;
    lastTime = performance.now();
    animate(lastTime);
};

window.pausarArte = function () {
    animRunning = false;
    // Limpiar pelos del cursor
    for (var i = 0; i < cursorHairs.length; i++) {
        scene.remove(cursorHairs[i].mesh);
        cursorHairs[i].mesh.geometry.dispose();
    }
    cursorHairs = [];
};
