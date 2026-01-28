import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutlinePass } from 'three/addons/postprocessing/OutlinePass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import TWEEN from 'tween';

let scene, camera, renderer, composer, outlinePass;
let raycaster, mouse, currentDraggable;
let draggableObjects = [];
let habitats = [];
let score = 0;

const loadingScreen = document.getElementById('loading-screen');
const progressText = document.getElementById('progress');
const scoreElement = document.getElementById('score');

// Configuración de datos
const animalsData = [
    { name: 'lion', path: 'assets/models/lion.glb', habitat: 'savannah', pos: [-4, 0.5, 0] },
    { name: 'monkey', path: 'assets/models/monkey.glb', habitat: 'forest', pos: [-4, 0.5, 2] },
    { name: 'fish', path: 'assets/models/fish.glb', habitat: 'ocean', pos: [-4, 0.5, -2] }
];

const habitatsData = [
    { name: 'savannah', color: 0xffd700, pos: [4, 0, 0] },
    { name: 'forest', color: 0x228b22, pos: [4, 0, 2] },
    { name: 'ocean', color: 0x0000ff, pos: [4, 0, -2] }
];

async function init() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87CEEB);

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 7, 10);
    camera.lookAt(0, 0, 0);

    // Renderer estándar para máxima compatibilidad
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    document.body.appendChild(renderer.domElement);

    // Iluminación
    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const sun = new THREE.DirectionalLight(0xffffff, 1);
    sun.position.set(5, 10, 7);
    scene.add(sun);

    // Post-procesamiento (Outline)
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    
    outlinePass = new OutlinePass(new THREE.Vector2(window.innerWidth, window.innerHeight), scene, camera);
    outlinePass.visibleEdgeColor.set(0xffffff);
    outlinePass.edgeThickness = 4;
    composer.addPass(outlinePass);
    composer.addPass(new OutputPass());

    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2();

    createHabitats();
    await loadModels();

    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('resize', onResize);

    loadingScreen.style.display = 'none';
    animate();
}

function createHabitats() {
    habitatsData.forEach(data => {
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(2.5, 0.2, 2.5),
            new THREE.MeshStandardMaterial({ color: data.color, transparent: true, opacity: 0.6 })
        );
        mesh.position.set(...data.pos);
        mesh.userData = { type: 'habitat', name: data.name };
        scene.add(mesh);
        habitats.push(mesh);
    });
}

async function loadModels() {
    const loader = new GLTFLoader();
    for (const animal of animalsData) {
        try {
            const gltf = await loader.loadAsync(animal.path);
            const model = gltf.scene;
            model.position.set(...animal.pos);
            model.scale.set(0.7, 0.7, 0.7);
            model.userData = { 
                type: 'animal', 
                habitat: animal.habitat, 
                originalPos: new THREE.Vector3(...animal.pos) 
            };
            scene.add(model);
            draggableObjects.push(model);
        } catch (e) {
            console.error("Error cargando modelo:", animal.path);
            // Cubo de emergencia si falla la carga
            const cube = new THREE.Mesh(new THREE.BoxGeometry(1,1,1), new THREE.MeshStandardMaterial({color: 0xcccccc}));
            cube.position.set(...animal.pos);
            cube.userData = { type: 'animal', habitat: animal.habitat, originalPos: cube.position.clone() };
            scene.add(cube);
            draggableObjects.push(cube);
        }
    }
}

function onPointerDown(event) {
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);

    const intersects = raycaster.intersectObjects(draggableObjects, true);
    if (intersects.length > 0) {
        let obj = intersects[0].object;
        while(obj.parent && obj.userData.type !== 'animal') obj = obj.parent;
        currentDraggable = obj;
        outlinePass.selectedObjects = [currentDraggable];
    }
}

function onPointerMove(event) {
    if (!currentDraggable) return;
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);

    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const point = new THREE.Vector3();
    raycaster.ray.intersectPlane(plane, point);
    currentDraggable.position.set(point.x, 0.5, point.z);
}

function onPointerUp() {
    if (!currentDraggable) return;

    let success = false;
    habitats.forEach(h => {
        if (currentDraggable.position.distanceTo(h.position) < 1.5) {
            if (currentDraggable.userData.habitat === h.userData.name) {
                success = true;
                score++;
                scoreElement.innerText = `Puntuación: ${score}`;
                scene.remove(currentDraggable);
                draggableObjects = draggableObjects.filter(o => o !== currentDraggable);
            }
        }
    });

    if (!success) {
        new TWEEN.Tween(currentDraggable.position)
            .to(currentDraggable.userData.originalPos, 600)
            .easing(TWEEN.Easing.Elastic.Out)
            .start();
    }

    currentDraggable = null;
    outlinePass.selectedObjects = [];
}

function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
    requestAnimationFrame(animate);
    TWEEN.update();
    composer.render();
}

init();