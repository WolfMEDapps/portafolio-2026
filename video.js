/**
 * video.js — Sección VIDEO
 * Video de fondo, thumbnails auto-generados, divisores pelo, lightbox
 */

// ══════════════════════════════════════════════════════
//  PANEL DE CONTROL
// ══════════════════════════════════════════════════════
var VIDEO_BG = {
    volume:   0.3,
    muted:    false
};


// ══════════════════════════════════════════════════════
//  ESTADO
// ══════════════════════════════════════════════════════
var bgPlayer = null;
var iniciado = false;
var userMuted = true;  // estado del mute controlado por el usuario

// ══════════════════════════════════════════════════════
//  INIT / PAUSE
// ══════════════════════════════════════════════════════
window.iniciarVideo = function () {
    bgPlayer = document.getElementById('video-bg-player');
    if (bgPlayer) {
        bgPlayer.volume = VIDEO_BG.volume;
        bgPlayer.muted  = userMuted;
        bgPlayer.play().catch(function () {
            bgPlayer.muted = true;
            userMuted = true;
            bgPlayer.play();
        });
        // Actualizar botón
        var btn = document.getElementById('video-mute-btn');
        if (btn) btn.innerHTML = userMuted ? '&#9835; Sound on' : '&#9835; Sound off';
    }

    if (!iniciado) {
        generarThumbnails();
        iniciado = true;
    }
};

window.pausarVideo = function () {
    if (bgPlayer) {
        bgPlayer.pause();
    }
};

// ══════════════════════════════════════════════════════
//  MUTE / UNMUTE
// ══════════════════════════════════════════════════════
window.toggleMuteVideo = function () {
    if (!bgPlayer) return;
    var btn = document.getElementById('video-mute-btn');

    userMuted = !userMuted;
    bgPlayer.muted = userMuted;
    if (!userMuted) bgPlayer.volume = VIDEO_BG.volume;
    if (btn) btn.innerHTML = userMuted ? '&#9835; Sound on' : '&#9835; Sound off';
};

// ══════════════════════════════════════════════════════
//  THUMBNAILS AUTO-GENERADOS
// ══════════════════════════════════════════════════════
function generarThumbnails() {
    var cards = document.querySelectorAll('.video-card video');

    cards.forEach(function (vid) {
        var src = vid.getAttribute('src');
        if (!src) return;

        // Crear video oculto para capturar frame
        var tempVid = document.createElement('video');
        tempVid.crossOrigin = 'anonymous';
        tempVid.preload = 'metadata';
        tempVid.muted = true;
        tempVid.playsInline = true;
        tempVid.src = src;

        tempVid.addEventListener('loadeddata', function () {
            // Seek a 1 segundo (o al final si es más corto)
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

                // Reemplazar el video con el canvas
                cnv.className = vid.className;
                cnv.style.cssText = vid.style.cssText;
                vid.parentNode.replaceChild(cnv, vid);

                // Liberar
                tempVid.src = '';
                tempVid.load();
            } catch (e) {
                // Si falla (CORS, etc.), dejar el video element
            }
        });
    });
}

// ══════════════════════════════════════════════════════
//  NAVEGACIÓN
// ══════════════════════════════════════════════════════
window.abrirVideoCategoria = function (catId) {
    document.querySelectorAll('.video-content-panel').forEach(function (p) {
        p.classList.remove('abierto');
    });
    var panel = document.getElementById('video-panel-' + catId);
    if (panel) panel.classList.add('abierto');
};

window.cerrarVideoPanel = function () {
    document.querySelectorAll('.video-content-panel').forEach(function (p) {
        p.classList.remove('abierto');
    });
};

// ══════════════════════════════════════════════════════
//  VIDEO LIGHTBOX
// ══════════════════════════════════════════════════════
window.abrirVideoLightbox = function (src) {
    var lb     = document.getElementById('video-lightbox');
    var player = document.getElementById('video-lightbox-player');
    if (!lb) return;

    if (bgPlayer) { bgPlayer.pause(); bgPlayer.muted = true; }

    // Limpiar contenido anterior
    var oldIframe = lb.querySelector('iframe');
    if (oldIframe) oldIframe.remove();
    if (player) { player.style.display = 'block'; player.pause(); player.src = ''; }

    if (src.startsWith('youtube:')) {
        // YouTube embed
        var ytId = src.replace('youtube:', '');
        var iframe = document.createElement('iframe');
        iframe.src = 'https://www.youtube.com/embed/' + ytId + '?autoplay=1&rel=0';
        iframe.allow = 'autoplay; encrypted-media';
        iframe.allowFullscreen = true;
        lb.insertBefore(iframe, lb.querySelector('.video-lightbox-cerrar').nextSibling);
        if (player) player.style.display = 'none';
    } else if (src.startsWith('soundcloud:')) {
        // SoundCloud embed
        var scPath = src.replace('soundcloud:', '');
        var scUrl = encodeURIComponent('https://soundcloud.com/' + scPath);
        var iframe = document.createElement('iframe');
        iframe.src = 'https://w.soundcloud.com/player/?url=' + scUrl + '&auto_play=true&color=%23cf7f4a&hide_related=true&show_comments=false&show_user=false&visual=true';
        iframe.allow = 'autoplay';
        iframe.style.width = '85vw';
        iframe.style.maxWidth = '700px';
        iframe.style.height = '300px';
        iframe.style.border = 'none';
        lb.insertBefore(iframe, lb.querySelector('.video-lightbox-cerrar').nextSibling);
        if (player) player.style.display = 'none';
    } else {
        // Video local
        if (player) {
            player.src = src;
            player.play();
        }
    }

    lb.classList.add('abierto');
};

window.cerrarVideoLightbox = function (e) {
    if (e && (e.target.tagName === 'VIDEO' || e.target.tagName === 'IFRAME')) return;
    var lb     = document.getElementById('video-lightbox');
    var player = document.getElementById('video-lightbox-player');
    if (!lb) return;

    // Limpiar video local
    if (player) { player.pause(); player.src = ''; player.style.display = 'block'; }

    // Limpiar iframe YouTube
    var iframe = lb.querySelector('iframe');
    if (iframe) iframe.remove();

    lb.classList.remove('abierto');

    if (bgPlayer && iniciado) {
        bgPlayer.muted = userMuted;
        if (!userMuted) bgPlayer.volume = VIDEO_BG.volume;
        bgPlayer.play();
    }
};

document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
        var lb = document.getElementById('video-lightbox');
        if (lb && lb.classList.contains('abierto')) {
            cerrarVideoLightbox();
        }
    }
});
