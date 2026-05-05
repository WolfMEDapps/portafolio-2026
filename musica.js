/**
 * musica.js — Sección MÚSICA
 * Pelos del cursor sobre álbumes, thumbnails, navegación de paneles
 */

// ══════════════════════════════════════════════════════
//  PANEL DE CONTROL — PELOS DEL CURSOR
// ══════════════════════════════════════════════════════
var MUSICA_HAIR = {
    maxHairs:      8,             // máximo de pelos simultáneos
    spawnChance:   0.05,          // probabilidad por frame de crear uno nuevo
    color:         'rgba(207, 127, 74,',
    thickness:     0.5,           // grosor fino
    lenMin:        80,            // largo mínimo en px
    lenMax:        800,           // largo máximo en px
    lifetime:      1000,          // duración larga (8 segundos)
    growDuration:  1000,          // crecimiento lento y continuo (5 segundos)
    swaySpeed:     1,           // movimiento suave
    swayAmp:       3,
    cursorRadius:  5,
    curlSegments:  15              // más segmentos = curva más orgánica
};

// ══════════════════════════════════════════════════════
//  ESTADO
// ══════════════════════════════════════════════════════
var musicaIniciado = false;
var hairCanvas = null;
var hairCtx = null;
var hairs = [];
var musicaAnimRunning = false;
var hoveringAlbum = false;

// ══════════════════════════════════════════════════════
//  INIT
// ══════════════════════════════════════════════════════
window.iniciarMusica = function () {
    if (!musicaIniciado) {
        generarMusicaThumbnails();
        initHairCanvas();
        initAlbumHover();
        musicaIniciado = true;
    }
    musicaAnimRunning = true;
    animateHairs();
};

window.pausarMusica = function () {
    musicaAnimRunning = false;
};

// ══════════════════════════════════════════════════════
//  CANVAS DE PELOS
// ══════════════════════════════════════════════════════
function initHairCanvas() {
    hairCanvas = document.getElementById('musica-hair-canvas');
    if (!hairCanvas) return;
    hairCtx = hairCanvas.getContext('2d');
    resizeHairCanvas();
    window.addEventListener('resize', resizeHairCanvas);
}

function resizeHairCanvas() {
    if (!hairCanvas) return;
    var dpr = window.devicePixelRatio || 1;
    hairCanvas.width = window.innerWidth * dpr;
    hairCanvas.height = window.innerHeight * dpr;
    hairCanvas.style.width = window.innerWidth + 'px';
    hairCanvas.style.height = window.innerHeight + 'px';
    if (hairCtx) hairCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// ══════════════════════════════════════════════════════
//  DETECCIÓN DE HOVER SOBRE ÁLBUMES
// ══════════════════════════════════════════════════════
function initAlbumHover() {
    var covers = document.querySelectorAll('.musica-album-cover');
    covers.forEach(function (cover) {
        cover.addEventListener('mouseenter', function () { hoveringAlbum = true; });
        cover.addEventListener('mouseleave', function () { hoveringAlbum = false; });
    });
}

// ══════════════════════════════════════════════════════
//  SPAWN Y ANIMACIÓN DE PELOS (crecimiento continuo)
// ══════════════════════════════════════════════════════
function spawnHair(cx, cy) {
    var angle = Math.random() * Math.PI * 2;
    var dist = Math.sqrt(Math.random()) * MUSICA_HAIR.cursorRadius;
    var startX = cx + Math.cos(angle) * dist;
    var startY = cy + Math.sin(angle) * dist;

    var dirAngle;
    if (dist > 2) {
        dirAngle = angle + (Math.random() - 0.5) * 0.8;
    } else {
        dirAngle = Math.random() * Math.PI * 2;
    }

    var len = MUSICA_HAIR.lenMin + Math.random() * (MUSICA_HAIR.lenMax - MUSICA_HAIR.lenMin);
    var segs = MUSICA_HAIR.curlSegments;
    var curlFreq = 1.5 + Math.random() * 3.0;
    var curlAmp  = 0.12 + Math.random() * 0.35;
    var curlPhase = Math.random() * Math.PI * 2;
    var dx = Math.cos(dirAngle);
    var dy = Math.sin(dirAngle);
    var nx = -dy;
    var ny = dx;

    // Generar puntos de la curva completa
    var points = [];
    for (var s = 0; s <= segs; s++) {
        var t = s / segs;
        var step = t * len;
        var curl = Math.sin(t * curlFreq * Math.PI + curlPhase) * curlAmp * step;
        points.push(startX + dx * step + nx * curl, startY + dy * step + ny * curl);
    }

    hairs.push({
        points: points,       // flat array [x0,y0, x1,y1, ...]
        totalLen: len,
        segs: segs,
        phase: Math.random() * Math.PI * 2,
        freq: 0.6 + Math.random() * 1.0,
        opacity: 0.4 + Math.random() * 0.5,
        thickness: 0.3 + Math.random() * MUSICA_HAIR.thickness,
        birthTime: performance.now()
    });
}

// Interpola un punto en la polyline a una distancia t (0–1)
function interpPoint(pts, t, segs) {
    var idx = t * segs;
    var i = Math.min(Math.floor(idx), segs - 1);
    var frac = idx - i;
    var i2 = i * 2;
    var x0 = pts[i2], y0 = pts[i2 + 1];
    var x1 = pts[i2 + 2], y1 = pts[i2 + 3];
    return [x0 + (x1 - x0) * frac, y0 + (y1 - y0) * frac];
}

function animateHairs() {
    if (!musicaAnimRunning) return;
    requestAnimationFrame(animateHairs);
    if (!hairCtx || !hairCanvas) return;

    var now = performance.now();
    var t = now * 0.001;

    if (hoveringAlbum && hairs.length < MUSICA_HAIR.maxHairs && Math.random() < MUSICA_HAIR.spawnChance) {
        var cx = window._cursorX || 0;
        var cy = window._cursorY || 0;
        spawnHair(cx, cy);
    }

    hairCtx.clearRect(0, 0, hairCanvas.width, hairCanvas.height);

    var alive = [];
    for (var i = 0; i < hairs.length; i++) {
        var h = hairs[i];
        var age = now - h.birthTime;
        if (age > MUSICA_HAIR.lifetime) continue;

        // Crecimiento continuo suave (0 → 1)
        var growT = Math.min(age / MUSICA_HAIR.growDuration, 1);
        // Suavizar con easeOutCubic para que no sea lineal
        var eased = 1 - Math.pow(1 - growT, 3);

        // Fade out suave
        var lifeT = age / MUSICA_HAIR.lifetime;
        var alpha = h.opacity;
        if (lifeT > 0.65) {
            alpha *= 1 - (lifeT - 0.65) / 0.35;
        }
        if (alpha < 0.01) continue;

        // Sway global suave
        var swayVal = Math.sin(t * MUSICA_HAIR.swaySpeed * h.freq + h.phase);

        // Dibujar curva continua hasta el punto de crecimiento actual
        var drawSteps = Math.max(2, Math.floor(eased * 60));
        hairCtx.beginPath();

        for (var j = 0; j <= drawSteps; j++) {
            var st = (j / drawSteps) * eased;  // 0 → eased
            var pt = interpPoint(h.points, st, h.segs);
            var swayAmt = st * st * swayVal * MUSICA_HAIR.swayAmp;
            var px = pt[0] + swayAmt;
            var py = pt[1] + swayAmt * 0.6;

            if (j === 0) {
                hairCtx.moveTo(px, py);
            } else {
                hairCtx.lineTo(px, py);
            }
        }

        hairCtx.strokeStyle = MUSICA_HAIR.color + alpha + ')';
        hairCtx.lineWidth = h.thickness;
        hairCtx.lineCap = 'round';
        hairCtx.lineJoin = 'round';
        hairCtx.stroke();

        alive.push(h);
    }
    hairs = alive;
}

// ══════════════════════════════════════════════════════
//  THUMBNAILS AUTO-GENERADOS (para videos locales)
// ══════════════════════════════════════════════════════
function generarMusicaThumbnails() {
    var panels = document.querySelectorAll('.musica-content-panel');
    panels.forEach(function (panel) {
        var vids = panel.querySelectorAll('.video-card video');
        vids.forEach(function (vid) {
            var src = vid.getAttribute('src');
            if (!src) return;

            var tempVid = document.createElement('video');
            tempVid.crossOrigin = 'anonymous';
            tempVid.preload = 'metadata';
            tempVid.muted = true;
            tempVid.playsInline = true;
            tempVid.src = src;

            tempVid.addEventListener('loadeddata', function () {
                var seekTo = Math.min(1, tempVid.duration * 0.1);
                tempVid.currentTime = seekTo;
            });

            tempVid.addEventListener('seeked', function () {
                try {
                    var cnv = document.createElement('canvas');
                    cnv.width  = tempVid.videoWidth;
                    cnv.height = tempVid.videoHeight;
                    var ctx = cnv.getContext('2d');
                    ctx.drawImage(tempVid, 0, 0);
                    cnv.className = vid.className;
                    cnv.style.cssText = vid.style.cssText;
                    vid.parentNode.replaceChild(cnv, vid);
                    tempVid.src = '';
                    tempVid.load();
                } catch (e) {}
            });
        });
    });
}

// ══════════════════════════════════════════════════════
//  NAVEGACIÓN DE PANELES
// ══════════════════════════════════════════════════════
window.abrirMusicaPanel = function (panelId) {
    document.querySelectorAll('.musica-content-panel').forEach(function (p) {
        p.classList.remove('abierto');
    });
    var panel = document.getElementById('musica-panel-' + panelId);
    if (panel) panel.classList.add('abierto');
};

window.cerrarMusicaPanel = function () {
    document.querySelectorAll('.musica-content-panel').forEach(function (p) {
        p.classList.remove('abierto');
    });
};
