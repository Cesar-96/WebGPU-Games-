import * as THREE from 'three';

// --- CONFIGURACIÓN DE LA ESCENA ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87CEEB); 

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 12, 0);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// --- INTEGRACIÓN DE MÚSICA (YouTube) ---
let playerYoutube;
window.onYouTubeIframeAPIReady = function() {
    playerYoutube = new YT.Player('player', {
        height: '0',
        width: '0',
        videoId: 'sJx_BqzbAEc',
        playerVars: { 'autoplay': 1, 'loop': 1, 'playlist': 'sJx_BqzbAEc' },
        events: {
            'onReady': (event) => { event.target.setVolume(30); } // Volumen suave
        }
    });
};

// --- ELEMENTOS DEL JUEGO ---
const player = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0xff0000 })
);
player.position.set(-4, 0.35, -4);
scene.add(player);

const walls = [];
const map = [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    [1, 0, 1, 0, 1, 0, 1, 1, 0, 1],
    [1, 0, 1, 0, 0, 0, 0, 1, 0, 1],
    [1, 0, 1, 1, 1, 1, 0, 1, 0, 1],
    [1, 0, 0, 0, 0, 1, 0, 0, 0, 0], // SALIDA
    [1, 1, 1, 1, 0, 1, 1, 1, 0, 1],
    [1, 0, 0, 0, 0, 0, 0, 1, 0, 1],
    [1, 0, 1, 1, 1, 1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
];

map.forEach((row, z) => {
    row.forEach((value, x) => {
        if (value === 1) {
            const wall = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x228B22 }));
            wall.position.set(x - 5, 0.5, z - 5);
            scene.add(wall);
            walls.push(wall);
        }
    });
});

scene.add(new THREE.DirectionalLight(0xffffff, 1), new THREE.AmbientLight(0x404040));

// --- INTERFAZ ---
let gameFinished = false;
const info = document.createElement('div');
info.style.cssText = 'position:absolute; top:20px; width:100%; text-align:center; color:white; font-size:24px; font-family:Arial; text-shadow:2px 2px 4px #000; pointer-events:none;';
info.innerHTML = '¡Oh no! La esfera roja se ha perdido.<br>Ayúdala a encontrar la salida.';
document.body.appendChild(info);

// --- COLISIONES Y MOVIMIENTO ---
const keys = {};
window.addEventListener('keydown', (e) => keys[e.key] = true);
window.addEventListener('keyup', (e) => keys[e.key] = false);

function checkCollision(nextPos) {
    const playerBB = new THREE.Box3().setFromObject(player);
    playerBB.translate(nextPos.clone().sub(player.position));
    return walls.some(wall => playerBB.intersectsBox(new THREE.Box3().setFromObject(wall)));
}

function update() {
    if (gameFinished) return;
    const speed = 0.05;
    let nextPos = player.position.clone();
    if (keys['ArrowUp']) nextPos.z -= speed;
    if (keys['ArrowDown']) nextPos.z += speed;
    if (keys['ArrowLeft']) nextPos.x -= speed;
    if (keys['ArrowRight']) nextPos.x += speed;

    if (!checkCollision(nextPos)) player.position.copy(nextPos);
    if (player.position.x > 4.8) finishGame();
}

function finishGame() {
    gameFinished = true;
    scene.background = new THREE.Color(0x808080); // Fondo plomo
    info.style.fontSize = '40px';
    info.style.top = '40%';
    info.innerHTML = '¡GRACIAS POR AYUDARME!<br>La esfera está a salvo ahora.';
    
    // Detener la música al terminar
    if (playerYoutube && playerYoutube.stopVideo) playerYoutube.stopVideo();

    walls.forEach(w => scene.remove(w));
    scene.remove(player);
}

function animate() {
    update();
    renderer.render(scene, camera);
}
renderer.setAnimationLoop(animate);