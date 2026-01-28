import * as THREE from 'three';

// --- 1. CONFIGURACIÓN DE LA ESCENA Y RENDER ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87CEEB); // Cielo azul claro

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// --- 2. INTEGRACIÓN DE MÚSICA (YouTube) ---
let playerYoutube;
window.onYouTubeIframeAPIReady = function() {
    playerYoutube = new YT.Player('player', {
        videoId: 'sJx_BqzbAEc',
        playerVars: { 'autoplay': 0, 'controls': 0, 'loop': 1, 'playlist': 'sJx_BqzbAEc' },
        events: {
            'onReady': (event) => { event.target.setVolume(0); }
        }
    });
};

// --- 3. ELEMENTOS DEL MUNDO (Esfera y Laberinto) ---
const playerRadius = 0.2;
const sphereGeo = new THREE.SphereGeometry(playerRadius, 32, 32);
const sphereMat = new THREE.MeshStandardMaterial({ color: 0xff0000 });
const player = new THREE.Mesh(sphereGeo, sphereMat);
player.position.set(-4, playerRadius, -4); // Inicio del laberinto
scene.add(player);

const wallHeight = 3;
const wallGeometry = new THREE.BoxGeometry(1, wallHeight, 1);
const wallMaterial = new THREE.MeshStandardMaterial({ color: 0x228B22 }); // Verde bosque
const walls = [];

// Mapa del laberinto: 1 = Pared, 0 = Camino
const map = [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    [1, 0, 1, 0, 1, 0, 1, 1, 0, 1],
    [1, 0, 1, 0, 0, 0, 0, 1, 0, 1],
    [1, 0, 1, 1, 1, 1, 0, 1, 0, 1],
    [1, 0, 0, 0, 0, 1, 0, 0, 0, 0], // SALIDA a la derecha
    [1, 1, 1, 1, 0, 1, 1, 1, 0, 1],
    [1, 0, 0, 0, 0, 0, 0, 1, 0, 1],
    [1, 0, 1, 1, 1, 1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
];

map.forEach((row, z) => {
    row.forEach((value, x) => {
        if (value === 1) {
            const wall = new THREE.Mesh(wallGeometry, wallMaterial);
            wall.position.set(x - 5, wallHeight / 2, z - 5);
            scene.add(wall);
            walls.push(wall);
        }
    });
});

// Iluminación
const sunLight = new THREE.DirectionalLight(0xffffff, 1.2);
sunLight.position.set(5, 10, 7);
scene.add(sunLight);
scene.add(new THREE.AmbientLight(0x606060)); // Luz de relleno suave

// --- 4. INTERFAZ Y NARRATIVA ---
let gameFinished = false;
let musicStarted = false;
const info = document.createElement('div');
info.style.cssText = 'position:absolute; top:20px; width:100%; text-align:center; color:white; font-size:24px; font-family:Arial, sans-serif; text-shadow:2px 2px 4px #000; pointer-events:none;';
info.innerHTML = '¡Oh no! La esfera roja se ha perdido.<br>Usa las flechas o WASD para ayudarla a salir.';
document.body.appendChild(info);

// --- 5. LÓGICA DE CONTROL Y MOVIMIENTO ---
const keys = {};
window.addEventListener('keydown', (e) => keys[e.key.toLowerCase()] = true);
window.addEventListener('keyup', (e) => keys[e.key.toLowerCase()] = false);

let playerRotation = 0;
const rotationSpeed = 0.035;
const movementSpeed = 0.05;

// Función de colisión mejorada
function checkCollision(pos) {
    // Usamos un tamaño ligeramente mayor al radio para no "pegarnos" a las paredes
    const playerBB = new THREE.Box3().setFromCenterAndSize(
        pos, 
        new THREE.Vector3(playerRadius * 1.8, 0.4, playerRadius * 1.8)
    );
    return walls.some(wall => playerBB.intersectsBox(new THREE.Box3().setFromObject(wall)));
}

function startMusic() {
    if (playerYoutube && typeof playerYoutube.playVideo === 'function') {
        try {
            playerYoutube.playVideo();
            // Verificamos si realmente empezó, si no, lo reintentamos
            playerYoutube.setVolume(0);
            let vol = 0;
            let interval = setInterval(() => {
                vol += 2;
                playerYoutube.setVolume(vol);
                if (vol >= 20) clearInterval(interval);
            }, 200);
        } catch (e) {
            console.error("YouTube no listo aún", e);
        }
    }
}

function update() {
    if (gameFinished) return;

    // Activar música al primer movimiento
    if (!musicStarted && (keys['w'] || keys['s'] || keys['a'] || keys['d'] || keys['arrowup'])) {
        startMusic();
        musicStarted = true;
    }

    // Rotación (Izquierda/Derecha)
    if (keys['a'] || keys['arrowleft']) playerRotation += rotationSpeed;
    if (keys['d'] || keys['arrowright']) playerRotation -= rotationSpeed;

    // Movimiento (Adelante/Atrás) con deslizamiento
    let moveDirX = 0;
    let moveDirZ = 0;
    if (keys['w'] || keys['arrowup']) {
        moveDirX = Math.sin(playerRotation) * movementSpeed;
        moveDirZ = Math.cos(playerRotation) * movementSpeed;
    }
    if (keys['s'] || keys['arrowdown']) {
        moveDirX = -Math.sin(playerRotation) * movementSpeed;
        moveDirZ = -Math.cos(playerRotation) * movementSpeed;
    }

    // Prueba de movimiento independiente en X y Z para evitar atascos
    let nextPosX = player.position.clone();
    nextPosX.x += moveDirX;
    if (!checkCollision(nextPosX)) player.position.x = nextPosX.x;

    let nextPosZ = player.position.clone();
    nextPosZ.z += moveDirZ;
    if (!checkCollision(nextPosZ)) player.position.z = nextPosZ.z;

    // Actualizar cámara (Primera persona)
    camera.position.copy(player.position);
    camera.position.y = 0.3; // Altura de los ojos de la esfera
    
    const lookAtX = player.position.x + Math.sin(playerRotation);
    const lookAtZ = player.position.z + Math.cos(playerRotation);
    camera.lookAt(lookAtX, 0.3, lookAtZ);

    // Condición de victoria
    if (player.position.x > 4.8) finishGame();
}

function finishGame() {
    gameFinished = true;
    scene.background = new THREE.Color(0x808080); // Pantalla ploma
    
    camera.position.set(0, 5, 10);
    camera.lookAt(0, 0, 0);

    info.style.fontSize = '40px';
    info.style.top = '40%';
    info.innerHTML = '¡MUCHAS GRACIAS POR AYUDARME!<br>Ahora estoy a salvo.';
    
    if (playerYoutube && playerYoutube.stopVideo) playerYoutube.stopVideo();

    walls.forEach(w => scene.remove(w));
    scene.remove(player);
}

function animate() {
    update();
    renderer.render(scene, camera);
}
renderer.setAnimationLoop(animate);

// Ajustar ventana al redimensionar
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});