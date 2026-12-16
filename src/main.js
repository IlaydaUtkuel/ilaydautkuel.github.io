import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { gsap } from 'gsap';

// ========================================
// 1. SCENE
// ========================================

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x080d18);

const camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / window.innerHeight,
    0.1,
    100
);

camera.position.set(0, 3.2, 12);
camera.lookAt(0, 1.3, 0);

// ========================================
// 2. RENDERER
// ========================================

const renderer = new THREE.WebGLRenderer({
    antialias: true
});

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;

document.body.style.margin = '0';
document.body.style.overflow = 'hidden';

document.body.appendChild(renderer.domElement);

// ========================================
// 3. LIGHTING
// ========================================

scene.add(
    new THREE.HemisphereLight(0xffffff, 0x303b55, 2)
);

const mainLight = new THREE.DirectionalLight(0xffffff, 3);
mainLight.position.set(4, 8, 6);
scene.add(mainLight);

const blueLight = new THREE.PointLight(0x267bff, 35);
blueLight.position.set(-3, 3, 3);
scene.add(blueLight);

// ========================================
// 4. FLOOR
// ========================================

const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200),
    new THREE.MeshStandardMaterial({
        color: 0x101827,
        roughness: 0.8
    })
);

floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// ========================================
// 5. CAMERA CONTROLS
// ========================================

const controls = new OrbitControls(camera, renderer.domElement);

controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.target.set(0, 1.3, 0);

// ========================================
// 6. ROBOT SETTINGS
// ========================================

const loader = new GLTFLoader();
const clock = new THREE.Clock();

const robots = [];

const robotSettings = [
    {
        name: 'ILAYDA ROBOT',
        text: 'İLAYDA',
        startX: -14,
        targetX: -1.65,
        signX: -1.25,
        rotationY: Math.PI / 2
    },
    {
        name: 'UTKUEL ROBOT',
        text: 'UTKUEL',
        startX: 14,
        targetX: 1.65,
        signX: 1.25,
        rotationY: -Math.PI / 2
    }
];

// ========================================
// 7. CREATE NAME SIGN
// ========================================

function createNameSign(text) {

    const canvas = document.createElement('canvas');

    canvas.width = 1024;
    canvas.height = 320;

    const ctx = canvas.getContext('2d');

    // Sign background
    ctx.fillStyle = '#101c31';

    ctx.beginPath();
    ctx.roundRect(10, 10, 1004, 300, 35);
    ctx.fill();

    // Blue border
    ctx.strokeStyle = '#38aaff';
    ctx.lineWidth = 8;

    ctx.beginPath();
    ctx.roundRect(10, 10, 1004, 300, 35);
    ctx.stroke();

    // Name
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 125px Arial';

    ctx.shadowColor = '#38aaff';
    ctx.shadowBlur = 25;

    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, 512, 165);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;

    const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        side: THREE.DoubleSide
    });

    const geometry = new THREE.PlaneGeometry(2.4, 0.75);

    return new THREE.Mesh(geometry, material);
}

// ========================================
// 8. LOAD ROBOT MODEL
// ========================================

loader.load(

    '/models/bake3d-robot-animated.glb',

    (gltf) => {

        console.log('Robot model loaded successfully.');

        console.log(
            'Available animations:',
            gltf.animations.map(a => a.name)
        );

        // Model dimensions
        const originalBox = new THREE.Box3().setFromObject(gltf.scene);

        const originalSize = originalBox.getSize(
            new THREE.Vector3()
        );

        const originalCenter = originalBox.getCenter(
            new THREE.Vector3()
        );

        const scale = 2.8 / originalSize.y;

        // Find animations
        const walkClip = gltf.animations.find(
            animation => /walk|walking/i.test(animation.name)
        );

        const idleClip = gltf.animations.find(
            animation => /idle/i.test(animation.name)
        );

        if (!walkClip) {
            console.error('Walk animation not found!');
            return;
        }

        // ========================================
        // 9. CREATE TWO ROBOTS
        // ========================================

        robotSettings.forEach(settings => {

            const robotGroup = new THREE.Group();

            const robotModel = clone(gltf.scene);

            robotModel.scale.setScalar(scale);

            robotModel.position.set(
                -originalCenter.x * scale,
                -originalBox.min.y * scale,
                -originalCenter.z * scale
            );

            robotGroup.add(robotModel);

            robotGroup.position.set(
                settings.startX,
                0,
                0
            );

            robotGroup.rotation.y = settings.rotationY;

            scene.add(robotGroup);

            // Independent animation
            const mixer = new THREE.AnimationMixer(robotModel);

            const walkAction = mixer.clipAction(walkClip);

            walkAction.reset();
            walkAction.play();

            // Create sign
            const sign = createNameSign(settings.text);

            // Initially the robot carries the sign
            robotGroup.add(sign);

            sign.position.set(0, 1.65, 0.7);

            // Keep sign facing the camera
            sign.rotation.y = -settings.rotationY;

            robots.push({
                group: robotGroup,
                model: robotModel,
                mixer,
                walkAction,
                sign,
                settings
            });

            console.log(settings.name + ' created.');

        });

        // ========================================
        // 10. INTRODUCTION TIMELINE
        // ========================================

        const timeline = gsap.timeline({
            delay: 1
        });

        // STEP 1: Both robots walk towards the center

        robots.forEach(robot => {

            timeline.to(
                robot.group.position,
                {
                    x: robot.settings.targetX,
                    duration: 4,
                    ease: 'none'
                },
                0
            );

        });

        // STEP 2: Both robots stop and place their signs

        timeline.call(() => {

            console.log('Robots are placing their names.');

            robots.forEach(robot => {

                // Detach sign from robot, preserving world position
                scene.attach(robot.sign);

                // Face the sign towards the viewer
                robot.sign.rotation.set(0, 0, 0);

            });

        });

        // Move both signs to the center
        robots.forEach(robot => {

            timeline.to(
                robot.sign.position,
                {
                    x: robot.settings.signX,
                    y: 0.65,
                    z: 0.25,
                    duration: 1,
                    ease: 'power2.out'
                },
                '<'
            );

        });

        // STEP 3: Robots turn around

        robots.forEach(robot => {

            timeline.to(
                robot.group.rotation,
                {
                    y: robot.settings.rotationY + Math.PI,
                    duration: 0.8,
                    ease: 'power2.inOut'
                },
                '<'
            );

        });

        // STEP 4: Robots walk back where they came from

        robots.forEach(robot => {

            timeline.to(
                robot.group.position,
                {
                    x: robot.settings.startX,
                    duration: 4,
                    ease: 'none'
                },
                '<'
            );

        });

        // STEP 5: Stop walking and switch to idle

        timeline.call(() => {

            console.log('Robots have left the scene.');

            robots.forEach(robot => {

                if (idleClip) {

                    const idleAction = robot.mixer.clipAction(idleClip);

                    idleAction.reset();
                    idleAction.play();

                    robot.walkAction.crossFadeTo(
                        idleAction,
                        0.5,
                        true
                    );

                } else {

                    robot.walkAction.fadeOut(0.5);

                }

            });

        });

        console.log('Introduction animation started.');

    },

    progress => {

        if (progress.total > 0) {

            console.log(
                'Robot loading:',
                Math.round(progress.loaded / progress.total * 100) + '%'
            );

        }

    },

    error => {

        console.error('Robot loading failed:', error);

    }

);

// ========================================
// 11. ANIMATION LOOP
// ========================================

function animate() {

    requestAnimationFrame(animate);

    const delta = clock.getDelta();

    robots.forEach(robot => {
        robot.mixer.update(delta);
    });

    controls.update();

    renderer.render(scene, camera);

}

animate();

// ========================================
// 12. RESPONSIVE
// ========================================

window.addEventListener('resize', () => {

    camera.aspect = window.innerWidth / window.innerHeight;

    camera.updateProjectionMatrix();

    renderer.setSize(
        window.innerWidth,
        window.innerHeight
    );

});