/**
 * main.js — Escena principal: modelo ZOMBIE con zonas clicables
 * Three.js r182 ES Modules
 *
 * Arquitectura: pivotGroup contiene modelo + pelos + círculos + sprites
 * para que todo rote junto al seguir el cursor.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader }    from 'three/addons/loaders/GLTFLoader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// ── RENDERER ─────────────────────────────────────────
var canvas   = document.getElementById('canvas');
var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;

// ── ESCENA ────────────────────────────────────────────
var scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

// ── PIVOT GROUP — contiene todo lo que debe rotar junto ──
var pivotGroup = new THREE.Group();
scene.add(pivotGroup);

// ── CÁMARA ────────────────────────────────────────────
var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 5, 15);

// ── ORBIT CONTROLS — rotación limitada a 45° ─────────
var controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance   = 2;
controls.maxDistance   = 100;
var DEG45 = Math.PI / 4;
controls.minPolarAngle  = Math.PI / 2 - DEG45;
controls.maxPolarAngle  = Math.PI / 2 + DEG45;
controls.minAzimuthAngle = -DEG45;
controls.maxAzimuthAngle =  DEG45;
controls.update();

// ══════════════════════════════════════════════════════
//  PANEL DE CONTROL — ILUMINACIÓN
// ══════════════════════════════════════════════════════
var LUZ = {
    // Luz frontal principal
    frontal_color:     0xccc6af,
    frontal_intensidad: 3.5,
    frontal_posX:       0,
    frontal_posY:       0,
    frontal_posZ:       10,

    // Luz de relleno (suave, lateral — complementa la frontal)
    relleno_on:         true,
    relleno_color:      0x8c887a,
    relleno_intensidad: 0.6,
    relleno_posX:      -6,
    relleno_posY:       3,
    relleno_posZ:      -3,

    // Luz de contorno / rim (resalta bordes)
    rim_on:             true,
    rim_color:          0x8c887a,
    rim_intensidad:     0.5,
    rim_posX:           5,
    rim_posY:          -2,
    rim_posZ:          -8,

    // Luz ambiental (ilumina todo parejo, sin dirección)
    ambiente_on:        true,
    ambiente_color:     0x8c887a,
    ambiente_intensidad: 0.0
};

// ══════════════════════════════════════════════════════
//  PANEL DE CONTROL — MATERIAL / TEXTURA
// ══════════════════════════════════════════════════════
var MATERIAL = {
    roughness:    0.6,     // 0 = espejo brillante, 1 = completamente mate
    metalness:    0.0,     // 0 = no metálico, 1 = metal puro
    envMapIntensity: 0.0,  // intensidad del reflejo ambiental
    flatShading:  true,   // true = facetado, false = suave
    doubleSide:   true,    // renderizar ambos lados
    wireframe:    true,   // solo bordes (debug)

    // Ajuste de color del material (null = usa el color original del GLB)
    color_override: 0xffffff,  // ejemplo: 0xff0000 para rojo
    emissive:     0x000000, // color que emite el material (brilla solo)
    emissive_intensity: 0.0 // intensidad del emissive (0 = apagado)
};

// ── Crear luces desde config ─────────────────────────
var frontLight = new THREE.DirectionalLight(LUZ.frontal_color, LUZ.frontal_intensidad);
frontLight.position.set(LUZ.frontal_posX, LUZ.frontal_posY, LUZ.frontal_posZ);
scene.add(frontLight);

var rellenoLight = new THREE.DirectionalLight(LUZ.relleno_color, LUZ.relleno_intensidad);
rellenoLight.position.set(LUZ.relleno_posX, LUZ.relleno_posY, LUZ.relleno_posZ);
rellenoLight.visible = LUZ.relleno_on;
scene.add(rellenoLight);

var rimLight = new THREE.DirectionalLight(LUZ.rim_color, LUZ.rim_intensidad);
rimLight.position.set(LUZ.rim_posX, LUZ.rim_posY, LUZ.rim_posZ);
rimLight.visible = LUZ.rim_on;
scene.add(rimLight);

var ambientLight = new THREE.AmbientLight(LUZ.ambiente_color, LUZ.ambiente_intensidad);
ambientLight.visible = LUZ.ambiente_on;
scene.add(ambientLight);

// ══════════════════════════════════════════════════════
//  PANEL DE CONTROL — FONDO HOME
// ══════════════════════════════════════════════════════
var FONDO_HOME = {
    path:   'assets/Fondo/03 Nuevo.png',
    scale:  20,       // alto de la imagen en unidades world
    posX:   0,        // posición horizontal
    posY:   -0.5,        // posición vertical
    posZ:  -4         // profundidad (más negativo = más atrás)
};

// ── Cargar imagen de fondo ───────────────────────────
var bgLoader = new THREE.TextureLoader();
bgLoader.load(FONDO_HOME.path, function (texture) {
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    var aspect = texture.image.width / texture.image.height;
    var h = FONDO_HOME.scale;
    var w = h * aspect;
    var geo = new THREE.PlaneGeometry(w, h);
    var mat = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false
    });
    var plane = new THREE.Mesh(geo, mat);
    plane.position.set(FONDO_HOME.posX, FONDO_HOME.posY, FONDO_HOME.posZ);
    plane.renderOrder = -1;
    scene.add(plane);
});

// ── SEGUIMIENTO DEL CURSOR ───────────────────────────
var FOLLOW_SPEED     = 0.02;
var FOLLOW_MAX_ANGLE = Math.PI / 7; // ~25°

// ── RAYCASTER ─────────────────────────────────────────
var raycaster = new THREE.Raycaster();
var mouse     = new THREE.Vector2();
var allMeshes = [];
var isHovered = false;

// ── ZONAS CLICABLES ──────────────────────────────────
var zonas = {
    'Z_Eye_01':    [],
    'Z_Eye_02':    [],
    'Z_Front':     [],
    'Z_Theeth_01': [],
    'Z_Theeth_02': []
};
var zonaBounds = {};

var params = {
    'Z_Eye_01':    { radio: null, grosor: 0.005, longitud: 2, color: 0xcf7f4a, texto: 'Art     E',   seccion: 'vista-arte'   },
    'Z_Eye_02':    { radio: null, grosor: 0.005, longitud: 2, color: 0xcf7f4a, texto: 'W olfGAN  G.', seccion: 'vista-diseno' },
    'Z_Front':     { radio: null, grosor: 0.005, longitud: 2, color: 0xcf7f4a, texto: 'Web .W .W    .................W',    seccion: 'vista-web'    },
    'Z_Theeth_01': { radio: null, grosor: 0.005, longitud: 2, color: 0xcf7f4a, texto: 'Músic   A',  seccion: 'vista-music'  },
    'Z_Theeth_02': { radio: null, grosor: 0.005, longitud: 2, color: 0xcf7f4a, texto: 'Vid/  e          _o_',  seccion: 'vista-video'  }
};

window.addEventListener('mousemove', function (e) {
    mouse.x =  (e.clientX / window.innerWidth)  * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
});

function perteneceA(obj, nombre) {
    var current = obj;
    while (current) {
        if (current.name === nombre) return true;
        current = current.parent;
    }
    return false;
}

// ── PELO CONFIG ──────────────────────────────────────
var HAIR_COUNT       = 45;
var HAIR_LEN_MIN     = 0.8;
var HAIR_LEN_MAX     = 3.0;
var HAIR_THICKNESS   = 0.0045;
var HAIR_CURVE_PTS   = 8;
var HAIR_TUBE_SEGS   = 20;
var HAIR_GROW_DURATION = 1800;
var HAIR_SWAY_SPEED    = 1.5;
var HAIR_SWAY_AMP      = 0.04;

var RANDOM_HAIR_COUNT     = 30;
var RANDOM_HAIR_LEN_MIN   = 2.5;
var RANDOM_HAIR_LEN_MAX   = 6.0;
var RANDOM_HAIR_THICKNESS = 0.0045;

// ── HELPERS: coordenadas en pivotGroup-local ─────────
// Transforma posición de mesh-local a pivotGroup-local
function meshToGroupPos(mesh, bufAttr, index, out) {
    var groupInv = new THREE.Matrix4().copy(pivotGroup.matrixWorld).invert();
    var toGroup  = new THREE.Matrix4().multiplyMatrices(groupInv, mesh.matrixWorld);
    return out.fromBufferAttribute(bufAttr, index).applyMatrix4(toGroup);
}
function meshToGroupDir(mesh, bufAttr, index, out) {
    var groupInv = new THREE.Matrix4().copy(pivotGroup.matrixWorld).invert();
    var toGroup  = new THREE.Matrix4().multiplyMatrices(groupInv, mesh.matrixWorld);
    return out.fromBufferAttribute(bufAttr, index).transformDirection(toGroup).normalize();
}

// ── PRE-CÁLCULO DE BOUNDS POR ZONA ───────────────────
var modelActivo = null;

function computeZonaBounds() {
    zonaBounds = {};
    if (modelActivo) modelActivo.updateMatrixWorld(true);
    pivotGroup.updateMatrixWorld(true);

    Object.keys(zonas).forEach(function (nombre) {
        var meshes = zonas[nombre];
        if (meshes.length === 0) return;

        var allPositions = [];
        var avgNormal = new THREE.Vector3();
        var normalCount = 0;
        var v = new THREE.Vector3();
        var n = new THREE.Vector3();

        meshes.forEach(function (mesh) {
            var geo = mesh.geometry;
            var pos = geo.attributes.position;
            var nor = geo.attributes.normal;
            for (var i = 0; i < pos.count; i++) {
                meshToGroupPos(mesh, pos, i, v);
                allPositions.push(v.clone());
                if (nor) {
                    meshToGroupDir(mesh, nor, i, n);
                    avgNormal.add(n);
                    normalCount++;
                }
            }
        });

        if (allPositions.length === 0) return;

        var centro = new THREE.Vector3();
        for (var i = 0; i < allPositions.length; i++) centro.add(allPositions[i]);
        centro.divideScalar(allPositions.length);

        var radio = 0;
        for (var i = 0; i < allPositions.length; i++) {
            var d = centro.distanceTo(allPositions[i]);
            if (d > radio) radio = d;
        }

        if (normalCount > 0) avgNormal.divideScalar(normalCount).normalize();
        else avgNormal.set(0, 0, 1);

        zonaBounds[nombre] = { centro: centro, radio: radio, normal: avgNormal };
    });
}

// ── CARGA GLB ─────────────────────────────────────────
var loader = new GLTFLoader();

function cargarModelo(ruta) {
    var ls = document.getElementById('loading-screen');
    ls.style.display = 'flex'; ls.style.opacity = '1'; ls.classList.remove('hidden');

    loader.load(ruta, function (gltf) {
        if (modelActivo) {
            pivotGroup.remove(modelActivo);
            modelActivo.traverse(function (child) {
                if (child.isMesh) {
                    child.geometry.dispose();
                    if (Array.isArray(child.material)) child.material.forEach(function (m) { m.dispose(); });
                    else child.material.dispose();
                }
            });
            modelActivo = null;
        }

        allMeshes = [];
        Object.keys(zonas).forEach(function (k) { zonas[k] = []; });
        ocultarCirculo();
        isHovered = false; lastHitKey = '';

        var model = gltf.scene;
        model.traverse(function (child) {
            if (child.isMesh) {
                child.geometry.deleteAttribute('normal');
                child.geometry = mergeVertices(child.geometry, 0.0001);
                child.geometry.computeVertexNormals();
                child.geometry.computeBoundingBox();
                child.geometry.computeBoundingSphere();

                if (Array.isArray(child.material)) {
                    child.material.forEach(function (m) {
                        m.flatShading = MATERIAL.flatShading;
                        m.side = MATERIAL.doubleSide ? THREE.DoubleSide : THREE.FrontSide;
                        m.roughness = MATERIAL.roughness;
                        m.metalness = MATERIAL.metalness;
                        m.envMapIntensity = MATERIAL.envMapIntensity;
                        m.wireframe = MATERIAL.wireframe;
                        if (MATERIAL.color_override !== null) m.color.setHex(MATERIAL.color_override);
                        m.emissive = new THREE.Color(MATERIAL.emissive);
                        m.emissiveIntensity = MATERIAL.emissive_intensity;
                        m.needsUpdate = true;
                    });
                } else {
                    child.material.flatShading = MATERIAL.flatShading;
                    child.material.side = MATERIAL.doubleSide ? THREE.DoubleSide : THREE.FrontSide;
                    child.material.roughness = MATERIAL.roughness;
                    child.material.metalness = MATERIAL.metalness;
                    child.material.envMapIntensity = MATERIAL.envMapIntensity;
                    child.material.wireframe = MATERIAL.wireframe;
                    if (MATERIAL.color_override !== null) child.material.color.setHex(MATERIAL.color_override);
                    child.material.emissive = new THREE.Color(MATERIAL.emissive);
                    child.material.emissiveIntensity = MATERIAL.emissive_intensity;
                    child.material.needsUpdate = true;
                }

                allMeshes.push(child);
                Object.keys(zonas).forEach(function (nombre) {
                    if (perteneceA(child, nombre)) zonas[nombre].push(child);
                });
            }
        });

        var box = new THREE.Box3().setFromObject(model);
        var center = new THREE.Vector3(); var size = new THREE.Vector3();
        box.getCenter(center); box.getSize(size);
        model.position.sub(center);

        var maxDim = Math.max(size.x, size.y, size.z);
        camera.position.set(0, maxDim * 0.3, maxDim * 1.8);
        controls.target.set(0, 0, 0);
        controls.update();

        pivotGroup.add(model);
        modelActivo = model;
        computeZonaBounds();

        ls.classList.add('hidden');
        setTimeout(function () { ls.style.display = 'none'; }, 700);
    }, null, function (err) {
        console.error('Error cargando ' + ruta + ':', err);
        ls.classList.add('hidden');
    });
}

cargarModelo('assets/ZOMBIE.glb');

// ── CÍRCULO ANIMADO (hover) ──────────────────────────
var SEGMENTS     = 64;
var DRAW_DURATION = 1000;
var CIRCLE_SCALE = 3.00;
var TUBE_RADIUS  = 0.018;

// ── NAVEGACIÓN ────────────────────────────────────────
var cvCanvas3d = document.getElementById('canvas');
var loadingScr = document.getElementById('loading-screen');

function irASeccion(idSeccion) {
    cvCanvas3d.classList.add('fade-out');
    loadingScr.classList.add('fade-out');
    var sec = document.getElementById(idSeccion);
    if (sec) sec.classList.add('activa');
    if (idSeccion === 'vista-arte' && window.iniciarArte) window.iniciarArte();
    if (idSeccion === 'vista-video' && window.iniciarVideo) window.iniciarVideo();
    if (idSeccion === 'vista-music' && window.iniciarMusica) window.iniciarMusica();
    if (idSeccion === 'vista-web' && window.iniciarWeb) window.iniciarWeb();
}

window.volverAlInicio = function () {
    document.querySelectorAll('.vista-seccion').forEach(function (s) { s.classList.remove('activa'); });
    cvCanvas3d.classList.remove('fade-out');
    loadingScr.classList.remove('fade-out');
    if (window.pausarArte) window.pausarArte();
    if (window.cerrarPanelArte) window.cerrarPanelArte();
    if (window.pausarVideo) window.pausarVideo();
    if (window.cerrarVideoPanel) window.cerrarVideoPanel();
    if (window.cerrarMusicaPanel) window.cerrarMusicaPanel();
    if (window.pausarMusica) window.pausarMusica();
    if (window.pausarWeb) window.pausarWeb();
};

// ── Navegación de categorías de Arte ─────────────────
window.cambiarCatArte = function (catId) {
    document.querySelectorAll('.arte-categoria').forEach(function (c) { c.classList.remove('activa'); });
    var cat = document.getElementById('cat-' + catId);
    if (cat) cat.classList.add('activa');
    var panel = document.getElementById('arte-content-panel');
    if (panel) panel.classList.add('abierto');
};

window.cerrarPanelArte = function () {
    var panel = document.getElementById('arte-content-panel');
    if (panel) panel.classList.remove('abierto');
};

// ── TEXTO SPRITE CONFIG ──────────────────────────────
var textoConfig = { fuente: 'Sora, sans-serif', tamaño: 32, color: '#dd9236d7', escala: 0.009, dpr: 4 };

// ── MATERIALES POR ZONA ──────────────────────────────
var matPorZona = {};
Object.keys(params).forEach(function (zona) {
    matPorZona[zona] = new THREE.MeshBasicMaterial({ color: params[zona].color, depthTest: false });
});

// ── ESTADO HOVER ─────────────────────────────────────
var circleActive = false, circleStartTime = 0;
var circleCenter = new THREE.Vector3(), circleRadius = 1;
var circleNormal = new THREE.Vector3(0, 0, 1);
var lastHitKey = '';
var tubeMesh = null, tubeVisible = false;
var zonasFijas = {}, spritesClicables = [];
var tubeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false });

function buildTube(radio, visibleSegments) {
    if (tubeMesh) { pivotGroup.remove(tubeMesh); tubeMesh.geometry.dispose(); tubeMesh = null; }
    if (visibleSegments < 2) return;
    var pts = [];
    for (var i = 0; i <= visibleSegments; i++) {
        var angle = (i / SEGMENTS) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(angle) * radio, Math.sin(angle) * radio, 0));
    }
    var curve = new THREE.CatmullRomCurve3(pts, false);
    var geo = new THREE.TubeGeometry(curve, visibleSegments * 2, TUBE_RADIUS, 8, false);
    tubeMesh = new THREE.Mesh(geo, tubeMat);
    tubeMesh.renderOrder = 999;
    pivotGroup.add(tubeMesh);
}

function iniciarCirculoZona(zona) {
    var b = zonaBounds[zona];
    if (!b) return;
    circleCenter.copy(b.centro);
    circleRadius = b.radio;
    circleNormal.copy(b.normal);
    circleStartTime = performance.now();
    circleActive = true;
    tubeVisible = true;
}

function ocultarCirculo() {
    if (tubeMesh) { pivotGroup.remove(tubeMesh); tubeMesh.geometry.dispose(); tubeMesh = null; }
    tubeVisible = false;
    circleActive = false;
}

function actualizarCirculo(ahora) {
    if (!circleActive) return;
    var elapsed = ahora - circleStartTime;
    var tCirculo = Math.min(elapsed / DRAW_DURATION, 1);
    var puntos = Math.max(2, Math.floor(tCirculo * SEGMENTS));
    buildTube(circleRadius, puntos);
    if (!tubeMesh) return;
    var quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), circleNormal);
    tubeMesh.position.copy(circleCenter);
    tubeMesh.quaternion.copy(quat);
}

// ── SISTEMA DE PELOS ─────────────────────────────────

function sampleZonePoints(zona, count) {
    var meshes = zonas[zona];
    var verts = [], nors = [];
    var v = new THREE.Vector3(), n = new THREE.Vector3();
    pivotGroup.updateMatrixWorld(true);

    meshes.forEach(function (mesh) {
        var pos = mesh.geometry.attributes.position;
        var nor = mesh.geometry.attributes.normal;
        for (var i = 0; i < pos.count; i++) {
            meshToGroupPos(mesh, pos, i, v);
            verts.push(v.clone());
            if (nor) { meshToGroupDir(mesh, nor, i, n); nors.push(n.clone()); }
            else nors.push(new THREE.Vector3(0, 0, 1));
        }
    });

    var sampled = [];
    for (var i = 0; i < count; i++) {
        var idx = Math.floor(Math.random() * verts.length);
        sampled.push({ pos: verts[idx].clone(), normal: nors[idx].clone() });
    }
    return sampled;
}

function sampleAllMeshPoints(count) {
    var verts = [], nors = [];
    var v = new THREE.Vector3(), n = new THREE.Vector3();
    pivotGroup.updateMatrixWorld(true);

    for (var m = 0; m < allMeshes.length; m++) {
        var mesh = allMeshes[m];
        var pos = mesh.geometry.attributes.position;
        var nor = mesh.geometry.attributes.normal;
        for (var i = 0; i < pos.count; i++) {
            meshToGroupPos(mesh, pos, i, v);
            verts.push(v.clone());
            if (nor) { meshToGroupDir(mesh, nor, i, n); nors.push(n.clone()); }
            else nors.push(new THREE.Vector3(0, 0, 1));
        }
    }

    var sampled = [];
    for (var i = 0; i < count; i++) {
        var idx = Math.floor(Math.random() * verts.length);
        sampled.push({ pos: verts[idx].clone(), normal: nors[idx].clone() });
    }
    return sampled;
}

function generateHairCurve(startPos, normal, length) {
    var points = [];
    var tangent = new THREE.Vector3(Math.random()-0.5, Math.random()-0.5, Math.random()-0.5).cross(normal);
    if (tangent.length() < 0.001) tangent.set(1, 0, 0);
    tangent.normalize();
    var bitangent = new THREE.Vector3().crossVectors(normal, tangent).normalize();

    var curlFreq = 1.5 + Math.random() * 3.0;
    var curlAmp = 0.15 + Math.random() * 0.5;
    var spiralPhase = Math.random() * Math.PI * 2;
    var stepLen = length / HAIR_CURVE_PTS;

    for (var i = 0; i <= HAIR_CURVE_PTS; i++) {
        var t = i / HAIR_CURVE_PTS;
        var angle = t * curlFreq * Math.PI + spiralPhase;
        var amp = curlAmp * t * t;
        var offset = new THREE.Vector3()
            .addScaledVector(normal, i * stepLen)
            .addScaledVector(tangent, Math.sin(angle) * amp * stepLen)
            .addScaledVector(bitangent, Math.cos(angle) * amp * stepLen * 0.6);
        points.push(startPos.clone().add(offset));
    }
    return new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5);
}

function createHairMeshes(samples, mat, thickness) {
    var hairs = [];
    for (var i = 0; i < samples.length; i++) {
        var s = samples[i];
        var len = (thickness === RANDOM_HAIR_THICKNESS)
            ? RANDOM_HAIR_LEN_MIN + Math.random() * (RANDOM_HAIR_LEN_MAX - RANDOM_HAIR_LEN_MIN)
            : HAIR_LEN_MIN + Math.random() * (HAIR_LEN_MAX - HAIR_LEN_MIN);
        var curve = generateHairCurve(s.pos, s.normal, len);
        var geo = new THREE.TubeGeometry(curve, HAIR_TUBE_SEGS, thickness, 4, false);
        geo.setDrawRange(0, 0);
        var mesh = new THREE.Mesh(geo, mat);
        mesh.renderOrder = 999;
        pivotGroup.add(mesh);

        var posArray = geo.attributes.position.array;
        var origPos = new Float32Array(posArray.length);
        origPos.set(posArray);

        hairs.push({
            mesh: mesh,
            totalCount: geo.index ? geo.index.count : posArray.length / 3,
            originalPositions: origPos,
            seed: Math.random() * Math.PI * 2,
            radialPlusOne: 5
        });
    }
    return hairs;
}

function buildHairs(zona) {
    var samples = sampleZonePoints(zona, HAIR_COUNT);
    var mat = matPorZona[zona] || tubeMat;
    return createHairMeshes(samples, mat, HAIR_THICKNESS);
}

function buildRandomBodyHairs() {
    var mat = new THREE.MeshBasicMaterial({ color: 0xa19877, depthTest: false, transparent: true, opacity: 0.6 });
    var samples = sampleAllMeshPoints(RANDOM_HAIR_COUNT);
    var hairs = createHairMeshes(samples, mat, RANDOM_HAIR_THICKNESS);
    return { hairs: hairs, material: mat };
}

// ── GESTIÓN ZONAS FIJAS ──────────────────────────────

function liberarZonaFija(zona) {
    var estado = zonasFijas[zona];
    if (!estado) return;
    if (estado.tubeMesh) { pivotGroup.remove(estado.tubeMesh); estado.tubeMesh.geometry.dispose(); }
    if (estado.hairMeshes) {
        for (var i = 0; i < estado.hairMeshes.length; i++) {
            pivotGroup.remove(estado.hairMeshes[i].mesh);
            estado.hairMeshes[i].mesh.geometry.dispose();
        }
    }
    if (estado.randomHairMeshes) {
        for (var i = 0; i < estado.randomHairMeshes.length; i++) {
            pivotGroup.remove(estado.randomHairMeshes[i].mesh);
            estado.randomHairMeshes[i].mesh.geometry.dispose();
        }
    }
    if (estado.randomHairMat) estado.randomHairMat.dispose();
    if (estado.sprite) {
        pivotGroup.remove(estado.sprite);
        estado.sprite.material.map.dispose();
        estado.sprite.material.dispose();
        spritesClicables = spritesClicables.filter(function (item) { return item.zona !== zona; });
    }
    delete zonasFijas[zona];
}

var SPRITE_SPACING_MAX  = 30;    // píxeles extra entre letras al hacer hover
var SPRITE_SPACING_LERP = 0.08; // velocidad de la animación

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

function buildSprite(texto) {
    var dpr = textoConfig.dpr || 1;
    var fuente = (textoConfig.tamaño * dpr) + 'px ' + textoConfig.fuente;

    // Medir con el spacing máximo para que el canvas sea suficientemente ancho
    var tmpCnv = document.createElement('canvas');
    var tmpCtx = tmpCnv.getContext('2d');
    tmpCtx.font = fuente;
    var maxAncho = measureTextWithSpacing(tmpCtx, texto, SPRITE_SPACING_MAX * dpr) + 40 * dpr;
    var alto = textoConfig.tamaño * dpr + 16 * dpr;

    var cnv = document.createElement('canvas');
    cnv.width = maxAncho; cnv.height = alto;
    var ctx = cnv.getContext('2d');
    ctx.font = fuente;
    ctx.fillStyle = textoConfig.color;
    ctx.textBaseline = 'middle';
    drawTextWithSpacing(ctx, texto, (maxAncho - measureTextWithSpacing(ctx, texto, 0)) / 2, alto / 2, 0);

    var textura = new THREE.CanvasTexture(cnv);
    var mat = new THREE.SpriteMaterial({ map: textura, depthTest: false, transparent: true });
    var sprite = new THREE.Sprite(mat);
    sprite.scale.set(maxAncho * textoConfig.escala / dpr, alto * textoConfig.escala / dpr, 1);
    sprite.renderOrder = 1000;

    // Metadata para animación de interletrado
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

function updateSpriteSpacing(sprite) {
    var ud = sprite.userData;
    if (!ud || !ud.canvas) return;

    var diff = Math.abs(ud.currentSpacing - ud.targetSpacing);
    if (diff < 0.1) return; // no redibujar si el cambio es mínimo

    ud.currentSpacing += (ud.targetSpacing - ud.currentSpacing) * SPRITE_SPACING_LERP;

    var ctx = ud.ctx;
    var cnv = ud.canvas;
    ctx.clearRect(0, 0, cnv.width, cnv.height);
    ctx.font = ud.fuente;
    ctx.fillStyle = textoConfig.color;
    ctx.textBaseline = 'middle';

    var spacing = ud.currentSpacing * ud.dpr;
    var totalW = measureTextWithSpacing(ctx, ud.texto, spacing);
    var x = (cnv.width - totalW) / 2; // centrar horizontalmente
    drawTextWithSpacing(ctx, ud.texto, x, ud.alto / 2, spacing);

    sprite.material.map.needsUpdate = true;
}

function buildTubeFijo(radio, zona) {
    var grosor = params[zona] ? params[zona].grosor : TUBE_RADIUS;
    var mat = matPorZona[zona] || tubeMat;
    var pts = [];
    for (var i = 0; i <= SEGMENTS; i++) {
        var angle = (i / SEGMENTS) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(angle) * radio, Math.sin(angle) * radio, 0));
    }
    pts.push(pts[0].clone());
    var curve = new THREE.CatmullRomCurve3(pts, true);
    var geo = new THREE.TubeGeometry(curve, SEGMENTS * 2, grosor, 8, true);
    var mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 999;
    return mesh;
}

// ── DETECCIÓN DE ZONAS ───────────────────────────────

function getZonaHit() {
    raycaster.setFromCamera(mouse, camera);
    var hits = raycaster.intersectObjects(allMeshes, false);
    var nombres = Object.keys(zonas);
    for (var i = 0; i < hits.length; i++) {
        for (var j = 0; j < nombres.length; j++) {
            if (zonas[nombres[j]].indexOf(hits[i].object) !== -1)
                return { hit: hits[i], zona: nombres[j] };
        }
    }
    return null;
}

function getSpriteHit() {
    raycaster.setFromCamera(mouse, camera);
    for (var i = 0; i < spritesClicables.length; i++) {
        var hits = raycaster.intersectObject(spritesClicables[i].sprite, false);
        if (hits.length > 0) return spritesClicables[i];
    }
    return null;
}

// ── CLICK ────────────────────────────────────────────
canvas.addEventListener('click', function () {
    var spriteHit = getSpriteHit();
    if (spriteHit) {
        var idSec = params[spriteHit.zona] && params[spriteHit.zona].seccion;
        if (idSec) irASeccion(idSec);
        return;
    }

    var resultado = getZonaHit();
    if (!resultado) return;
    var zona = resultado.zona;

    if (zonasFijas[zona]) {
        liberarZonaFija(zona);
    } else {
        var b = zonaBounds[zona];
        if (!b) return;
        var normal = b.normal.clone();
        var quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
        var radioFijo = (params[zona] && params[zona].radio !== null) ? params[zona].radio : b.radio;

        var tuboFijo = buildTubeFijo(radioFijo, zona);
        tuboFijo.position.copy(b.centro);
        tuboFijo.quaternion.copy(quat);
        pivotGroup.add(tuboFijo);

        var hairMeshes = buildHairs(zona);
        var randomResult = buildRandomBodyHairs();

        zonasFijas[zona] = {
            tubeMesh: tuboFijo, hairMeshes: hairMeshes,
            randomHairMeshes: randomResult.hairs, randomHairMat: randomResult.material,
            hairsDone: false, sprite: null,
            startTime: performance.now(), centro: b.centro.clone(),
            radio: radioFijo, normal: normal.clone(), quat: quat.clone(), zona: zona
        };
    }
});

// ── RESIZE ────────────────────────────────────────────
window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// ── SWAY FUNCTION ────────────────────────────────────
function swayHairs(hairArray, timeSec) {
    for (var i = 0; i < hairArray.length; i++) {
        var h = hairArray[i];
        var positions = h.mesh.geometry.attributes.position.array;
        var orig = h.originalPositions;
        var seed = h.seed;
        var rp1 = h.radialPlusOne;
        for (var j = 0; j < positions.length; j += 3) {
            var ring = Math.floor((j / 3) / rp1);
            var t = ring / HAIR_TUBE_SEGS;
            var amp = t * t * HAIR_SWAY_AMP;
            var st = timeSec * HAIR_SWAY_SPEED;
            positions[j]     = orig[j]     + Math.sin(st*1.0+seed+t*3.0)*amp + Math.sin(st*2.3+seed*1.7+t*5.0)*amp*0.3;
            positions[j + 1] = orig[j + 1] + Math.cos(st*0.8+seed*1.3+t*2.5)*amp*0.7 + Math.cos(st*1.9+seed*2.1+t*4.0)*amp*0.25;
            positions[j + 2] = orig[j + 2] + Math.sin(st*1.2+seed*0.9+t*3.5)*amp*0.5;
        }
        h.mesh.geometry.attributes.position.needsUpdate = true;
    }
}

// ── LOOP ──────────────────────────────────────────────
function animate() {
    requestAnimationFrame(animate);
    controls.update();

    var resultado = getZonaHit();
    var ahora = performance.now();
    var timeSec = ahora * 0.001;

    // ── Seguimiento permanente del cursor ─────────────
    // pivotGroup rota → modelo + pelos + círculos + sprites rotan juntos
    var targetY =  mouse.x * FOLLOW_MAX_ANGLE;
    var targetX = -mouse.y * FOLLOW_MAX_ANGLE * 0.5;
    pivotGroup.rotation.y += (targetY - pivotGroup.rotation.y) * FOLLOW_SPEED;
    pivotGroup.rotation.x += (targetX - pivotGroup.rotation.x) * FOLLOW_SPEED;

    // ── Animación de zonas fijas ──────────────────────
    Object.keys(zonasFijas).forEach(function (zona) {
        var estado = zonasFijas[zona];
        var elapsed = ahora - estado.startTime;
        var progress = Math.min(elapsed / HAIR_GROW_DURATION, 1);

        if (!estado.hairsDone) {
            if (estado.hairMeshes) {
                for (var i = 0; i < estado.hairMeshes.length; i++) {
                    var h = estado.hairMeshes[i];
                    h.mesh.geometry.setDrawRange(0, Math.floor(progress * h.totalCount));
                }
            }
            if (estado.randomHairMeshes) {
                for (var i = 0; i < estado.randomHairMeshes.length; i++) {
                    var h = estado.randomHairMeshes[i];
                    h.mesh.geometry.setDrawRange(0, Math.floor(progress * h.totalCount));
                }
            }
        }

        if (estado.hairMeshes) swayHairs(estado.hairMeshes, timeSec);
        if (estado.randomHairMeshes) swayHairs(estado.randomHairMeshes, timeSec);

        if (progress >= 1 && !estado.hairsDone) {
            estado.hairsDone = true;
            if (!estado.sprite && params[zona] && params[zona].texto) {
                var p = params[zona];
                var longMax = (p.longitud !== undefined) ? p.longitud : estado.radio;
                var sp = buildSprite(p.texto);
                var extremo = estado.centro.clone().add(estado.normal.clone().multiplyScalar(longMax));
                sp.position.copy(extremo);
                pivotGroup.add(sp);
                estado.sprite = sp;
                spritesClicables.push({ sprite: sp, zona: zona });
            }
        }
    });

    // ── Hover ─────────────────────────────────────────
    if (resultado) {
        canvas.style.cursor = 'pointer';
        var hoveredZona = resultado.zona;
        if (!isHovered) { isHovered = true; lastHitKey = hoveredZona; iniciarCirculoZona(hoveredZona); }
        else if (hoveredZona !== lastHitKey) { lastHitKey = hoveredZona; iniciarCirculoZona(hoveredZona); }
        actualizarCirculo(ahora);
    } else {
        if (isHovered) { isHovered = false; lastHitKey = ''; ocultarCirculo(); canvas.style.cursor = 'default'; }
    }

    // ── Animación interletrado en sprites ───────────────
    var spriteHovered = getSpriteHit();
    for (var si = 0; si < spritesClicables.length; si++) {
        var sp = spritesClicables[si].sprite;
        if (spriteHovered && spriteHovered.sprite === sp) {
            sp.userData.targetSpacing = SPRITE_SPACING_MAX;
            canvas.style.cursor = 'pointer';
        } else {
            sp.userData.targetSpacing = 0;
        }
        updateSpriteSpacing(sp);
    }

    renderer.render(scene, camera);
}

animate();
