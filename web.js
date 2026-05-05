/**
 * web.js — Sección WEB
 * 3 burbujas wireframe 3D con física, pelos vinculados a vértices, links
 * Three.js r182 ES Modules
 */

import * as THREE from 'three';

// ══════════════════════════════════════════════════════
//  PANEL DE CONTROL
// ══════════════════════════════════════════════════════
var CFG = {
    // Física
    gravity:        -0.002,
    bounce:          0.85,        // rebote paredes (más elástico)
    bubbleBounce:    0.8,         // rebote entre burbujas
    mouseForce:      0.06,
    damping:         0.997,       // menos fricción = más flotante

    // Pelos
    hairColor:       0xcf7f4a,
    hairThickness:   0.012,
    hairLenMin:      0.5,
    hairLenMax:      2.0,
    hairGrowDur:     3000,        // ms para crecer completo
    hairCurvePts:    6,
    hairTubeSegs:    14,
    hairSwaySpeed:   1.5,
    hairSwayAmp:     0.04,

    // Labels
    labelSize:       18,
    labelColor:      '#e8e4dc',
    labelFont:       'Sora, sans-serif'
};

// ══════════════════════════════════════════════════════
//  DATOS DE LAS BURBUJAS
// ══════════════════════════════════════════════════════
var BUBBLES_DATA = [
    {
        name: 'GAMES',
        radius: 2.0,
        color: 0xcf7f4a,         // cobre
        links: [
            { label: 'AJEDREZ',      url: 'https://3d-ajedrez-wolf.netlify.app/' },
            { label: 'ÑAM ÑAM',     url: 'https://namnamgame.netlify.app/' }
        ]
    },
    {
        name: 'VIRTUAL EXPOs',
        radius: 1.7,
        color: 0x6b9a8a,         // verde azulado apagado
        links: [
            { label: 'MADRASTRA',    url: 'https://pulso5.wixsite.com/wolfworks/madrastra' },
            { label: 'FUBA',         url: 'https://fotografia-expo-bellasartes.netlify.app' }
        ]
    },
    {
        name: 'APPs',
        radius: 2.5,
        color: 0xa1524a,         // vino / borgoña
        links: [
            { label: 'THEREMIN',      url: 'https://thereminwolf.netlify.app/' },
            { label: 'WOLF-SYNTH',    url: 'https://wolfmedapps.github.io/wolf-synth/' },
            { label: 'VIRUS-SYNTH',   url: 'https://virusynth.netlify.app/' },
            { label: 'FONT-CREATOR',  url: 'https://font-creator-wolf.netlify.app/' },
            { label: 'W-MAPPER',      url: 'https://wmapper.netlify.app/' }
        ]
    }
];

// ══════════════════════════════════════════════════════
//  ESTADO
// ══════════════════════════════════════════════════════
var scene, camera, renderer;
var bubbles = [];
var raycaster = new THREE.Raycaster();
var mouse = new THREE.Vector2(1e6, 1e6);
var mouseWorld = new THREE.Vector3();
var bounds = { x: 10, y: 6 };
var animRunning = false;
var iniciado = false;
var canvasEl = null;

// ══════════════════════════════════════════════════════
//  INIT / PAUSE
// ══════════════════════════════════════════════════════
window.iniciarWeb = function () {
    if (!iniciado) {
        init();
        iniciado = true;
    }
    animRunning = true;
    animate();
};

window.pausarWeb = function () {
    animRunning = false;
};

function init() {
    canvasEl = document.getElementById('web-canvas');
    if (!canvasEl) return;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0, 16);

    renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 1);

    for (var i = 0; i < BUBBLES_DATA.length; i++) {
        createBubble(BUBBLES_DATA[i], i);
    }

    canvasEl.addEventListener('mousemove', onMouseMove);
    canvasEl.addEventListener('click', onClick);
    window.addEventListener('resize', onResize);
}

// ══════════════════════════════════════════════════════
//  CREAR BURBUJA
// ══════════════════════════════════════════════════════
function createBubble(data, index) {
    // Grupo que contiene todo: wireframe + nombre + pelos + labels
    var group = new THREE.Group();

    // Wireframe sphere
    var geo = new THREE.SphereGeometry(data.radius, 20, 14);
    var mat = new THREE.MeshBasicMaterial({
        color: data.color,
        wireframe: true,
        transparent: true,
        opacity: 0.18
    });
    var mesh = new THREE.Mesh(geo, mat);
    group.add(mesh);

    // Extraer vértices de la geometría para los pelos
    var posAttr = geo.attributes.position;
    var vertices = [];
    var seen = {};
    for (var v = 0; v < posAttr.count; v++) {
        var x = posAttr.getX(v).toFixed(3);
        var y = posAttr.getY(v).toFixed(3);
        var z = posAttr.getZ(v).toFixed(3);
        var key = x + ',' + y + ',' + z;
        if (!seen[key]) {
            seen[key] = true;
            vertices.push(new THREE.Vector3(parseFloat(x), parseFloat(y), parseFloat(z)));
        }
    }

    // Nombre de la burbuja
    var nameSprite = buildTextSprite(data.name, CFG.labelSize * 1.4, '#' + data.color.toString(16).padStart(6, '0'), 0.016);
    nameSprite.position.set(0, data.radius + 0.5, 0);
    group.add(nameSprite);

    // Posición inicial
    var startX = (index - 1) * 5 + (Math.random() - 0.5) * 2;
    var startY = (Math.random() - 0.5) * 3;
    group.position.set(startX, startY, 0);

    scene.add(group);

    // Hair material con color de la burbuja
    var hairMat = new THREE.MeshBasicMaterial({
        color: data.color,
        transparent: true,
        opacity: 0.7,
        depthTest: false
    });

    bubbles.push({
        group: group,
        mesh: mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.04, (Math.random() - 0.5) * 0.04, 0),
        radius: data.radius,
        data: data,
        vertices: vertices,
        hairMat: hairMat,
        hairs: [],
        linkSprites: [],
        hairsGrown: false,
        nameSprite: nameSprite,
        startTime: 0
    });
}

// ══════════════════════════════════════════════════════
//  TEXTO SPRITE
// ══════════════════════════════════════════════════════
function buildTextSprite(texto, size, color, escala) {
    var dpr = 4;
    var cnv = document.createElement('canvas');
    var ctx = cnv.getContext('2d');
    var fuente = (size * dpr) + 'px ' + CFG.labelFont;
    ctx.font = fuente;
    var w = ctx.measureText(texto).width + 20 * dpr;
    var h = size * dpr + 16 * dpr;
    cnv.width = w;
    cnv.height = h;
    ctx.font = fuente;
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    ctx.fillText(texto, 10 * dpr, h / 2);

    var tex = new THREE.CanvasTexture(cnv);
    tex.minFilter = THREE.LinearFilter;
    var spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    var sprite = new THREE.Sprite(spriteMat);
    var aspect = w / h;
    sprite.scale.set(aspect * escala * h / dpr, escala * h / dpr, 1);
    sprite.renderOrder = 1000;
    return sprite;
}

// ══════════════════════════════════════════════════════
//  PELOS VINCULADOS A VÉRTICES
// ══════════════════════════════════════════════════════
function generateHairCurve(startPos, normal, length) {
    var points = [];
    var tangent = new THREE.Vector3(Math.random()-0.5, Math.random()-0.5, Math.random()-0.5).cross(normal);
    if (tangent.length() < 0.001) tangent.set(1, 0, 0);
    tangent.normalize();
    var bitangent = new THREE.Vector3().crossVectors(normal, tangent).normalize();

    var curlFreq = 1.5 + Math.random() * 3.0;
    var curlAmp = 0.15 + Math.random() * 0.5;
    var phase = Math.random() * Math.PI * 2;
    var step = length / CFG.hairCurvePts;

    for (var i = 0; i <= CFG.hairCurvePts; i++) {
        var t = i / CFG.hairCurvePts;
        var angle = t * curlFreq * Math.PI + phase;
        var amp = curlAmp * t * t;
        var offset = new THREE.Vector3()
            .addScaledVector(normal, i * step)
            .addScaledVector(tangent, Math.sin(angle) * amp * step)
            .addScaledVector(bitangent, Math.cos(angle) * amp * step * 0.6);
        points.push(startPos.clone().add(offset));
    }
    return new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5);
}

function growHairsFromBubble(bubble) {
    if (bubble.hairsGrown) return;
    bubble.hairsGrown = true;
    bubble.startTime = performance.now();

    var links = bubble.data.links;
    var verts = bubble.vertices;

    // Mezclar vértices aleatoriamente
    var shuffled = verts.slice().sort(function () { return Math.random() - 0.5; });

    // Un pelo por cada link, más algunos decorativos
    var totalHairs = links.length + 6;
    if (totalHairs > shuffled.length) totalHairs = shuffled.length;

    for (var i = 0; i < totalHairs; i++) {
        var vertex = shuffled[i];
        var normal = vertex.clone().normalize();
        var startPos = vertex.clone();

        var hasLink = i < links.length;
        var len = hasLink
            ? CFG.hairLenMax * 0.9 + Math.random() * CFG.hairLenMax * 0.5
            : CFG.hairLenMin + Math.random() * (CFG.hairLenMax - CFG.hairLenMin);

        var curve = generateHairCurve(startPos, normal, len);
        var geo = new THREE.TubeGeometry(curve, CFG.hairTubeSegs, CFG.hairThickness, 4, false);
        geo.setDrawRange(0, 0);

        var mesh = new THREE.Mesh(geo, bubble.hairMat);
        mesh.renderOrder = 999;
        // Agregar al grupo de la burbuja (se mueve con ella)
        bubble.group.add(mesh);

        var posArr = geo.attributes.position.array;
        var origPos = new Float32Array(posArr.length);
        origPos.set(posArr);

        var hairObj = {
            mesh: mesh,
            originalPositions: origPos,
            seed: Math.random() * Math.PI * 2,
            rp1: 5,
            totalCount: geo.index ? geo.index.count : posArr.length / 3
        };

        // Link sprite en la punta del pelo
        if (hasLink) {
            var linkData = links[i];
            var tipPt = curve.getPoint(1);
            var linkSprite = buildTextSprite(linkData.label, CFG.labelSize, CFG.labelColor, 0.012);
            linkSprite.position.copy(tipPt);
            linkSprite.userData = { url: linkData.url };
            linkSprite.visible = false;
            // También hijo del grupo
            bubble.group.add(linkSprite);
            bubble.linkSprites.push(linkSprite);
            hairObj.linkSprite = linkSprite;
        }

        bubble.hairs.push(hairObj);
    }
}

// ══════════════════════════════════════════════════════
//  INTERACCIÓN
// ══════════════════════════════════════════════════════
function onMouseMove(e) {
    var rect = canvasEl.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    var ndc = new THREE.Vector3(mouse.x, mouse.y, 0.5);
    ndc.unproject(camera);
    var dir = ndc.sub(camera.position).normalize();
    var dist = -camera.position.z / dir.z;
    mouseWorld = camera.position.clone().add(dir.multiplyScalar(dist));
}

function onClick() {
    raycaster.setFromCamera(mouse, camera);

    // Primero: clicks en link sprites
    for (var b = 0; b < bubbles.length; b++) {
        var bub = bubbles[b];
        for (var s = 0; s < bub.linkSprites.length; s++) {
            var sp = bub.linkSprites[s];
            if (!sp.visible) continue;
            var hits = raycaster.intersectObject(sp, true);
            if (hits.length > 0 && sp.userData.url) {
                window.open(sp.userData.url, '_blank');
                return;
            }
        }
    }

    // Luego: clicks en burbujas
    var meshes = bubbles.map(function (b) { return b.mesh; });
    var hits = raycaster.intersectObjects(meshes, false);
    if (hits.length > 0) {
        var clickedMesh = hits[0].object;
        for (var i = 0; i < bubbles.length; i++) {
            if (bubbles[i].mesh === clickedMesh) {
                growHairsFromBubble(bubbles[i]);
                break;
            }
        }
    }
}

function onResize() {
    if (!camera || !renderer) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

// ══════════════════════════════════════════════════════
//  FÍSICA
// ══════════════════════════════════════════════════════
function updatePhysics() {
    for (var i = 0; i < bubbles.length; i++) {
        var b = bubbles[i];
        var pos = b.group.position;

        // Gravedad
        b.vel.y += CFG.gravity;

        // Damping
        b.vel.multiplyScalar(CFG.damping);

        // Mouse repulsión
        var dx = pos.x - mouseWorld.x;
        var dy = pos.y - mouseWorld.y;
        var distMouse = Math.sqrt(dx * dx + dy * dy);
        if (distMouse < b.radius + 2.0) {
            var force = CFG.mouseForce / Math.max(distMouse, 0.3);
            b.vel.x += (dx / distMouse) * force;
            b.vel.y += (dy / distMouse) * force;
        }

        // Mover
        pos.add(b.vel);

        // Rebote paredes (elástico)
        if (pos.x - b.radius < -bounds.x) { pos.x = -bounds.x + b.radius; b.vel.x *= -CFG.bounce; }
        if (pos.x + b.radius >  bounds.x) { pos.x =  bounds.x - b.radius; b.vel.x *= -CFG.bounce; }
        if (pos.y - b.radius < -bounds.y) { pos.y = -bounds.y + b.radius; b.vel.y *= -CFG.bounce; }
        if (pos.y + b.radius >  bounds.y) { pos.y =  bounds.y - b.radius; b.vel.y *= -CFG.bounce; }
    }

    // Colisión entre burbujas
    for (var i = 0; i < bubbles.length; i++) {
        for (var j = i + 1; j < bubbles.length; j++) {
            var a = bubbles[i];
            var bub = bubbles[j];
            var diff = new THREE.Vector3().subVectors(a.group.position, bub.group.position);
            var dist = diff.length();
            var minDist = a.radius + bub.radius;

            if (dist < minDist && dist > 0.001) {
                var norm = diff.normalize();
                var overlap = minDist - dist;

                a.group.position.addScaledVector(norm, overlap * 0.5);
                bub.group.position.addScaledVector(norm, -overlap * 0.5);

                var relVel = new THREE.Vector3().subVectors(a.vel, bub.vel);
                var velAlongNorm = relVel.dot(norm);
                if (velAlongNorm < 0) {
                    a.vel.addScaledVector(norm, -velAlongNorm * CFG.bubbleBounce);
                    bub.vel.addScaledVector(norm,  velAlongNorm * CFG.bubbleBounce);
                }
            }
        }
    }
}

// ══════════════════════════════════════════════════════
//  ANIMACIÓN
// ══════════════════════════════════════════════════════
function animate() {
    if (!animRunning) return;
    requestAnimationFrame(animate);

    var now = performance.now();
    var timeSec = now * 0.001;

    updatePhysics();

    // Animar pelos de cada burbuja
    for (var b = 0; b < bubbles.length; b++) {
        var bub = bubbles[b];
        if (!bub.hairsGrown || bub.hairs.length === 0) continue;

        var elapsed = now - bub.startTime;
        var progress = Math.min(elapsed / CFG.hairGrowDur, 1);

        for (var i = 0; i < bub.hairs.length; i++) {
            var h = bub.hairs[i];

            // Crecimiento fluido con setDrawRange
            h.mesh.geometry.setDrawRange(0, Math.floor(progress * h.totalCount));

            // Mostrar label al 85% del crecimiento
            if (h.linkSprite && progress > 0.85) {
                h.linkSprite.visible = true;
            }

            // Sway (mismo sistema que home)
            var positions = h.mesh.geometry.attributes.position.array;
            var orig = h.originalPositions;
            var rp1 = h.rp1;
            var seed = h.seed;
            for (var j = 0; j < positions.length; j += 3) {
                var ring = Math.floor((j / 3) / rp1);
                var t = ring / CFG.hairTubeSegs;
                var amp = t * t * CFG.hairSwayAmp;
                var st = timeSec * CFG.hairSwaySpeed;
                positions[j]     = orig[j]     + Math.sin(st*1.0+seed+t*3.0)*amp;
                positions[j + 1] = orig[j + 1] + Math.cos(st*0.8+seed*1.3+t*2.5)*amp*0.7;
                positions[j + 2] = orig[j + 2] + Math.sin(st*1.2+seed*0.9+t*3.5)*amp*0.4;
            }
            h.mesh.geometry.attributes.position.needsUpdate = true;
        }
    }

    // Hover visual
    raycaster.setFromCamera(mouse, camera);
    for (var i = 0; i < bubbles.length; i++) {
        var hits = raycaster.intersectObject(bubbles[i].mesh, false);
        bubbles[i].mesh.material.opacity = hits.length > 0 ? 0.4 : 0.18;
    }

    renderer.render(scene, camera);
}
