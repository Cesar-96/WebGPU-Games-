import * as THREE from 'three';

// 1. ESCENA Y CÁMARA
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87CEEB); // Cielo azul claro para niños

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 10, 10); // Cámara desde arriba para ver el laberinto
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// 2. EL JUGADOR (Esfera roja)
const sphereGeo = new THREE.SphereGeometry(0.4, 32, 32);
const sphereMat = new THREE.MeshStandardMaterial({ color: 0xff0000 });
const player = new THREE.Mesh(sphereGeo, sphereMat);
player.position.set(-4, 0.4, 4); // Posición inicial
scene.add(player);

// 3. PAREDES DEL LABERINTO (Usando el cubo que ya conoces)
const wallMaterial = new THREE.MeshStandardMaterial({ color: 0x228B22 }); // Verde bosque
const wallGeometry = new THREE.BoxGeometry(1, 1, 1);

// Diseño del laberinto (0 = camino, 1 = pared)
const map = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  [1, 0, 1, 0, 1, 0, 1, 1, 0, 1],
  [1, 0, 1, 0, 0, 0, 0, 1, 0, 1],
  [1, 0, 1, 1, 1, 1, 0, 1, 0, 1],
  [1, 0, 0, 0, 0, 1, 0, 0, 0, 1],
  [1, 1, 1, 1, 0, 1, 1, 1, 0, 1],
  [1, 0, 0, 0, 0, 0, 0, 1, 0, 1],
  [1, 0, 1, 1, 1, 1, 0, 0, 0, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
];

// Dibujar las paredes en la escena
map.forEach((row, z) => {
  row.forEach((value, x) => {
    if (value === 1) {
      const wall = new THREE.Mesh(wallGeometry, wallMaterial);
      wall.position.set(x - 5, 0.5, z - 5);
      scene.add(wall);
    }
  });
});

// 4. LUZ (Para que se vea bonito)
const light = new THREE.DirectionalLight(0xffffff, 1);
light.position.set(5, 10, 7);
scene.add(light);
scene.add(new THREE.AmbientLight(0x404040)); // Luz suave en todas partes

// 5. MOVIMIENTO (Sencillo con flechas)
const keys = {};
window.addEventListener('keydown', (e) => keys[e.key] = true);
window.addEventListener('keyup', (e) => keys[e.key] = false);

function updatePlayer() {
  const speed = 0.05;
  if (keys['ArrowUp']) player.position.z -= speed;
  if (keys['ArrowDown']) player.position.z += speed;
  if (keys['ArrowLeft']) player.position.x -= speed;
  if (keys['ArrowRight']) player.position.x += speed;
  
  // Hacer que la cámara siga al jugador suavemente
  camera.position.x = player.position.x;
  camera.position.z = player.position.z + 5;
}

// 6. CICLO DE ANIMACIÓN
function animate() {
  updatePlayer();
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(animate);