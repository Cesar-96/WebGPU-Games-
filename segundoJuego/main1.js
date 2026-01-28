import * as THREE from 'three';
import WebGPURenderer from 'three/addons/renderers/webgpu/WebGPURenderer.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutlinePass } from 'three/addons/postprocessing/OutlinePass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js'; // Para Anti-aliasing

// --- Configuración básica de la escena ---
let scene, camera, renderer, composer;
let raycaster, mouse;
let draggableObjects = []; // Animales
let habitats = [];       // Zonas donde viven los animales
let currentDraggable = null;
let score = 0;
let gameActive = false;

const loadingManager = new THREE.LoadingManager();
const gltfLoader = new GLTFLoader(loadingManager);
const textureLoader = new THREE.TextureLoader(loadingManager);
const audioListener = new THREE.AudioListener();
const audioLoader = new THREE.AudioLoader();

// Elementos UI
const loadingScreen = document.getElementById('loading-screen');
const gameUI = document.getElementById('game-ui');
const scoreElement = document.getElementById('score');
const resetButton = document.getElementById('reset-button');

// Sonidos
let correctSound, incorrectSound, backgroundMusic;

// Modelos y sus asociaciones
const animalsData = [
    { name: 'lion', modelPath: 'assets/models/lion.glb', habitat: 'savannah', position: new THREE.Vector3(-4, 0.5, 0), rotation: 0 },
    { name: 'monkey', modelPath: 'assets/models/monkey.glb', habitat: 'forest', position: new THREE.Vector3(-4, 0.5, 2), rotation: Math.PI / 2 },
    { name: 'fish', modelPath: 'assets/models/fish.glb', habitat: 'ocean', position: new THREE.Vector3(-4, 0.5, -2), rotation: -Math.PI / 2 }
];

const habitatsData = [
    { name: 'savannah', modelPath: 'assets/models/savannah.glb', texturePath: 'assets/textures/savannah_texture.jpg', position: new THREE.Vector3(4, 0, 0) },
    { name: 'forest', modelPath: 'assets/models/forest.glb', texturePath: 'assets/textures/forest_texture.jpg', position: new THREE.Vector3(4, 0, 2) },
    { name: 'ocean', modelPath: 'assets/models/ocean.glb', texturePath: 'assets/textures/ocean_texture.jpg', position: new THREE.Vector3(4, 0, -2) }
];

// --- Inicialización del juego ---
async function init() {
    // Escena
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87CEEB); // Cielo azul claro

    // Cámara
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 5, 8);
    camera.lookAt(0, 0, 0);
    camera.add(audioListener); // La cámara "escucha" los sonidos

    // Renderer WebGPU
    renderer = new WebGPURenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    await renderer.init();
    document.body.appendChild(renderer.domElement);

    // Luces
    const sunLight = new THREE.DirectionalLight(0xffffff, 1.5);
    sunLight.position.set(5, 10, 7);
    sunLight.castShadow = true;
    scene.add(sunLight);
    scene.add(new THREE.AmbientLight(0x606060));

    // Raycaster para interacciones con el mouse
    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2();

    // Post-procesamiento
    composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    const outlinePass = new OutlinePass(new THREE.Vector2(window.innerWidth, window.innerHeight), scene, camera);
    outlinePass.edgeStrength = 3;
    outlinePass.edgeGlow = 1;
    outlinePass.edgeThickness = 2;
    outlinePass.visibleEdgeColor.set('#ffffff'); // Blanco
    outlinePass.hiddenEdgeColor.set('#190a05'); // Casi negro
    composer.addPass(outlinePass);

    const smaaPass = new SMAAPass( window.innerWidth, window.innerHeight );
    composer.addPass(smaaPass); // Anti-aliasing

    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    // Cargar activos cuando todo haya terminado
    loadingManager.onProgress = function (url, itemsLoaded, itemsTotal) {
        console.log(`Cargando archivo: ${url}. Cargados: ${itemsLoaded} de ${itemsTotal}`);
        loadingScreen.querySelector('p').textContent = `Cargando el juego... (${Math.floor(itemsLoaded / itemsTotal * 100)}%)`;
    };

    loadingManager.onLoad = function () {
        console.log('Todos los activos cargados!');
        loadingScreen.style.display = 'none';
        gameActive = true;
        // Reproducir música de fondo después de cargar
        if (backgroundMusic) {
            backgroundMusic.play();
        }
        animate(); // Iniciar el bucle de animación
    };

    // Iniciar carga de activos
    await loadAssets();

    // Eventos de interacción
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    window.addEventListener('resize', onWindowResize);
    resetButton.addEventListener('click', resetGame);

    // Configurar los animales y hábitats después de cargar
    setupGameObjects();
}

async function loadAssets() {
    // Cargar modelos de animales
    for (const animal of animalsData) {
        const gltf = await gltfLoader.loadAsync(animal.modelPath);
        animal.model = gltf.scene;
        animal.model.scale.set(0.5, 0.5, 0.5); // Ajusta la escala si es necesario
        animal.model.rotation.y = animal.rotation;
        animal.model.position.copy(animal.position);
        scene.add(animal.model);
        draggableObjects.push(animal.model); // Hacer los modelos arrastrables
        animal.model.userData.type = 'animal';
        animal.model.userData.name = animal.name;
        animal.model.userData.habitat = animal.habitat;
    }

    // Cargar modelos de hábitats y texturas
    for (const habitat of habitatsData) {
        const gltf = await gltfLoader.loadAsync(habitat.modelPath);
        habitat.model = gltf.scene;
        habitat.model.scale.set(0.7, 0.7, 0.7); // Ajusta la escala si es necesario
        habitat.model.position.copy(habitat.position);
        
        // Aplicar textura al modelo del hábitat
        if (habitat.texturePath) {
            const texture = await textureLoader.loadAsync(habitat.texturePath);
            habitat.model.traverse((child) => {
                if (child.isMesh) {
                    child.material = new THREE.MeshStandardMaterial({ map: texture });
                }
            });
        }
        scene.add(habitat.model);
        habitats.push(habitat.model);
        habitat.model.userData.type = 'habitat';
        habitat.model.userData.name = habitat.name;
    }

    // Cargar sonidos
    correctSound = new THREE.Audio(audioListener);
    audioLoader.load('assets/sounds/correct.mp3', function(buffer) {
        correctSound.setBuffer(buffer);
        correctSound.setVolume(0.7);
    });

    incorrectSound = new THREE.Audio(audioListener);
    audioLoader.load('assets/sounds/incorrect.mp3', function(buffer) {
        incorrectSound.setBuffer(buffer);
        incorrectSound.setVolume(0.7);
    });

    backgroundMusic = new THREE.Audio(audioListener);
    audioLoader.load('assets/sounds/background_music.mp3', function(buffer) {
        backgroundMusic.setBuffer(buffer);
        backgroundMusic.setLoop(true);
        backgroundMusic.setVolume(0.3);
    });
}

function setupGameObjects() {
    // Esto se llama después de que todos los modelos están cargados y en la escena
    // Puedes barajar los animales si quieres
    shuffleArray(draggableObjects);
    let initialX = -4;
    draggableObjects.forEach((animal, index) => {
        animal.position.set(initialX, 0.5, index * 2 - 2); // Reposicionar en una fila
        animal.originalPosition = animal.position.clone(); // Guardar posición original
    });
}

// Función para barajar un array
function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
}


// --- Eventos de Interacción ---
function onPointerDown(event) {
    if (!gameActive) return;

    // Calcular coordenadas del mouse en NDC (-1 a +1)
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);

    const intersects = raycaster.intersectObjects(draggableObjects, true);

    if (intersects.length > 0) {
        const intersectedObject = intersects[0].object;
        // Encontrar el objeto raíz del animal que se está arrastrando
        let animalRoot = intersectedObject;
        while (animalRoot.parent && animalRoot.parent !== scene) {
            if (animalRoot.userData.type === 'animal') break;
            animalRoot = animalRoot.parent;
        }

        if (animalRoot.userData.type === 'animal') {
            currentDraggable = animalRoot;
            // outlinePass.selectedObjects = [currentDraggable]; // Resaltar el objeto arrastrado
            currentDraggable.userData.isDragging = true;
            // Elevar el animal un poco para que sea más visible al arrastrar
            currentDraggable.position.y += 0.5;
            // Efecto visual al iniciar el arrastre: escalar ligeramente
            currentDraggable.scale.multiplyScalar(1.1);
            
            // Si quieres que el OutlinePass resalte todo el modelo, necesitas añadir todos los meshes del modelo
            outlinePass.selectedObjects = [currentDraggable]; // Clear previous selection
            currentDraggable.traverse((child) => {
                if (child.isMesh) {
                    outlinePass.selectedObjects.push(child);
                }
            });
        }
    }
}

function onPointerMove(event) {
    if (!gameActive || !currentDraggable) return;

    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);

    // Proyectar el objeto en el plano del suelo (Y=0)
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); // Plano en Y=0
    const intersection = new THREE.Vector3();
    raycaster.ray.intersectPlane(plane, intersection);

    if (intersection) {
        currentDraggable.position.x = intersection.x;
        currentDraggable.position.z = intersection.z;
    }
}

function onPointerUp(event) {
    if (!gameActive || !currentDraggable) return;

    // outlinePass.selectedObjects = []; // Quitar el resaltado
    outlinePass.selectedObjects = []; // Clear selection when drag ends
    currentDraggable.scale.multiplyScalar(1 / 1.1); // Restaurar escala
    currentDraggable.position.y -= 0.5; // Bajar el animal de nuevo

    raycaster.setFromCamera(mouse, camera); // Raycaster en la posición final

    let droppedCorrectly = false;

    // Comprobar si se soltó sobre un hábitat
    for (const habitat of habitats) {
        // Simple bounding box check
        const animalBox = new THREE.Box3().setFromObject(currentDraggable);
        const habitatBox = new THREE.Box3().setFromObject(habitat);

        if (animalBox.intersectsBox(habitatBox)) {
            if (currentDraggable.userData.habitat === habitat.userData.name) {
                // ¡Correcto!
                correctSound.play();
                score++;
                scoreElement.textContent = `Puntuación: ${score}`;
                
                // Animación y efecto visual de "éxito"
                animateSuccess(currentDraggable, habitat.position);
                
                draggableObjects = draggableObjects.filter(obj => obj !== currentDraggable); // Eliminar animal del arrastre
                scene.remove(currentDraggable); // Remover de la escena
                droppedCorrectly = true;
                break;
            } else {
                // ¡Incorrecto!
                incorrectSound.play();
                // Animación de "error" (volver a la posición original)
                animateIncorrect(currentDraggable);
                droppedCorrectly = false;
                break;
            }
        }
    }

    if (!droppedCorrectly) {
        // Si no se soltó en ningún hábitat o en el incorrecto, volver a la posición original
        animateIncorrect(currentDraggable);
    }

    currentDraggable.userData.isDragging = false;
    currentDraggable = null; // Reiniciar arrastrable
    
    checkGameEnd();
}

function animateSuccess(animal, targetPosition) {
    // Animación de escala y desaparición
    new TWEEN.Tween(animal.position)
        .to(targetPosition, 500)
        .easing(TWEEN.Easing.Quadratic.Out)
        .start();

    new TWEEN.Tween(animal.scale)
        .to({ x: 0.1, y: 0.1, z: 0.1 }, 600)
        .easing(TWEEN.Easing.Quadratic.Out)
        .onComplete(() => {
            // Efecto de partículas (opcional)
            createParticles(animal.position, 0x00ff00); // Partículas verdes
            scene.remove(animal);
        })
        .start();

    // Efecto de brillo en el hábitat (opcional)
    const habitat = habitats.find(h => h.userData.name === animal.userData.habitat);
    if (habitat) {
        const originalColor = habitat.children[0].material.color.clone(); // Asumiendo que el mesh principal es el primer hijo
        new TWEEN.Tween(habitat.children[0].material.color)
            .to(new THREE.Color(0x00ff00), 100)
            .easing(TWEEN.Easing.Quadratic.Out)
            .onComplete(() => {
                new TWEEN.Tween(habitat.children[0].material.color)
                    .to(originalColor, 500)
                    .easing(TWEEN.Easing.Quadratic.Out)
                    .start();
            })
            .start();
    }
}

function animateIncorrect(animal) {
    // Animación de "rebote" de vuelta a la posición original
    new TWEEN.Tween(animal.position)
        .to(animal.originalPosition, 500)
        .easing(TWEEN.Easing.Elastic.Out) // Un rebote divertido
        .onComplete(() => {
            createParticles(animal.position, 0xff0000); // Partículas rojas de error
        })
        .start();
}

// Generación de partículas simples (para efectos visuales)
function createParticles(position, color) {
    const geometry = new THREE.BufferGeometry();
    const vertices = [];
    for (let i = 0; i < 50; i++) {
        const x = position.x + (Math.random() - 0.5) * 0.5;
        const y = position.y + (Math.random() - 0.5) * 0.5 + 0.5;
        const z = position.z + (Math.random() - 0.5) * 0.5;
        vertices.push(x, y, z);
    }
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));

    const material = new THREE.PointsMaterial({
        color: color,
        size: 0.1,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending // Para que las partículas brillen
    });

    const particles = new THREE.Points(geometry, material);
    scene.add(particles);

    // Animación de desvanecimiento y movimiento
    new TWEEN.Tween(particles.material)
        .to({ opacity: 0 }, 1000)
        .easing(TWEEN.Easing.Quadratic.Out)
        .start();

    new TWEEN.Tween(particles.position)
        .to({ y: particles.position.y + 1 }, 1000)
        .easing(TWEEN.Easing.Quadratic.Out)
        .onComplete(() => {
            scene.remove(particles);
            geometry.dispose();
            material.dispose();
        })
        .start();
}


function checkGameEnd() {
    if (draggableObjects.length === 0 && gameActive) {
        gameActive = false;
        alert(`¡Felicidades! Has completado el juego con ${score} puntos.`);
        resetButton.style.display = 'block'; // Mostrar botón de reinicio
    }
}

function resetGame() {
    // Limpiar escena de animales viejos
    animalsData.forEach(animal => {
        if (animal.model && scene.children.includes(animal.model)) {
            scene.remove(animal.model);
        }
    });
    draggableObjects = [];
    score = 0;
    scoreElement.textContent = `Puntuación: ${score}`;
    resetButton.style.display = 'none';
    
    // Volver a configurar y iniciar el juego
    gameActive = false; // Desactivar temporalmente durante el reinicio
    loadingScreen.style.display = 'flex'; // Mostrar pantalla de carga
    
    // Reiniciar sonidos si es necesario
    if (backgroundMusic && backgroundMusic.isPlaying) backgroundMusic.stop();

    // Recargar o re-inicializar
    loadAssets().then(() => { // Vuelve a cargar los modelos y sonidos
        setupGameObjects(); // Vuelve a posicionar los animales
        loadingScreen.style.display = 'none';
        gameActive = true;
        if (backgroundMusic) backgroundMusic.play();
    });
}


// --- Bucle de Animación ---
function animate() {
    if (!gameActive) return; // Detener la animación si el juego no está activo

    requestAnimationFrame(animate);

    TWEEN.update(); // Actualizar animaciones de Tween.js

    // Si hay un objeto arrastrándose, haz que su outline brille
    if (currentDraggable) {
        outlinePass.selectedObjects = []; // Limpiar selección anterior
        currentDraggable.traverse((child) => {
            if (child.isMesh) {
                outlinePass.selectedObjects.push(child);
            }
        });
    } else {
        outlinePass.selectedObjects = [];
    }

    composer.render(); // Renderizar con post-procesamiento
}

// --- Ajuste de Ventana ---
function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
}

// Iniciar el juego
init();