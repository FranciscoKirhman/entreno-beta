// Solo flexiones y solo con ?piloto3d=1. No reemplaza la animación existente.
export function piloto3dHtml(id, buscar = location.search) {
  return id === 'flexiones' && new URLSearchParams(buscar).get('piloto3d') === '1'
    ? '<details id="piloto3d" class="tarjeta"><summary>Explorar flexiones en 3D</summary><div id="piloto3d-contenido"></div></details>' : '';
}
let escuchando = false;
export function enlazarPiloto3d(raiz) {
  if (!escuchando) {
    escuchando = true;
    window.addEventListener('message', e => {
      const frame = document.querySelector('#piloto3d iframe');
      if (e.origin !== location.origin || e.source !== frame?.contentWindow || e.data?.tipo !== 'entreno3dAltura') return;
      const altura = Number(e.data.altura);
      if (Number.isFinite(altura)) frame.style.height = `${Math.max(420, Math.min(1000, altura))}px`;
    });
  }
  const detalle = raiz?.querySelector('#piloto3d'), caja = detalle?.querySelector('#piloto3d-contenido');
  if (!detalle || !caja) return;
  detalle.addEventListener('toggle', () => {
    caja.replaceChildren();
    if (!detalle.open) return;
    const frame = document.createElement('iframe');
    const tema = document.documentElement.dataset.tema || (matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro');
    frame.src = `opengym/index.html?tema=${tema}`; frame.title = 'Explorar flexiones en 3D';
    frame.style.cssText = 'width:100%;height:530px;border:0;display:block;border-radius:14px';
    caja.append(frame);
  });
}
