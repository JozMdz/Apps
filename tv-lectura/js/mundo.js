/* «Mi mundo» y el tema de bloques.
 *  - Al terminar cada ronda gana tantos bloques como estrellas (y 3 por cada cuento leído).
 *  - Cada mundo mide 36 x 14 y se ve una parte de 12 x 6: con las flechas (o las de la pantalla)
 *    se recorre, y el mapa chico muestra el mundo entero.
 *  - Pestañas: Naturaleza y Construir (bloques que se ganan jugando) y Casa, Jardín, Cielo y
 *    Animales (cosas para decorar, sin límite).
 *  - Herramientas: poner y quitar, rellenar, deshacer, limpiar todo, noche y día, y hasta 6 mundos
 *    (pradera, desierto, nieve o cielo).
 *  - Papás → Tema: bloques o clásico.
 * Los dibujos de los bloques salen de herramientas/bloques.py; los de las cosas, de Twemoji. */
(function () {
  'use strict';
  var L = window.LEO, $ = L.$, el = L.el, EST = L.EST;
  var W = 36, H = 14;          // tamaño de cada mundo
  var VW = 12, VH = 6;         // lo que se ve a la vez
  var MAX_MUNDOS = 6;

  var BLOQUES = ['pasto', 'tierra', 'piedra', 'tablas', 'tronco', 'hojas', 'arena', 'agua', 'vidrio',
    'ladrillo', 'nieve', 'calabaza', 'oro', 'gema', 'hielo', 'lava', 'obsidiana', 'muro',
    'rojo', 'naranja', 'amarillo', 'verde', 'azul', 'morado', 'rosa', 'negro'];
  // Qué tan seguido sale cada bloque de premio; oro y gema solo con 5 estrellas.
  var PESOS = { pasto: 3, tierra: 4, piedra: 4, tablas: 4, tronco: 3, hojas: 3, arena: 3, agua: 2, vidrio: 2,
    ladrillo: 2, nieve: 2, calabaza: 1, oro: 1, gema: 1, hielo: 2, lava: 1, obsidiana: 1, muro: 2,
    rojo: 2, naranja: 2, amarillo: 2, verde: 2, azul: 2, morado: 2, rosa: 2, negro: 2 };
  // Cosas para decorar (no se gastan): clave → dibujo de img/
  var COSAS = {
    puerta: 'm_puerta', ventana: 'i_window', cama: 'cama', sofa: 'sofa', silla: 'm_silla', tele: 'm_tele',
    cuadro: 'm_cuadro', osito: 'm_osito', foco: 'foco', reloj: 'reloj', escalera: 'm_escalera',
    regalo: 'regalo', cofre: 'm_cofre', planta: 'm_planta',
    flor: 'flor', rosa: 'rosa', girasol: 'i_garden', arbol: 'arbol', pino: 'pino', nopal: 'nopal',
    hongo: 'm_hongo', fuego: 'm_fuego', tienda: 'm_tienda', vela: 'i_candle', farol: 'i_lantern',
    pelota: 'pelota', auto: 'm_auto',
    sol: 'sol', luna: 'luna', nube: 'nube', estrella: 'estrella', arcoiris: 'm_arcoiris', globo: 'globo',
    cohete: 'cohete', avion: 'm_avion',
    gato: 'gato', perro: 'perro', vaca: 'vaca', cerdo: 'cerdo', gallina: 'gallina', pato: 'pato',
    conejo: 'conejo', caballo: 'caballo', oveja: 'oveja', oso: 'oso', pez: 'pez', mariposa: 'mariposa',
    unicornio: 'unicornio', dino: 'dino'
  };
  function cosas(lista) { return lista.map(function (k) { return 'c:' + k; }); }
  var PESTANAS = [
    { n: 'Naturaleza', ico: 'b_pasto', c: ['pasto', 'tierra', 'piedra', 'arena', 'nieve', 'hielo', 'agua', 'lava', 'hojas', 'tronco', 'calabaza', 'obsidiana'] },
    { n: 'Construir', ico: 'b_tablas', c: ['tablas', 'ladrillo', 'muro', 'vidrio', 'oro', 'gema', 'rojo', 'naranja', 'amarillo', 'verde', 'azul', 'morado', 'rosa', 'negro'] },
    { n: 'Casa', ico: 'cama', c: cosas(['puerta', 'ventana', 'cama', 'sofa', 'silla', 'tele', 'cuadro', 'osito', 'foco', 'reloj', 'escalera', 'regalo', 'cofre', 'planta']) },
    { n: 'Jardín', ico: 'flor', c: cosas(['flor', 'rosa', 'girasol', 'arbol', 'pino', 'nopal', 'hongo', 'fuego', 'tienda', 'vela', 'farol', 'pelota', 'auto']) },
    { n: 'Cielo', ico: 'sol', c: cosas(['sol', 'luna', 'nube', 'estrella', 'arcoiris', 'globo', 'cohete', 'avion']) },
    { n: 'Animales', ico: 'gato', c: cosas(['gato', 'perro', 'vaca', 'cerdo', 'gallina', 'pato', 'conejo', 'caballo', 'oveja', 'oso', 'pez', 'mariposa', 'unicornio', 'dino']) }
  ];
  var TEMAS = {
    pradera: { n: 'Pradera', ico: 'b_pasto', arriba: 'pasto', abajo: 'tierra' },
    desierto: { n: 'Desierto', ico: 'b_arena', arriba: 'arena', abajo: 'arena' },
    nieve: { n: 'Nieve', ico: 'b_nieve', arriba: 'nieve', abajo: 'tierra' },
    cielo: { n: 'Cielo', ico: 'nube', arriba: '', abajo: '' }
  };
  // Color de cada bloque en el mapa chico.
  var COLOR = { pasto: '#5fb043', tierra: '#8a5a3b', piedra: '#8e8e8e', tablas: '#c08a52', tronco: '#6b4a2b',
    hojas: '#3f8f35', arena: '#e9d9a1', agua: '#3d7be0', vidrio: '#d4f1fb', ladrillo: '#b04a3c', nieve: '#f5f9fc',
    calabaza: '#e88a1a', oro: '#f5c518', gema: '#3fd0d4', hielo: '#a8dcf5', lava: '#e8560c', obsidiana: '#1f1a2b',
    muro: '#9a9a9a', rojo: '#d63a3a', naranja: '#f08a24', amarillo: '#f2cf2e', verde: '#4caf50', azul: '#2f6fd6',
    morado: '#8e44ad', rosa: '#f07ab0', negro: '#2b2b2b' };

  function esCosa(t) { return !!t && t.charAt(0) === 'c' && t.charAt(1) === ':'; }
  function dibujo(t) { return esCosa(t) ? 'img/' + COSAS[t.slice(2)] + '.svg' : 'img/b_' + t + '.svg'; }
  function imagen(k, clase) {
    var i = el('img', clase || '');
    i.src = 'img/' + k + '.svg';
    i.alt = '';
    return i;
  }

  /* ---------- Mundos guardados ---------- */
  function terreno(tema, i) {
    var T = TEMAS[tema] || TEMAS.pradera, y = Math.floor(i / W);
    return y === H - 2 ? T.arriba : y === H - 1 ? T.abajo : '';
  }
  function mundoNuevo(tema, nombre) {
    var c = [];
    for (var i = 0; i < W * H; i++) c.push(terreno(tema, i));
    return { n: nombre, tema: tema, noche: false, c: c, cx: 0, cy: H - VH };
  }
  if (!EST.inv) EST.inv = { tierra: 6, piedra: 6, tablas: 6, tronco: 4, hojas: 4, vidrio: 3, ladrillo: 3 };
  if (!EST.elegido) EST.elegido = 'tablas';
  if (!EST.mundos || !EST.mundos.length) {
    var primero = mundoNuevo('pradera', 'Mundo 1');
    // El mundo de antes (10 x 6) se pasa al nuevo tal cual, parado sobre el suelo.
    if (EST.mundo && EST.mundo.length === 60) {
      for (var yy = 0; yy < 6; yy++) {
        for (var xx = 0; xx < 10; xx++) {
          var t = EST.mundo[yy * 10 + xx];
          if (yy === 5 || t) primero.c[(H - 7 + yy) * W + 1 + xx] = t;
        }
      }
    }
    EST.mundos = [primero];
    EST.mundoActual = 0;
    delete EST.mundo;
    // De regalo, unos cuantos de cada bloque nuevo para probarlos.
    ['hielo', 'lava', 'obsidiana', 'muro', 'rojo', 'naranja', 'amarillo', 'verde', 'azul', 'morado', 'rosa', 'negro']
      .forEach(function (k) { EST.inv[k] = (EST.inv[k] || 0) + 4; });
    L.guardar();
  }
  function mundo() { return EST.mundos[EST.mundoActual] || EST.mundos[0]; }

  /* ---------- Tema ---------- */
  function aplicarTema() {
    var bloques = EST.tema !== 'clasico';
    document.documentElement.className = bloques ? 'tema-bloques' : '';
    if (window.SON && SON.estilo) SON.estilo(bloques ? '8bit' : 'suave');
  }
  aplicarTema();
  var etiquetasAntes = L.etiquetasPapas;
  L.etiquetasPapas = function () {
    if (etiquetasAntes) etiquetasAntes();
    $('aj-tema').textContent = 'Tema: ' + (EST.tema === 'clasico' ? 'clásico' : 'bloques');
  };
  L.prepararFoco($('aj-tema'), function () {
    EST.tema = EST.tema === 'clasico' ? 'bloques' : 'clasico';
    L.guardar();
    aplicarTema();
    L.etiquetasPapas();
  });

  /* ---------- Premios ---------- */
  function sorteo(estrellas) {
    var lista = BLOQUES.filter(function (t) { return estrellas >= 5 || (t !== 'oro' && t !== 'gema'); });
    var total = lista.reduce(function (s, t) { return s + PESOS[t]; }, 0);
    var x = Math.random() * total;
    for (var i = 0; i < lista.length; i++) { x -= PESOS[lista[i]]; if (x < 0) return lista[i]; }
    return lista[0];
  }
  /* Da n bloques (de un tipo al azar) y devuelve el tipo. */
  L.darBloques = function (n, estrellas) {
    var tipo = sorteo(estrellas || n);
    EST.inv[tipo] = (EST.inv[tipo] || 0) + n;
    L.guardar();
    pintarInventario();
    return tipo;
  };
  /* Lo llama app.js al terminar una ronda: muestra los bloques ganados en la pantalla final. */
  L.premio = function (estrellas, caja, voz) {
    if (estrellas < 1) return;
    var tipo = L.darBloques(estrellas, estrellas);
    var c = el('div', 'premio-bloques');
    c.appendChild(imagen('b_' + tipo));
    c.appendChild(el('b', '', '+' + estrellas));
    caja.appendChild(c);
    voz.push('f_bloques');
  };

  /* ---------- Pantalla del mundo ---------- */
  var p = L.pantallaNueva('mundo', 'Mi mundo');
  p.raiz.setAttribute('data-cel', 'mundo');
  var fila = el('div', 'mundo-fila');
  var rejilla = el('div', 'mundo-rejilla');
  var panel = el('div', 'mundo-panel');
  var barraPestanas = el('div', 'mundo-pestanas');
  var inventario = el('div', 'mundo-inventario');
  fila.appendChild(rejilla);
  fila.appendChild(panel);
  p.cuerpo.appendChild(fila);
  p.cuerpo.appendChild(barraPestanas);
  p.cuerpo.appendChild(inventario);
  L.MUSICA.mundo = 'alegre';

  // Mapa chico: el mundo entero, con un recuadro donde está la vista.
  var mapa = document.createElement('canvas');
  mapa.width = W * 12;
  mapa.height = H * 12;
  mapa.className = 'mundo-mapa';
  panel.appendChild(mapa);
  var cajaHerr = el('div', 'mundo-herramientas');
  panel.appendChild(cajaHerr);

  var modo = 'mano';            // 'mano' (poner y quitar) o 'rellenar'
  var historial = [];           // para deshacer
  var pestana = 0;
  var celdas = [], ranuras = [];

  function herramienta(texto, ico, clase, accion) {
    var b = el('button', 'herramienta' + (clase ? ' ' + clase : ''));
    if (ico) b.appendChild(imagen(ico, 'ico'));
    b.texto = el('span', '', texto);
    b.appendChild(b.texto);
    L.prepararFoco(b, accion);
    cajaHerr.appendChild(b);
    return b;
  }
  var bMano = herramienta('Poner y quitar', 'b_pico', '', function () { ponerModo('mano'); });
  var bRellenar = herramienta('Rellenar', 'i_bucket', '', function () { ponerModo('rellenar'); L.hablar(['f_rellenar']); });
  var bDeshacer = herramienta('Deshacer', null, '', deshacer);
  var bLimpiar = herramienta('Limpiar todo', null, '', limpiar);
  var bNoche = herramienta('Noche', 'luna', '', function () {
    mundo().noche = !mundo().noche;
    L.guardar();
    pintarVista();
    pintarMapa();
  });
  herramienta('Mundos', 'b_pasto', '', abrirMundos);
  [['◀', -3, 0], ['▲', 0, -2], ['▼', 0, 2], ['▶', 3, 0]].forEach(function (f) {
    herramienta(f[0], null, 'flecha', function () { moverVista(f[1], f[2]); });
  });
  function ponerModo(m) {
    modo = m;
    bMano.classList.toggle('elegida', m === 'mano');
    bRellenar.classList.toggle('elegida', m === 'rellenar');
  }

  // Celdas visibles: la celda k de la pantalla es el cuadro (vista.x + k % VW, vista.y + k / VW) del mundo.
  function indice(k) {
    var m = mundo();
    return (m.cy + Math.floor(k / VW)) * W + m.cx + k % VW;
  }
  for (var k = 0; k < VW * VH; k++) {
    (function (k) {
      var c = el('button', 'celda');
      c.sinSonido = true;
      L.prepararFoco(c, function () { tocar(k); });
      rejilla.appendChild(c);
      celdas.push(c);
    })(k);
  }
  function pintarVista() {
    var m = mundo();
    celdas.forEach(function (c, k) {
      var t = m.c[indice(k)];
      c.className = 'celda foco' + (t ? (esCosa(t) ? ' cosa' : ' llena') : '') + (c === L.enfocado() ? ' enfocado' : '');
      c.style.backgroundImage = t ? 'url(' + dibujo(t) + ')' : '';
      c.setAttribute('data-bloque', t ? dibujo(t) : '');   // para dibujarla igual en el celular
    });
    rejilla.className = 'mundo-rejilla ' + m.tema + (m.noche ? ' noche' : '') +
      (esCosa(EST.elegido) || (EST.inv[EST.elegido] || 0) > 0 ? '' : ' agotado');
    bNoche.texto.textContent = m.noche ? 'Día' : 'Noche';
    bNoche.firstChild.src = 'img/' + (m.noche ? 'sol' : 'luna') + '.svg';
    p.titulo.textContent = m.n;
  }
  function dibujarMapa(lienzo, m, escala, conVista) {
    var g = lienzo.getContext && lienzo.getContext('2d');
    if (!g) return;
    g.fillStyle = m.noche ? '#14234a' : (m.tema === 'desierto' ? '#f6d48b' : '#8ec9f5');
    g.fillRect(0, 0, W * escala, H * escala);
    for (var i = 0; i < W * H; i++) {
      var t = m.c[i];
      if (!t) continue;
      g.fillStyle = esCosa(t) ? '#ffffff' : COLOR[t] || '#777';
      if (esCosa(t)) g.fillRect((i % W) * escala + escala / 4, Math.floor(i / W) * escala + escala / 4, escala / 2, escala / 2);
      else g.fillRect((i % W) * escala, Math.floor(i / W) * escala, escala, escala);
    }
    if (conVista) {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 3;
      g.strokeRect(m.cx * escala + 1.5, m.cy * escala + 1.5, VW * escala - 3, VH * escala - 3);
    }
  }
  function pintarMapa() { dibujarMapa(mapa, mundo(), 12, true); }
  function moverVista(dx, dy) {
    var m = mundo();
    var x = Math.max(0, Math.min(W - VW, m.cx + dx)), y = Math.max(0, Math.min(H - VH, m.cy + dy));
    if (x === m.cx && y === m.cy) { if (window.SON) SON.efecto.golpe(); return false; }
    m.cx = x;
    m.cy = y;
    pintarVista();
    pintarMapa();
    return true;
  }
  // Con las flechas del control: al llegar a la orilla de la vista, el mundo se recorre.
  L.TECLAS.mundo = function (k) {
    var e = L.enfocado(), i = celdas.indexOf(e);
    if (i < 0) return false;
    var cx = i % VW, cy = Math.floor(i / VW), m = mundo();
    if (k === 37 && cx === 0 && m.cx > 0) return moverVista(-1, 0);
    if (k === 39 && cx === VW - 1 && m.cx < W - VW) return moverVista(1, 0);
    if (k === 38 && cy === 0 && m.cy > 0) return moverVista(0, -1);
    if (k === 40 && cy === VH - 1 && m.cy < H - VH) return moverVista(0, 1);
    return false;
  };

  /* ---------- Pestañas e inventario ---------- */
  var botonesPestana = PESTANAS.map(function (t, i) {
    var b = el('button', 'pestana');
    b.appendChild(imagen(t.ico));
    b.appendChild(el('span', '', t.n));
    L.prepararFoco(b, function () { pestana = i; armarInventario(); });
    barraPestanas.appendChild(b);
    return b;
  });
  function armarInventario() {
    botonesPestana.forEach(function (b, i) { b.classList.toggle('elegida', i === pestana); });
    inventario.innerHTML = '';
    ranuras = PESTANAS[pestana].c.map(function (t) {
      var r = el('button', 'ranura');
      r.sinSonido = true;
      r.tipo = t;
      var im = el('img');
      im.src = dibujo(t);
      r.appendChild(im);
      r.appendChild(el('b', '', ''));
      L.prepararFoco(r, function () {
        EST.elegido = t;
        L.guardar();
        if (window.SON) SON.efecto.mover();
        pintarInventario();
        pintarVista();
      });
      inventario.appendChild(r);
      return r;
    });
    pintarInventario();
  }
  function pintarInventario() {
    ranuras.forEach(function (r) {
      var cosa = esCosa(r.tipo), n = EST.inv[r.tipo] || 0;
      r.lastChild.textContent = cosa ? '' : n;
      r.classList.toggle('vacia', !cosa && n === 0);
      r.classList.toggle('elegida', r.tipo === EST.elegido);
    });
    // Dirección completa: si fuera relativa, el CSS la buscaría dentro de css/.
    var base = location.href.replace(/[?#].*$/, '').replace(/[^\/]*$/, '');
    rejilla.style.setProperty('--fantasma', 'url("' + base + dibujo(EST.elegido) + '")');
  }

  /* ---------- Poner, quitar, rellenar, deshacer y limpiar ---------- */
  // Aplica cambios [[cuadro, antes, después], …] y ajustes al inventario, y los guarda para deshacer.
  function cambiar(cambios, inv) {
    var m = mundo();
    cambios.forEach(function (c) { m.c[c[0]] = c[2]; });
    for (var t in inv) EST.inv[t] = (EST.inv[t] || 0) + inv[t];
    historial.push({ cambios: cambios, inv: inv });
    if (historial.length > 40) historial.shift();
    L.guardar();
    pintarVista();
    pintarMapa();
    pintarInventario();
  }
  function sinBloques(c) {
    if (window.SON) SON.efecto.mal();
    if (c) {
      c.classList.remove('golpe');
      void c.offsetWidth;
      c.classList.add('golpe');
    }
    L.hablar(['f_sinbloques']);
  }
  function tocar(k) {
    var i = indice(k), m = mundo(), t = m.c[i], e = EST.elegido, inv = {};
    if (modo === 'rellenar' && !t && !esCosa(e)) { rellenar(i, celdas[k]); return; }
    if (t) {                                          // ya hay algo: se quita
      if (!esCosa(t)) inv[t] = 1;
      migas(celdas[k], t);
      cambiar([[i, t, '']], inv);
      if (window.SON) SON.efecto.romper();
    } else if (esCosa(e) || (EST.inv[e] || 0) > 0) { // se pone lo elegido
      if (!esCosa(e)) inv[e] = -1;
      cambiar([[i, '', e]], inv);
      if (window.SON) SON.efecto.poner();
    } else sinBloques(celdas[k]);
  }
  // Llena el espacio vacío conectado (hasta donde alcancen los bloques).
  function rellenar(inicio, c) {
    var b = EST.elegido, quedan = EST.inv[b] || 0, m = mundo();
    if (!quedan) { sinBloques(c); return; }
    var visto = {}, cola = [inicio], cambios = [];
    visto[inicio] = true;
    while (cola.length && cambios.length < quedan) {
      var i = cola.shift(), x = i % W, y = Math.floor(i / W);
      cambios.push([i, '', b]);
      [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1].forEach(function (j) {
        if (j >= 0 && !visto[j] && !m.c[j]) { visto[j] = true; cola.push(j); }
      });
    }
    var inv = {};
    inv[b] = -cambios.length;
    cambiar(cambios, inv);
    if (window.SON) { SON.efecto.poner(); SON.efecto.bien(); }
  }
  function deshacer() {
    var h = historial.pop(), m = mundo();
    if (!h) { if (window.SON) SON.efecto.mal(); return; }
    h.cambios.forEach(function (c) { m.c[c[0]] = c[1]; });
    for (var t in h.inv) EST.inv[t] = (EST.inv[t] || 0) - h.inv[t];
    L.guardar();
    pintarVista();
    pintarMapa();
    pintarInventario();
    if (window.SON) SON.efecto.voltear();
  }
  // Limpiar todo: hay que pulsarlo dos veces (y se puede deshacer). Los bloques regresan al inventario.
  var limpiarDesde = 0, limpiarTimer = null;
  function limpiar() {
    if (Date.now() - limpiarDesde > 5000) {
      limpiarDesde = Date.now();
      bLimpiar.texto.textContent = '¿Seguro? OK otra vez';
      bLimpiar.classList.add('peligro');
      L.hablar(['f_limpiar']);
      clearTimeout(limpiarTimer);
      limpiarTimer = setTimeout(etiquetaLimpiar, 5000);
      return;
    }
    etiquetaLimpiar();
    var m = mundo(), cambios = [], inv = {};
    for (var i = 0; i < W * H; i++) {
      var antes = m.c[i], despues = terreno(m.tema, i);
      if (antes === despues) continue;
      cambios.push([i, antes, despues]);
      if (antes && !esCosa(antes)) inv[antes] = (inv[antes] || 0) + 1;
    }
    cambiar(cambios, inv);
    if (window.SON) SON.efecto.golpe();
    L.lluvia(30);
    L.hablar(['f_limpio']);
  }
  function etiquetaLimpiar() {
    limpiarDesde = 0;
    bLimpiar.texto.textContent = 'Limpiar todo';
    bLimpiar.classList.remove('peligro');
  }
  function migas(celda, tipo) {
    var m = el('div', 'migas');
    m.style.left = celda.offsetLeft + 'px';
    m.style.top = celda.offsetTop + 'px';
    var piezas = [];
    for (var k = 0; k < 6; k++) {
      var i = el('i');
      i.style.backgroundImage = 'url(' + dibujo(tipo) + ')';
      i.style.backgroundPosition = (k * 20) + '% ' + (k * 13 % 100) + '%';
      m.appendChild(i);
      piezas.push(i);
    }
    rejilla.appendChild(m);
    setTimeout(function () {
      piezas.forEach(function (i, k) {
        var a = k / piezas.length * Math.PI * 2;
        i.style.transform = 'translate(' + Math.round(Math.cos(a) * 80) + 'px,' + Math.round(Math.sin(a) * 80 + 40) + 'px)';
        i.style.opacity = '0';
      });
    }, 20);
    setTimeout(function () { if (m.parentNode) m.parentNode.removeChild(m); }, 600);
  }

  L.ATRAS.mundo = function () { L.irInicio(); };
  function abrir(sinVoz) {
    historial = [];
    etiquetaLimpiar();
    ponerModo('mano');
    // La pestaña donde está lo que tiene elegido.
    PESTANAS.forEach(function (t, i) { if (t.c.indexOf(EST.elegido) >= 0) pestana = i; });
    armarInventario();
    pintarVista();
    pintarMapa();
    L.mostrar('mundo', celdas[VW * (VH - 2)]);
    pintarVista();
    if (!sinVoz) L.hablar(['f_mundo']);
  }
  L.abrirMundo = abrir;
  L.prepararFoco($('ir-mundo'), function () { abrir(); });

  /* ---------- Mis mundos (hasta 6) ---------- */
  var pm = L.pantallaNueva('mundos', 'Mis mundos');
  var listaMundos = el('div', 'mundos-lista');
  var tituloNuevo = el('div', 'conf-titulo', 'Hacer un mundo nuevo:');
  var filaNuevos = el('div', 'conf-fila');
  var bBorrar = el('button', 'boton-chico', 'Borrar un mundo');
  pm.cuerpo.appendChild(listaMundos);
  pm.cuerpo.appendChild(tituloNuevo);
  pm.cuerpo.appendChild(filaNuevos);
  pm.cuerpo.appendChild(bBorrar);
  var borrando = false, porBorrar = -1;
  Object.keys(TEMAS).forEach(function (tema) {
    var b = el('button', 'conf-boton');
    b.appendChild(imagen(TEMAS[tema].ico, 'ico'));
    b.appendChild(el('span', '', TEMAS[tema].n));
    L.prepararFoco(b, function () {
      if (EST.mundos.length >= MAX_MUNDOS) return;
      var usados = EST.mundos.map(function (m) { return parseInt(m.n.replace(/\D/g, ''), 10) || 0; });
      EST.mundos.push(mundoNuevo(tema, 'Mundo ' + (Math.max.apply(null, usados.concat([0])) + 1)));
      EST.mundoActual = EST.mundos.length - 1;
      L.guardar();
      abrir();
    });
    filaNuevos.appendChild(b);
  });
  L.prepararFoco(bBorrar, function () {
    borrando = !borrando;
    porBorrar = -1;
    pintarMundos();
  });
  function pintarMundos() {
    listaMundos.innerHTML = '';
    EST.mundos.forEach(function (m, i) {
      var b = el('button', 'tarjeta-mundo' + (i === EST.mundoActual ? ' actual' : '') + (i === porBorrar ? ' peligro' : ''));
      var cv = document.createElement('canvas');
      cv.width = W * 6;
      cv.height = H * 6;
      dibujarMapa(cv, m, 6, false);
      b.appendChild(cv);
      b.appendChild(el('b', '', i === porBorrar ? '¿Borrar? OK otra vez' : m.n));
      L.prepararFoco(b, function () {
        if (!borrando) { EST.mundoActual = i; L.guardar(); abrir(true); return; }
        if (porBorrar !== i) { porBorrar = i; L.hablar(['f_borrarmundo']); pintarMundos(); L.enfocar(listaMundos.children[i], true); return; }
        // Borrar: si es el único, queda uno nuevo vacío.
        EST.mundos.splice(i, 1);
        if (!EST.mundos.length) EST.mundos.push(mundoNuevo('pradera', 'Mundo 1'));
        EST.mundoActual = Math.min(EST.mundoActual, EST.mundos.length - 1);
        borrando = false;
        porBorrar = -1;
        L.guardar();
        if (window.SON) SON.efecto.romper();
        pintarMundos();
        L.enfocar(listaMundos.firstChild, true);
      });
      listaMundos.appendChild(b);
    });
    var lleno = EST.mundos.length >= MAX_MUNDOS;
    tituloNuevo.textContent = lleno ? 'Ya tienes 6 mundos (borra uno para hacer otro)' : 'Hacer un mundo nuevo:';
    filaNuevos.style.display = lleno ? 'none' : '';
    bBorrar.textContent = borrando ? 'Elige el mundo que quieres borrar (o pulsa aquí para no borrar)' : 'Borrar un mundo';
    bBorrar.classList.toggle('peligro', borrando);
  }
  function abrirMundos() {
    borrando = false;
    porBorrar = -1;
    pintarMundos();
    L.mostrar('mundos', listaMundos.children[EST.mundoActual] || listaMundos.firstChild);
    L.hablar(['f_mundos']);
  }
  L.ATRAS.mundos = function () { abrir(true); };
})();
