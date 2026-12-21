'use strict';

// Mascota "Ulu": un búho cuyo cuerpo se va llenando de color (como un vaso)
// según se acerca el descanso. Devuelve SVG como texto para poder reutilizarlo
// en la ventana principal, la bienvenida y el aviso de descanso.
const Buho = (() => {
  const CUERPO = 'M48 62 L40 16 L80 42 Q100 36 120 42 L160 16 L152 62 Q178 92 176 132 Q172 196 100 204 Q28 196 24 132 Q22 92 48 62 Z';
  const ARRIBA = 16;
  const ABAJO = 204;
  const OLA = 'M-200 0 Q-175 -9 -150 0 T-100 0 T-50 0 T0 0 T50 0 T100 0 T150 0 T200 0 T250 0 T300 0 T350 0 T400 0 V260 H-200 Z';
  const FONDO = '#E3F3FA'; // cuerpo "vacío": azul muy claro, para no confundirlo con la pausa (gris)
  let contador = 0;

  // El relleno es azul mientras queda tiempo y en el último tramo pasa a coral
  // por el lila de la app: azul y amarillo mezclados en línea recta dan un verde turbio.
  // Coral y no ámbar: el ámbar es el color del pico y las patas, y se perderían.
  const PARADAS = [[0x5b, 0xb5, 0xd9], [0xa9, 0x8b, 0xdb], [0xef, 0x7f, 0x6a]]; // azul, lila, coral
  const EMPIEZA_CAMBIO = 0.7;

  /** Color del relleno según el progreso 0..1. */
  function color(progreso) {
    const t = Math.min(1, Math.max(0, (progreso - EMPIEZA_CAMBIO) / (1 - EMPIEZA_CAMBIO)));
    const tramo = Math.min(PARADAS.length - 2, Math.floor(t * (PARADAS.length - 1)));
    const local = t * (PARADAS.length - 1) - tramo;
    const [de, a] = [PARADAS[tramo], PARADAS[tramo + 1]];
    return `#${de.map((c, i) => Math.round(c + (a[i] - c) * local).toString(16).padStart(2, '0')).join('')}`;
  }

  function aclarar(hex, cantidad) {
    const n = Number.parseInt(hex.slice(1), 16);
    const mezcla = (c) => Math.round(c + (255 - c) * cantidad);
    return `rgb(${mezcla(n >> 16)}, ${mezcla((n >> 8) & 255)}, ${mezcla(n & 255)})`;
  }

  function relleno({ progreso, rayas, color }) {
    if (rayas) {
      const alto = (ABAJO - ARRIBA) / rayas.length;
      return rayas.map((c, i) =>
        `<rect x="0" y="${ARRIBA + i * alto - 0.5}" width="200" height="${alto + 1}" fill="${c}"/>`).join('');
    }
    if (progreso == null) return '';
    const t = transformNivel(progreso);
    return `
      <g class="nivel" transform="${t}"><g transform="translate(-30 -4)"><path class="ola ola-lenta" d="${OLA}" fill="${aclarar(color, 0.45)}"/></g></g>
      <g class="nivel" transform="${t}"><path class="ola" d="${OLA}" fill="${color}"/></g>`;
  }

  function transformNivel(progreso) {
    const p = Math.min(1, Math.max(0, progreso));
    return `translate(0 ${(ABAJO + 12 - p * (ABAJO - ARRIBA + 18)).toFixed(1)})`;
  }

  /** Cambia el nivel (y si se pide, el color) de un búho ya pintado sin reiniciar sus animaciones. */
  function ponerNivel(contenedor, progreso, nuevoColor) {
    for (const g of contenedor.querySelectorAll('.nivel')) g.setAttribute('transform', transformNivel(progreso));
    if (!nuevoColor) return;
    for (const ola of contenedor.querySelectorAll('.ola')) {
      ola.setAttribute('fill', ola.classList.contains('ola-lenta') ? aclarar(nuevoColor, 0.45) : nuevoColor);
    }
  }

  function ojos(modo) {
    if (modo === 'cerrados') {
      return `
        <circle cx="72" cy="98" r="30" fill="#000" opacity=".05"/>
        <circle cx="128" cy="98" r="30" fill="#000" opacity=".05"/>
        <path d="M54 96 Q72 114 90 96" stroke="#2F3746" stroke-width="6" fill="none" stroke-linecap="round"/>
        <path d="M110 96 Q128 114 146 96" stroke="#2F3746" stroke-width="6" fill="none" stroke-linecap="round"/>`;
    }
    const ojo = (cx) => `
      <g class="ojo">
        <circle cx="${cx}" cy="98" r="30" fill="#000" opacity=".05"/>
        <circle cx="${cx}" cy="98" r="24" fill="#fff"/>
        <g class="pupila">
          <circle cx="${cx + 3}" cy="101" r="11" fill="#2F3746"/>
          <circle cx="${cx + 7}" cy="96" r="3.6" fill="#fff"/>
        </g>
      </g>`;
    return ojo(72) + ojo(128);
  }

  /**
   * @param {object} o
   * @param {number} [o.progreso] 0..1, nivel de llenado
   * @param {string[]} [o.rayas] bandas de color en vez de nivel
   * @param {string} [o.color] color del relleno
   * @param {'abiertos'|'cerrados'|'mirando'} [o.ojos]
   */
  function svg(o = {}) {
    const id = `ulu-${++contador}`;
    const color = o.color ?? '#5BB5D9';
    const modo = o.ojos ?? 'abiertos';
    return `
<svg class="buho ${modo === 'mirando' ? 'mirando' : ''}" viewBox="0 0 200 232" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Ulu, el búho">
  <defs><clipPath id="${id}"><path d="${CUERPO}"/></clipPath></defs>
  <ellipse cx="78" cy="208" rx="15" ry="8" fill="#F2B045"/>
  <ellipse cx="122" cy="208" rx="15" ry="8" fill="#F2B045"/>
  <g clip-path="url(#${id})">
    <rect width="200" height="232" fill="${FONDO}"/>
    ${relleno({ ...o, color })}
    <ellipse cx="22" cy="146" rx="20" ry="42" fill="#000" opacity=".05" transform="rotate(12 22 146)"/>
    <ellipse cx="178" cy="146" rx="20" ry="42" fill="#000" opacity=".05" transform="rotate(-12 178 146)"/>
  </g>
  <g stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" opacity=".55">
    <path d="M84 156 l6 6 l6 -6"/><path d="M104 156 l6 6 l6 -6"/>
    <path d="M74 174 l6 6 l6 -6"/><path d="M94 174 l6 6 l6 -6"/><path d="M114 174 l6 6 l6 -6"/>
  </g>
  ${ojos(modo)}
  <ellipse cx="48" cy="130" rx="11" ry="7" fill="#F7A8B8" opacity=".75"/>
  <ellipse cx="152" cy="130" rx="11" ry="7" fill="#F7A8B8" opacity=".75"/>
  <path d="M91 121 L109 121 L100 136 Z" fill="#F2B045" stroke="#F2B045" stroke-width="4" stroke-linejoin="round"/>
</svg>`;
  }

  // Iconos pequeños que van encima del título, como en la app de referencia.
  const ICONOS = {
    ojo: `<svg viewBox="0 0 64 64"><g stroke="#7DD3F0" stroke-width="4" stroke-linecap="round"><path d="M32 4v8"/><path d="M18 9l4 6"/><path d="M46 9l-4 6"/></g>
      <path d="M4 38 Q32 10 60 38 Q32 66 4 38 Z" fill="#6BBBD8"/><circle cx="32" cy="38" r="11" fill="#fff"/><circle cx="32" cy="38" r="6" fill="#2F3746"/></svg>`,
    gafas: `<svg viewBox="0 0 64 64"><circle cx="17" cy="38" r="13" fill="#A98BDB"/><circle cx="47" cy="38" r="13" fill="#A98BDB"/>
      <circle cx="17" cy="38" r="7" fill="#fff" opacity=".6"/><circle cx="47" cy="38" r="7" fill="#fff" opacity=".6"/>
      <path d="M28 34 Q32 30 36 34" stroke="#A98BDB" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`,
    taza: `<svg viewBox="0 0 64 64"><path d="M30 6 Q36 12 30 18" stroke="#F2B045" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
      <path d="M10 24 H46 V42 Q46 56 28 56 Q10 56 10 42 Z" fill="#F2B045"/><path d="M46 30 Q58 30 56 40 Q54 46 46 46" stroke="#F2B045" stroke-width="5" fill="none"/>
      <rect x="10" y="22" width="36" height="6" rx="3" fill="#FBE3B5"/></svg>`,
    luna: `<svg viewBox="0 0 64 64"><path d="M40 8 A26 26 0 1 0 58 44 A20 20 0 1 1 40 8 Z" fill="#F2C94C"/>
      <circle cx="14" cy="14" r="3" fill="#7DD3F0"/><circle cx="54" cy="16" r="2" fill="#F7A8B8"/></svg>`,
    // No molestar: una pantalla con la luna de "no molestar" dentro.
    noMolestar: `<svg viewBox="0 0 64 64"><rect x="5" y="9" width="54" height="36" rx="7" fill="#5BB5D9"/>
      <rect x="10" y="14" width="44" height="26" rx="4" fill="#E3F3FA"/>
      <path d="M35 18 A10 10 0 1 0 43 33 A8 8 0 1 1 35 18 Z" fill="#A98BDB"/>
      <circle cx="22" cy="21" r="1.8" fill="#F2B045"/><circle cx="18" cy="31" r="1.3" fill="#F7A8B8"/>
      <rect x="28" y="45" width="8" height="7" fill="#5BB5D9"/><rect x="19" y="51" width="26" height="5" rx="2.5" fill="#5BB5D9"/></svg>`,
    // Parpadear: un ojo cerrado, como los de Ulu al acabar el descanso, con sus pestañas.
    parpadeo: `<svg viewBox="0 0 64 64"><g stroke="#7DD3F0" stroke-width="4" stroke-linecap="round"><path d="M32 6v7"/><path d="M17 11l4 6"/><path d="M47 11l-4 6"/></g>
      <path d="M8 30 Q32 52 56 30" stroke="#2F3746" stroke-width="5.5" fill="none" stroke-linecap="round"/>
      <g stroke="#2F3746" stroke-width="4" stroke-linecap="round"><path d="M17 39l-4 6"/><path d="M32 42v7"/><path d="M47 39l4 6"/></g></svg>`,
    // Tu semana: las mismas siete barritas que en la app (azul = hechos, gris = saltados).
    semana: `<svg viewBox="0 0 64 64">${[30, 40, 22, 46, 36, 18, 26].map((alto, i) => {
      const x = 4.5 + i * 8;
      const saltado = i === 2 || i === 5 ? 6 : 0;
      return `<rect x="${x}" y="8" width="7" height="48" rx="3.5" fill="#E3F3FA"/>
      <rect x="${x}" y="${56 - alto}" width="7" height="${alto}" rx="3.5" fill="#5BB5D9"/>${saltado
        ? `<rect x="${x}" y="${56 - alto - saltado - 1}" width="7" height="${saltado}" rx="3.5" fill="#C9CED6"/>` : ''}`;
    }).join('')}</svg>`,
    // Si te vas, cuenta: un reloj que se ha quedado dormido.
    ausente: `<svg viewBox="0 0 64 64"><circle cx="28" cy="36" r="22" fill="#F2B045"/><circle cx="28" cy="36" r="16" fill="#fff"/>
      <path d="M28 26v10l7 5" stroke="#2F3746" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M44 6h10l-10 11h10" stroke="#A98BDB" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M52 22h6l-6 7h6" stroke="#A98BDB" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/></svg>`,
    // Privacidad: un candado con cara de búho.
    candado: `<svg viewBox="0 0 64 64"><path d="M19 28V20a13 13 0 0 1 26 0v8" stroke="#2F6F8C" stroke-width="6" fill="none" stroke-linecap="round"/>
      <rect x="9" y="26" width="46" height="34" rx="10" fill="#5BB5D9"/>
      <circle cx="24" cy="41" r="7.5" fill="#fff"/><circle cx="40" cy="41" r="7.5" fill="#fff"/>
      <circle cx="25" cy="42" r="3.5" fill="#2F3746"/><circle cx="41" cy="42" r="3.5" fill="#2F3746"/>
      <path d="M29 49h6l-3 5z" fill="#F2B045" stroke="#F2B045" stroke-width="2" stroke-linejoin="round"/></svg>`,
  };

  return { svg, ponerNivel, color, icono: (nombre) => ICONOS[nombre] ?? '' };
})();

if (typeof module !== 'undefined') module.exports = Buho; // para los tests en Node
