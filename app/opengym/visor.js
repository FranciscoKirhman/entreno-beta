// Piloto aislado: recursos locales, reproducción explícita y sin acceso a perfiles.
import * as THREE from './vendor/three.module.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { OrbitControls } from './vendor/OrbitControls.js';
const $ = id => document.getElementById(id);
const parametros = new URLSearchParams(location.search);
const oscuro = parametros.get('tema') === 'oscuro' || (!parametros.has('tema') && matchMedia('(prefers-color-scheme: dark)').matches);
document.documentElement.dataset.tema = oscuro ? 'oscuro' : 'claro';
const altura = new ResizeObserver(() => { if (parent !== window) parent.postMessage({ tipo: 'entreno3dAltura', altura: document.body.scrollHeight + 4 }, location.origin); });
altura.observe(document.body);
let renderer, controls, mixer, modelo, duracion = 0, tiempo = 0, anterior = 0, cuadro = 0, reproduciendo = false, visible = true, cerrado = false;
const scene = new THREE.Scene();
scene.background = new THREE.Color(oscuro ? 0x2c2c2e : 0xffffff);
scene.add(new THREE.HemisphereLight(0xffffff, 0x555566, 2));
const luz = new THREE.DirectionalLight(0xffffff, 2.5); luz.position.set(3, 5, 4); scene.add(luz);
const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 100);
let centro, radio;
function dibujar() { if (!cerrado && renderer) renderer.render(scene, camera); }
function detener() {
  reproduciendo = false; cancelAnimationFrame(cuadro); cuadro = 0; anterior = 0;
  if (mixer) $('estado').textContent = 'Movimiento en pausa.';
  $('reproducir').textContent = 'Reproducir'; $('reproducir').setAttribute('aria-pressed', 'false');
}
function avanzar(ahora) {
  cuadro = 0;
  if (!reproduciendo || !visible || document.hidden || cerrado) return;
  if (anterior) tiempo = (tiempo + Math.min((ahora - anterior) / 1000, 0.1) * Number($('velocidad').value)) % duracion;
  anterior = ahora; mixer.setTime(tiempo); $('recorrido').value = String(Math.round(tiempo / duracion * 1000)); dibujar();
  cuadro = requestAnimationFrame(avanzar);
}
function restablecer() {
  camera.position.copy(centro).add(new THREE.Vector3(1.6, 0.9, 2).normalize().multiplyScalar(radio * 3.2));
  controls.target.copy(centro); controls.update(); dibujar();
}
const resize = new ResizeObserver(() => {
  if (!renderer || cerrado) return;
  const { width, height } = $('escena').getBoundingClientRect();
  if (!width || !height) return;
  renderer.setSize(width, height); camera.aspect = width / height; camera.updateProjectionMatrix(); dibujar();
});
const observer = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (!visible) detener(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) detener(); });
function liberar() {
  if (cerrado) return;
  detener(); cerrado = true; resize.disconnect(); observer.disconnect(); altura.disconnect(); controls?.dispose();
  modelo?.traverse(o => { o.geometry?.dispose(); for (const m of (Array.isArray(o.material) ? o.material : o.material ? [o.material] : [])) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); } });
  if (mixer && modelo) { mixer.stopAllAction(); mixer.uncacheRoot(modelo); }
  renderer?.dispose();
}
window.addEventListener('pagehide', liberar, { once: true });
try {
  renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  $('escena').append(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); detener(); $('estado').textContent = 'La vista 3D se detuvo. Cierra y vuelve a abrir para reintentar.'; $('reproducir').disabled = true; });
  controls = new OrbitControls(camera, renderer.domElement); controls.enablePan = false;
  controls.addEventListener('change', dibujar);
  const gltf = await new GLTFLoader().loadAsync('./push_up.glb');
  modelo = gltf.scene;
  if (cerrado) { cerrado = false; liberar(); } else {
    if (!gltf.animations.length) throw new Error('Sin movimiento');
    scene.add(modelo); mixer = new THREE.AnimationMixer(modelo);
    for (const clip of gltf.animations) { mixer.clipAction(clip).play(); duracion = Math.max(duracion, clip.duration); }
    mixer.setTime(0); modelo.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(modelo, true); centro = box.getCenter(new THREE.Vector3()); radio = box.getSize(new THREE.Vector3()).length() / 2;
    controls.minDistance = radio * 1.5; controls.maxDistance = radio * 8; restablecer();
    resize.observe($('escena')); observer.observe($('escena'));
    for (const id of ['reproducir', 'velocidad', 'restablecer', 'recorrido']) $(id).disabled = false;
    $('estado').textContent = 'Lista para explorar. Toca Reproducir para ver el movimiento.';
  }
} catch {
  liberar(); $('estado').textContent = 'No se pudo abrir la vista 3D. Puedes seguir usando la ilustración de la ficha.';
}
$('reproducir').onclick = () => {
  if (reproduciendo) return detener();
  if (!mixer || cerrado || !visible || document.hidden) return;
  reproduciendo = true; anterior = 0; $('estado').textContent = 'Movimiento en reproducción.'; $('reproducir').textContent = 'Pausar'; $('reproducir').setAttribute('aria-pressed', 'true'); cuadro = requestAnimationFrame(avanzar);
};
$('recorrido').oninput = () => { if (!mixer || cerrado) return; detener(); tiempo = Number($('recorrido').value) / 1000 * duracion; mixer.setTime(tiempo); dibujar(); };
$('restablecer').onclick = () => { if (!cerrado) restablecer(); };
