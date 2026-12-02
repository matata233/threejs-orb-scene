import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { RGBShiftShader } from 'three/examples/jsm/shaders/RGBShiftShader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 10, 30);
new RGBELoader().load('venice_sunset_1k.hdr', function(texture) {
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.rotation = Math.PI;
    // Set it as the visible background sky
    scene.background = texture;
    // reflect the sunset
    scene.environment = texture;

    waterMat.envMap = texture;
});

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
/** @type {THREE.ToneMapping} */
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

// Lighting
// Boost the ambient light so we can see the texture
scene.add(new THREE.AmbientLight(0xffffff, 1.0));

// Move the point light OUTSIDE the orb so it shines on the ripples
const centerLight = new THREE.PointLight(0x00ffff, 50, 100);
centerLight.position.set(10, 10, 10);
scene.add(centerLight);

// Dynamic Mirror Setup
const cubeRenderTarget = new THREE.WebGLCubeRenderTarget(256);
const cubeCamera = new THREE.CubeCamera(0.1, 100, cubeRenderTarget);
scene.add(cubeCamera);

// Central Mirror Orb (Fixed Size)
const mirrorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.9,
    roughness: 0.1,
    envMap: cubeRenderTarget.texture
});
const mainOrb = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 64), mirrorMat);
scene.add(mainOrb);

// Flowing Water Material (For Drones Only)
const waterNormal = new THREE.TextureLoader().load('waternormals.jpg');
waterNormal.wrapS = waterNormal.wrapT = THREE.RepeatWrapping;

const waterMat = new THREE.MeshStandardMaterial({
    color: 0x00ffff,
    emissive: 0x001122,
    normalMap: waterNormal,
    metalness: 1.0,            // Pure metal
    roughness: 0.05,           // Very smooth/shiny
    envMapIntensity: 1.0       // Makes the sunset reflection pop
});

waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    shader.vertexShader = `
        uniform float uTime;
    ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        float ripple = sin(position.x * 0.5 + uTime * 2.0) * cos(position.y * 0.5 + uTime * 2.0) * 0.2;
        vec3 transformed = vec3(position) + (normal * ripple);
        `
    );
    waterMat.userData.shader = shader;
};

// Orbiting Drones
const drones = [];
const numDrones = 5;
for(let i = 0; i < numDrones; i++) {
    const drone = new THREE.Mesh(new THREE.SphereGeometry(5, 32, 32), waterMat);
    scene.add(drone);
    drones.push({ mesh: drone, offset: (i / numDrones) * Math.PI * 2 });
}

// Post-Processing
const renderScene = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.5, 0.4, 1.0);
bloomPass.threshold = 1.0;
bloomPass.strength = 0.1;
bloomPass.radius = 0.5;

const composer = new EffectComposer(renderer);
composer.addPass(renderScene);
composer.addPass(bloomPass);

const rgbShift = new ShaderPass(RGBShiftShader);
rgbShift.uniforms['amount'].value = 0.0; // Start at zero
composer.addPass(rgbShift);

const clock = new THREE.Clock();

// Physics properties
const springStrength = 0.02;
const attractionStrength = 0.12; // Lowered pull
const generalFriction = 0.75; // Less damping
const attractionFriction = 0.25; // More damping

drones.forEach(d => {
    d.velocity = new THREE.Vector3();
    d.targetPos = new THREE.Vector3();
});

let isAttracting = false;
const mouse = new THREE.Vector2();

// Pointer events cover mouse, touch, and pen with one API.
// (iOS only fires mouse events after a tap ends, so press-and-hold never worked with mousedown.)
// Only the primary pointer (first finger / left mouse) controls the pull, so a second finger
// used for pinch-zoom doesn't toggle it.
window.addEventListener('pointerdown', (e) => { if (e.isPrimary) isAttracting = true; });
window.addEventListener('pointerup', (e) => { if (e.isPrimary) isAttracting = false; });
// Fires when the OS takes over the touch (e.g. a notification or gesture) so the orbs don't get stuck
window.addEventListener('pointercancel', (e) => { if (e.isPrimary) isAttracting = false; });

// Track pointer for potential "poke" physics later
window.addEventListener('pointermove', (e) => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
});

// Keep the camera aspect ratio and render size in sync with the window
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
});


function animate() {
    requestAnimationFrame(animate);

    // Seconds since the last frame, capped so a backgrounded tab doesn't make the orbs jump
    const dt = Math.min(clock.getDelta(), 0.1);
    const time = clock.elapsedTime; // getDelta() already advanced this; don't call getElapsedTime() too
    // The physics constants were tuned at 60 fps, so express dt in "60 fps frames":
    // frames = 1.0 at 60 fps, 0.5 at 120 fps, 2.0 at 30 fps
    const frames = dt * 60;
    let absorptionTotal = 0;
    drones.forEach((d, i) => {
        // --- SET TARGET ---
        if (isAttracting) {
            // Target: A slow, loose swirl inside the orb
            const swirlRadius = 2 + (i * 0.2);
            d.targetPos.set(
                Math.cos(time * 3 + d.offset) * swirlRadius,
                Math.sin(time * 4 + d.offset) * 1.5,
                Math.sin(time * 3 + d.offset) * swirlRadius
            );
        } else {
            // Target: Normal lazy orbit
            const orbitSpeed = time * 0.75;
            d.targetPos.set(
                Math.cos(orbitSpeed + d.offset) * 20,
                Math.sin(orbitSpeed * 1.5) * 4,
                Math.sin(orbitSpeed + d.offset) * 25
            );
        }

        // calculate force
        const force = new THREE.Vector3().subVectors(d.targetPos, d.mesh.position);

        const strength = isAttracting ? attractionStrength : springStrength;
        force.multiplyScalar(strength);

        // Frame-rate independent integration: every step is scaled by `frames`
        // Acceleration adds to velocity over time.
        // If only half a frame has passed, the orb should only receive half the push: velocity += force * frames
        d.velocity.addScaledVector(force, frames);

        const currentFriction = isAttracting ? attractionFriction : generalFriction;
        // Friction multiplies velocity every frame
        d.velocity.multiplyScalar(Math.pow(currentFriction, frames));

        //  APPLY POSITION
        //  Distance equals speed multiplied by time. Half a frame means moving half the distance:
        d.mesh.position.addScaledVector(d.velocity, frames);

        // Turn them to look at their destination (more fluid feel)
        const lookTarget = d.mesh.position.clone().add(d.velocity.clone().multiplyScalar(5));
        d.mesh.lookAt(lookTarget);

        // Calculate distance to center (0,0,0)
        const dist = d.mesh.position.length();

        // If the distance is less than 10, start "charging" the big orb
        if (dist < 10) {
            // Normalizes distance: 1.0 when touching orb, 0.0 when at edge
            absorptionTotal += Math.max(0, (10 - dist) / 5);
        }
    });

    const glowBoost = isAttracting ? absorptionTotal * 0.5 : 0;
    mainOrb.scale.setScalar(1 + glowBoost * 0.3); // Orb physically pulses

    // Make Drones "Boil" as they get absorbed
    waterNormal.offset.x -= 0.002 + (glowBoost * 0.05);
    waterNormal.offset.y -= 0.002 + (glowBoost * 0.05);

    rgbShift.uniforms['amount'].value = 0.001 + (absorptionTotal * 0.005);

    if (waterMat.userData.shader) {
        // Make them jiggle
        waterMat.userData.shader.uniforms.uTime.value = time * 5.0;
    }

    // Update mirror reflection BEFORE rendering to screen
    mainOrb.visible = false; // Hide orb temporarily so it doesn't block the camera inside it
    cubeCamera.update(renderer, scene);
    mainOrb.visible = true;

    composer.render();
}

animate();