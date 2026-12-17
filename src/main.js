import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { gsap } from 'gsap';

// ========================================
// 1. SCENE
// ========================================

const scene = new THREE.Scene();
scene.background = null;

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
    antialias: true,
    alpha: true
});

renderer.setClearColor(0x000000, 0);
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
floor.visible = false;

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

                // Move both name signs lower
                // Final position is controlled by the timeline.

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
                    y: -0.65,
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
// ========================================
// 13. PORTFOLIO NAVIGATION
// ========================================

const portfolioSections = {

    education: {
        title: 'EDUCATION',
        subtitle: 'Academic Background',
        content: `
            <div class="portfolio-card">
                <span class="portfolio-date">2024 — 2026</span>
                <h3>M.Sc. Mechatronics, Robotics & Biomechanical Engineering</h3>
                <p>Technical University of Munich (TUM), Germany</p>
                <p>Focus: Robotics, advanced programming, control systems,
                cyber-physical systems and artificial intelligence.</p>
            </div>

            <div class="portfolio-card">
                <span class="portfolio-date">2024 — 2026</span>
                <h3>M.Sc. Medical Engineering</h3>
                <p>Technical University of Munich (TUM), Germany</p>
                <p>Focus: Medical automation, medical devices,
                biomedical engineering and healthcare technology.</p>
            </div>

            <div class="portfolio-card">
                <span class="portfolio-date">2019 — 2024</span>
                <h3>B.Sc. Mechanical Engineering</h3>
                <p>Technical University of Munich (TUM), Germany</p>
                <p>Final thesis grade: 1.3</p>
                <p>Thesis: Carbon and flax fiber composite materials
                for aviation applications.</p>
            </div>

            <div class="portfolio-card">
                <span class="portfolio-date">2014 — 2019</span>
                <h3>German International Abitur</h3>
                <p>German School Istanbul, Türkiye</p>
            </div>
        `
    },

    projects: {
        title: 'PROJECTS',
        subtitle: 'Selected Engineering Projects',
        content: `
            <div class="portfolio-card">
                <span class="portfolio-tag">ROBOTICS</span>
                <h3>Industrial Robotics & Motion Planning</h3>
                <p>KUKA KRL, Franka Emika Panda, ROS 2, MoveIt 2,
                RViz2, Gazebo, robotic manipulation and collision avoidance.</p>
            </div>

            <div class="portfolio-card">
                <span class="portfolio-tag">ROBOTICS & COMPUTER VISION</span>
                <h3>Robotic Evaluation Framework</h3>
                <p>Stanford University & TUM | 2025</p>
                <p>LiDAR, 3D sensor and camera data fusion,
                point cloud transformations, latency analysis
                and parallel processing architectures.</p>
            </div>

            <div class="portfolio-card">
                <span class="portfolio-tag">ARTIFICIAL INTELLIGENCE</span>
                <h3>Automatic PLC Code Translation Using LLMs</h3>
                <p>TUM & SOMIC | 2026</p>
                <p>Python-based automated translation of
                Structured Text identifiers, XML parsing,
                local LLM integration and functional validation.</p>
            </div>

            <div class="portfolio-card">
                <span class="portfolio-tag">ARTIFICIAL INTELLIGENCE</span>
                <h3>Offline AI – Local Voice Assistant</h3>
                <p>Independent Engineering Project | 2026</p>
                <p>Development of a fully offline AI voice assistant
                integrating speech-to-text, local large language models
                and text-to-speech synthesis without relying on
                cloud services or internet connectivity.</p>
                <p>Python, Faster-Whisper, Local LLMs, Piper TTS,
                NVIDIA CUDA and Ubuntu Linux.</p>
                <p><strong>Status:</strong> In development.</p>
            </div>

            <div class="portfolio-card">
                <span class="portfolio-tag">ROBOTICS SIMULATION</span>
                <h3>Autonomous Kitchen Robot Simulation</h3>
                <p>Three-dimensional industrial kitchen environment,
                robot motion planning, collision detection,
                trajectory optimization and automated food handling.</p>
                <p><strong>Status:</strong> In development.</p>
            </div>

            <div class="portfolio-card">
                <span class="portfolio-tag">CONTROL ENGINEERING</span>
                <h3>Active Vibration Control</h3>
                <p>TUM | 2025 — 2026</p>
                <p>System identification, ARX feed-forward control,
                MATLAB/Simulink, Speedgoat and real-time control.</p>
            </div>

            <div class="portfolio-card">
                <span class="portfolio-tag">COMPUTER VISION & AI</span>
                <h3>Medical Vein Segmentation</h3>
                <p>TUM | 2025 — 2026</p>
                <p>Deep learning, U-Net, ResUNet++,
                ConvNeXt-based architectures and YOLO.</p>
            </div>

            <div class="portfolio-card">
                <span class="portfolio-tag">EMBEDDED SYSTEMS</span>
                <h3>Embedded Systems & Microcontroller Programming</h3>
                <p>C programming, motor control, sensor processing,
                hardware-software integration and debugging.</p>
            </div>

            <div class="portfolio-card">
                <span class="portfolio-tag">SOFTWARE ENGINEERING</span>
                <h3>Digital Anesthesia Documentation</h3>
                <p>TypeScript, SVG, data validation,
                JSON export, Vitest and Playwright.</p>
            </div>
        `
    },

    skills: {
        title: 'SKILLS',
        subtitle: 'Technical Expertise',
        content: `
            <div class="portfolio-card">
                <h3>Programming Languages</h3>
                <div class="skill-list">
                    <span>Python</span>
                    <span>C++</span>
                    <span>C</span>
                    <span>MATLAB</span>
                    <span>JavaScript</span>
                    <span>TypeScript</span>
                </div>
            </div>

            <div class="portfolio-card">
                <h3>Robotics & Automation</h3>
                <div class="skill-list">
                    <span>ROS 2</span>
                    <span>MoveIt 2</span>
                    <span>KUKA KRL</span>
                    <span>Franka Emika</span>
                    <span>Gazebo</span>
                    <span>RViz2</span>
                    <span>Motion Planning</span>
                    <span>Robot Control</span>
                </div>
            </div>

            <div class="portfolio-card">
                <h3>Artificial Intelligence & Computer Vision</h3>
                <div class="skill-list">
                    <span>Machine Learning</span>
                    <span>Deep Learning</span>
                    <span>LLMs</span>
                    <span>YOLO</span>
                    <span>U-Net</span>
                    <span>Open3D</span>
                    <span>Point Clouds</span>
                    <span>Computer Vision</span>
                </div>
            </div>

            <div class="portfolio-card">
                <h3>Control & Mechatronics</h3>
                <div class="skill-list">
                    <span>MATLAB</span>
                    <span>Simulink</span>
                    <span>Speedgoat</span>
                    <span>System Identification</span>
                    <span>Real-Time Control</span>
                    <span>Embedded Systems</span>
                    <span>Sensor Integration</span>
                </div>
            </div>

            <div class="portfolio-card">
                <h3>Engineering Tools</h3>
                <div class="skill-list">
                    <span>Ubuntu / Linux</span>
                    <span>Git</span>
                    <span>GitHub</span>
                    <span>VS Code</span>
                    <span>FreeCAD</span>
                    <span>SolidWorks</span>
                    <span>Autodesk Inventor</span>
                </div>
            </div>

            <div class="portfolio-card">
                <h3>Languages</h3>
                <div class="skill-list">
                    <span>German — C2</span>
                    <span>English — B2</span>
                    <span>Turkish — Native</span>
                </div>
            </div>
        `
    },

    connection: {
        title: 'CONNECTION',
        subtitle: 'Let’s Connect',
        content: `
            <div class="connection-card">
                <h3>Ilayda Utkuel</h3>
                <p>Mechanical Engineer | Robotics | AI</p>
                <p>Munich / Augsburg, Germany</p>

                <a href="https://www.linkedin.com/in/ilayda-utkuel/"
                   target="_blank" rel="noopener noreferrer"
                   class="connection-link">
                   LINKEDIN ↗
                </a>

                <a href="https://github.com/IlaydaUtkuel"
                   target="_blank" rel="noopener noreferrer"
                   class="connection-link">
                   GITHUB ↗
                </a>

                <a href="mailto:utkuel.ilayda@gmail.com"
                   class="connection-link">
                   EMAIL ↗
                </a>
            </div>
        `
    }

};


// ========================================
// 14. PORTFOLIO DESIGN
// ========================================

const portfolioStyle = document.createElement('style');

portfolioStyle.textContent = `

    .portfolio-navigation {
        position: fixed;
        z-index: 20;
        bottom: 7%;
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        justify-content: center;
        flex-wrap: wrap;
        gap: 14px;
        width: min(95%, 700px);
    }

    .portfolio-button {
        background: rgba(5, 18, 39, 0.94);
        border: 1px solid #38aaff;
        border-radius: 8px;
        color: white;
        padding: 14px 24px;
        min-width: 135px;
        font-size: 13px;
        font-weight: 700;
        letter-spacing: 1.5px;
        cursor: pointer;
        transition: all 0.3s ease;
        box-shadow: 0 0 12px rgba(56,170,255,0.12);
    }

    .portfolio-button:hover,
    .portfolio-button.active {
        background: #1678c5;
        box-shadow: 0 0 22px rgba(56,170,255,0.5);
        transform: translateY(-3px);
    }

    .portfolio-overlay {
        position: fixed;
        inset: 0;
        z-index: 30;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 20px;
        background: rgba(2, 7, 18, 0.86);
        backdrop-filter: blur(12px);
    }

    .portfolio-overlay.visible {
        display: flex;
    }

    .portfolio-window {
        position: relative;
        width: min(850px, 100%);
        max-height: 82vh;
        overflow-y: auto;
        padding: 38px;
        border: 1px solid #269de8;
        border-radius: 16px;
        background: linear-gradient(
            145deg,
            #101c31,
            #080d18
        );
        box-shadow: 0 0 45px rgba(38,123,255,0.2);
        color: #ffffff;
    }

    .portfolio-window h2 {
        color: #55baff;
        font-size: 30px;
        letter-spacing: 3px;
        margin: 0 0 8px;
    }

    .portfolio-subtitle {
        color: #91a8c5;
        margin-bottom: 30px;
        font-size: 14px;
    }

    .portfolio-close {
        position: absolute;
        top: 17px;
        right: 20px;
        border: none;
        background: transparent;
        color: #ffffff;
        font-size: 28px;
        cursor: pointer;
    }

    .portfolio-card {
        padding: 20px;
        margin-bottom: 15px;
        background: rgba(30, 55, 85, 0.35);
        border: 1px solid rgba(56,170,255,0.2);
        border-radius: 10px;
        transition: border-color 0.3s;
    }

    .portfolio-card:hover {
        border-color: #38aaff;
    }

    .portfolio-card h3 {
        color: #ffffff;
        font-size: 17px;
        margin: 10px 0;
    }

    .portfolio-card p {
        color: #aabbd0;
        line-height: 1.7;
        font-size: 14px;
        margin: 5px 0;
    }

    .portfolio-date,
    .portfolio-tag {
        color: #43b5ff;
        font-size: 11px;
        font-weight: bold;
        letter-spacing: 1.5px;
    }

    .skill-list {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        margin-top: 15px;
    }

    .skill-list span {
        padding: 9px 14px;
        border: 1px solid rgba(56,170,255,0.45);
        border-radius: 6px;
        color: #b9dcff;
        background: rgba(38,123,255,0.1);
        font-size: 12px;
    }

    .connection-card {
        text-align: center;
        padding: 30px 10px;
    }

    .connection-card h3 {
        font-size: 25px;
        color: white;
    }

    .connection-card p {
        color: #aabbd0;
        margin: 12px;
    }

    .connection-link {
        display: block;
        width: min(280px, 100%);
        margin: 15px auto;
        padding: 15px;
        border: 1px solid #38aaff;
        border-radius: 8px;
        color: white;
        text-decoration: none;
        font-weight: bold;
        letter-spacing: 2px;
        transition: all 0.3s;
    }

    .connection-link:hover {
        background: #1678c5;
        box-shadow: 0 0 20px #267bff;
    }

    @media (max-width: 600px) {

        .portfolio-navigation {
            bottom: 3%;
            gap: 8px;
        }

        .portfolio-button {
            min-width: 42%;
            padding: 12px 8px;
            font-size: 11px;
        }

        .portfolio-window {
            padding: 25px 18px;
            max-height: 85vh;
        }

        .portfolio-window h2 {
            font-size: 23px;
        }
    }

`;

document.head.appendChild(portfolioStyle);


// ========================================
// 15. CREATE NAVIGATION
// ========================================

const navigation = document.createElement('nav');

navigation.className = 'portfolio-navigation';

navigation.innerHTML = `

    <button class="portfolio-button" data-section="education">
        EDUCATION
    </button>

    <button class="portfolio-button" data-section="projects">
        PROJECTS
    </button>

    <button class="portfolio-button" data-section="skills">
        SKILLS
    </button>

    <button class="portfolio-button" data-section="connection">
        CONNECTION
    </button>

`;

document.body.appendChild(navigation);


// ========================================
// 16. CREATE CONTENT WINDOW
// ========================================

const overlay = document.createElement('div');

overlay.className = 'portfolio-overlay';

overlay.innerHTML = `

    <div class="portfolio-window">

        <button class="portfolio-close" aria-label="Close">
            &times;
        </button>

        <h2 id="portfolio-title"></h2>

        <p class="portfolio-subtitle" id="portfolio-subtitle"></p>

        <div id="portfolio-content"></div>

    </div>

`;

document.body.appendChild(overlay);


// ========================================
// 17. OPEN SECTIONS
// ========================================

const portfolioTitle = document.getElementById('portfolio-title');

const portfolioSubtitle = document.getElementById('portfolio-subtitle');

const portfolioContent = document.getElementById('portfolio-content');

document.querySelectorAll('.portfolio-button').forEach(button => {

    button.addEventListener('click', () => {

        const section = portfolioSections[button.dataset.section];

        if (!section) return;

        portfolioTitle.textContent = section.title;

        portfolioSubtitle.textContent = section.subtitle;

        portfolioContent.innerHTML = section.content;

        overlay.classList.add('visible');

        document.querySelectorAll('.portfolio-button').forEach(btn => {
            btn.classList.remove('active');
        });

        button.classList.add('active');

    });

});


// ========================================
// 18. CLOSE WINDOW
// ========================================

function closePortfolio() {

    overlay.classList.remove('visible');

    document.querySelectorAll('.portfolio-button').forEach(button => {
        button.classList.remove('active');
    });

}

overlay.querySelector('.portfolio-close').addEventListener(
    'click',
    closePortfolio
);

overlay.addEventListener('click', event => {

    if (event.target === overlay) {
        closePortfolio();
    }

});

window.addEventListener('keydown', event => {

    if (event.key === 'Escape') {
        closePortfolio();
    }

});

console.log('Portfolio navigation initialized successfully.');

