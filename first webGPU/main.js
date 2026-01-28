<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>WebGPU Maze - Sunlight Edition</title>
    <style>
        body { margin: 0; overflow: hidden; background: #000; }
        #player { position: absolute; width: 0; height: 0; pointer-events: none; }
    </style>
</head>
<body>
    <div id="player"></div>
    <script type="importmap">
        {
            "imports": {
                "three": "https://unpkg.com/three@0.160.0/build/three.module.js",
                "three/nodes": "https://unpkg.com/three@0.160.0/examples/jsm/nodes/Nodes.js",
                "three/webgpu": "https://unpkg.com/three@0.160.0/examples/jsm/renderers/webgpu/WebGPURenderer.js"
            }
        }
    </script>

    <script type="module">
        import * as THREE from 'three';
        import WebGPURenderer from 'three/webgpu';

        // --- 1. CONFIGURACIÓN DEL RENDERER WEBGPU ---
        const renderer = new WebGPURenderer({ antialias: true });
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setPixelRatio(window.devicePixelRatio);
        // Activamos sombras y mapeo de tonos para realismo de "sol"
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ReinhardToneMapping;
        renderer.toneMappingExposure = 1.5;
        document.body.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x87CEEB); // Cielo

        const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);

        // --- 2. ILUMINACIÓN SOLAR (Efecto Paredes) ---
        // Luz direccional que actúa como el Sol
        const sunLight = new THREE.DirectionalLight(0xfff5e1, 2.5); // Color cálido
        sunLight.position.set(10, 15, 10);
        sunLight.castShadow = true;

        // Configuración de resolución de sombra para WebGPU
        sunLight.shadow.mapSize.width = 2048;
        sunLight.shadow.mapSize.height = 2048;
        sunLight.shadow.camera.near = 0.5;
        sunLight.shadow.camera.far = 50;
        sunLight.shadow.camera.left = -10;
        sunLight.shadow.camera.right = 10;
        sunLight.shadow.camera.top = 10;
        sunLight.shadow.camera.bottom = -10;
        scene.add(sunLight);

        const ambientLight = new THREE.AmbientLight(0x404040, 0.5); // Luz ambiental para sombras no negras
        scene.add(ambientLight);

        // --- 3. SUELO Y LABERINTO ---
        // Suelo para recibir sombras
        const floorGeo = new THREE.PlaneGeometry(20, 20);
        const floorMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
        const floor = new THREE.Mesh(floorGeo, floorMat);
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        scene.add(floor);

        const playerRadius = 0.2;
        const sphereGeo = new THREE.SphereGeometry(playerRadius, 32, 32);
        const sphereMat = new THREE.MeshStandardMaterial({ color: 0xff0000, roughness: 0.3 });
        const player = new THREE.Mesh(sphereGeo, sphereMat);
        player.position.set(-4, playerRadius, -4);
        player.castShadow = true;
        scene.add(player);

        const wallHeight = 3;
        const wallGeometry = new THREE.BoxGeometry(1, wallHeight, 1);
        const wallMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x228B22, 
            roughness: 0.8,
            metalness: 0.1 
        });
        const walls = [];

        const map = [
            [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
            [1, 0, 0, 0, 1, 0, 0, 0, 0, 1],
            [1, 0, 1, 0, 1, 0, 1, 1, 0, 1],
            [1, 0, 1, 0, 0, 0, 0, 1, 0, 1],
            [1, 0, 1, 1, 1, 1, 0, 1, 0, 1],
            [1, 0, 0, 0, 0, 1, 0, 0, 0, 0],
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
                    wall.castShadow = true;   // Proyecta sombra solar
                    wall.receiveShadow = true; // Recibe sombra de otras paredes
                    scene.add(wall);
                    walls.push(wall);
                }
            });
        });

        // --- 4. LÓGICA DE MOVIMIENTO (Igual a la anterior pero adaptada al renderer) ---
        const keys = {};
        let gameFinished = false;
        let playerRotation = 0;
        const movementSpeed = 0.05;
        const rotationSpeed = 0.04;

        window.addEventListener('keydown', (e) => keys[e.key.toLowerCase()] = true);
        window.addEventListener('keyup', (e) => keys[e.key.toLowerCase()] = false);

        function checkCollision(pos) {
            const playerBB = new THREE.Box3().setFromCenterAndSize(pos, new THREE.Vector3(playerRadius * 1.5, 0.4, playerRadius * 1.5));
            return walls.some(wall => playerBB.intersectsBox(new THREE.Box3().setFromObject(wall)));
        }

        async function animate() {
            if (!gameFinished) {
                if (keys['a'] || keys['arrowleft']) playerRotation += rotationSpeed;
                if (keys['d'] || keys['arrowright']) playerRotation -= rotationSpeed;

                let moveX = 0, moveZ = 0;
                if (keys['w'] || keys['arrowup']) {
                    moveX = Math.sin(playerRotation) * movementSpeed;
                    moveZ = Math.cos(playerRotation) * movementSpeed;
                }
                if (keys['s'] || keys['arrowdown']) {
                    moveX = -Math.sin(playerRotation) * movementSpeed;
                    moveZ = -Math.cos(playerRotation) * movementSpeed;
                }

                let nextX = player.position.clone(); nextX.x += moveX;
                if (!checkCollision(nextX)) player.position.x = nextX.x;
                let nextZ = player.position.clone(); nextZ.z += moveZ;
                if (!checkCollision(nextZ)) player.position.z = nextZ.z;

                camera.position.copy(player.position);
                camera.position.y = 0.4;
                camera.lookAt(player.position.x + Math.sin(playerRotation), 0.4, player.position.z + Math.cos(playerRotation));

                if (player.position.x > 4.8) gameFinished = true;
            }

            // En WebGPU, el renderizado es asíncrono y más eficiente
            await renderer.renderAsync(scene, camera);
            requestAnimationFrame(animate);
        }

        requestAnimationFrame(animate);

        window.addEventListener('resize', () => {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
        });
    </script>
</body>
</html>