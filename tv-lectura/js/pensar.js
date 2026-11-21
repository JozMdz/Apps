/* «Pensar»: juegos de lógica y atención. Todos se pueden jugar de 1 a 3 (ver js/jugadores.js).
 *  - Memorama: de 6 a 16 parejas, de dibujos, letras (A con a), números (3 con tres cosas) o inglés.
 *  - Sopa de letras: palabras escondidas; se elige la primera letra y luego la última.
 *  - Laberinto: llevar al ratón hasta el queso con las flechas.
 *  - Sudoku de dibujos: en cada fila y columna va un dibujo de cada uno.
 *  - ¿Cuál no va?: el que no es del mismo grupo (animales, comida, cosas, letras, números).
 *  - Sombras: ¿de quién es esta sombra?
 * Escrito en ES5 para las TV LG. */
(function () {
  'use strict';
  var L = window.LEO, $ = L.$, el = L.el, azar = L.azar, mezclar = L.mezclar, contiene = L.contiene;
  var P = L.P, Q = L.PREGUNTAS, EST = L.EST, txt = L.txt, J = L.J;

  function imagen(k, clase) {
    var i = el('img', clase || '');
    i.src = 'img/' + k + '.svg';
    i.alt = '';
    return i;
  }
  function entre(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function sinTilde(t) {
    return t.replace(/á/g, 'a').replace(/é/g, 'e').replace(/í/g, 'i').replace(/ó/g, 'o').replace(/[úü]/g, 'u');
  }
  var GRUPOS = { a: [], c: [], o: [] };
  P.forEach(function (w) { if (GRUPOS[w.g]) GRUPOS[w.g].push(w); });
  var CORTAS = P.filter(function (w) { return w.s.length <= 3; });

  /* Fin de un juego de tablero (Memorama, Sopa) con un solo jugador: estrellas y bloques. */
  function finSolo(estrellas, mensaje, otraVez) {
    $('fin-titulo').textContent = '¡Terminaste!';
    var cont = $('fin-estrellas');
    cont.innerHTML = '';
    for (var i = 0; i < 5; i++) {
      var s = el('img', i < estrellas ? '' : 'apagada');
      s.src = 'img/_estrella.svg';
      s.style.animationDelay = (0.15 * i) + 's';
      cont.appendChild(s);
    }
    var premio = $('fin-premio');
    premio.innerHTML = '';
    var voz = ['f_fin'];
    if (estrellas >= 3) L.lluvia();
    if (L.premio) L.premio(estrellas, premio, voz);
    L.guardar();
    $('fin-mensaje').textContent = mensaje;
    $('otra-vez').alElegir = otraVez;
    L.mostrar('fin', $('otra-vez'));
    L.hablar(voz);
  }
  // Al fallar en un juego de tablero con varios jugadores: le toca al siguiente.
  function pasarTurno() {
    if (!J.multi()) return;
    J.siguiente();
    L.hablar([J.vozTurno()]);
  }

  /* ================= MEMORAMA ================= */
  if (!EST.memo) EST.memo = { p: 8, t: 'dibujos' };
  var TAMANOS = [[6, 4, 210], [8, 4, 190], [12, 6, 190], [16, 8, 168]];   // parejas, columnas, tamaño
  var TIPOS_MEMO = [['dibujos', 'Dibujos'], ['letras', 'Letras'], ['numeros', 'Números'], ['ingles', 'Inglés']];
  var LETRAS_MEMO = 'abdefghijlmnoprstuvz'.split('');
  var EN = P.filter(function (w) { return w.en && w.g; });

  var conf = L.pantallaNueva('memo-config', 'Memorama');
  conf.cuerpo.appendChild(el('div', 'conf-titulo', '¿Qué tan grande?'));
  var filaT = el('div', 'conf-fila');
  conf.cuerpo.appendChild(filaT);
  conf.cuerpo.appendChild(el('div', 'conf-titulo', '¿De qué?'));
  var filaK = el('div', 'conf-fila');
  conf.cuerpo.appendChild(filaK);
  var jugar = el('button', 'boton-grande', '¡A jugar!');
  conf.cuerpo.appendChild(jugar);
  var botonesT = TAMANOS.map(function (t) {
    var b = el('button', 'conf-boton');
    b.appendChild(el('b', '', t[0]));
    b.appendChild(el('span', '', ' parejas'));
    L.prepararFoco(b, function () { EST.memo.p = t[0]; L.guardar(); pintarConf(); });
    filaT.appendChild(b);
    return b;
  });
  var botonesK = TIPOS_MEMO.map(function (t) {
    var b = el('button', 'conf-boton');
    var ejemplo = t[0] === 'dibujos' ? imagen('gato', 'ico') : el('b', '', t[0] === 'letras' ? 'A a' : t[0] === 'numeros' ? '3' : 'cat');
    b.appendChild(ejemplo);
    b.appendChild(el('span', '', ' ' + t[1]));
    L.prepararFoco(b, function () { EST.memo.t = t[0]; L.guardar(); pintarConf(); });
    filaK.appendChild(b);
    return b;
  });
  function pintarConf() {
    botonesT.forEach(function (b, i) { b.classList.toggle('elegida', TAMANOS[i][0] === EST.memo.p); });
    botonesK.forEach(function (b, i) { b.classList.toggle('elegida', TIPOS_MEMO[i][0] === EST.memo.t); });
  }
  L.prepararFoco(jugar, function () { nuevaMemo(); });
  L.ATRAS['memo-config'] = function () { L.abrirMenu('pensar'); };

  var tab = L.pantallaNueva('memorama', 'Memorama');
  var mesa = el('div', 'tablero-memo');
  tab.cuerpo.appendChild(mesa);
  L.ATRAS.memorama = function () { L.mostrar('memo-config', jugar); pintarConf(); };
  L.MUSICA.memorama = 'tranquila';

  // Cada pareja: dos caras (pueden ser distintas: «A» y «a», «3» y tres manzanas, dibujo y palabra).
  function parejas(tipo, n) {
    if (tipo === 'letras') {
      return mezclar(LETRAS_MEMO).slice(0, n).map(function (l) {
        return { caras: [{ t: l.toUpperCase() }, { t: l }], voz: 'n_' + L.clave(l) };
      });
    }
    if (tipo === 'numeros') {
      var cosa = azar(['manzana', 'pelota', 'estrella', 'pato', 'fresa']);
      return mezclar([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]).slice(0, n).map(function (k) {
        return { caras: [{ t: String(k) }, { cuantos: k, img: cosa }], voz: 'm_' + k };
      });
    }
    if (tipo === 'ingles') {
      return mezclar(EN).slice(0, n).map(function (w) {
        return { caras: [{ img: w.k }, { t: w.en, ingles: true }], voz: 'e_' + w.k };
      });
    }
    return mezclar(P).slice(0, n).map(function (w) {
      return { caras: [{ img: w.k }, { img: w.k }], voz: 'w_' + w.k };
    });
  }
  function pintarCara(b, c) {
    b.innerHTML = '';
    if (c.cuantos) {
      var g = el('span', 'muchos-chicos' + (c.cuantos > 9 ? ' muy' : ''));
      for (var i = 0; i < c.cuantos; i++) g.appendChild(imagen(c.img));
      b.appendChild(g);
    } else if (c.img) b.appendChild(imagen(c.img));
    else b.appendChild(el('span', 'cara-texto' + (c.ingles ? ' ingles' : '') + (c.t.length > 6 ? ' larga' : ''), c.ingles ? c.t : txt(c.t)));
  }
  var M = null;
  function nuevaMemo() {
    var t = TAMANOS.filter(function (x) { return x[0] === EST.memo.p; })[0] || TAMANOS[1];
    var lista = parejas(EST.memo.t, t[0]);
    var cartas = [];
    lista.forEach(function (par, i) { cartas.push({ par: i, cara: par.caras[0] }); cartas.push({ par: i, cara: par.caras[1] }); });
    M = { lista: lista, abiertas: [], hechas: 0, intentos: 0, ocupado: false };
    mesa.innerHTML = '';
    mesa.style.width = (t[1] * (t[2] + 16)) + 'px';
    tab.raiz.setAttribute('data-cel', 'c' + Math.min(t[1], 8));
    if (J.multi()) J.nueva();
    mezclar(cartas).forEach(function (c) {
      var b = el('button', 'opcion carta-m');
      b.par = c.par;   // (para las pruebas automáticas)
      b.style.width = b.style.height = t[2] + 'px';
      b.appendChild(imagen('_carta', 'reverso'));
      L.prepararFoco(b, function () { voltear(b, c); });
      mesa.appendChild(b);
    });
    L.mostrar('memorama', mesa.firstChild);
    L.hablar(['f_memorama'].concat(J.multi() ? [J.vozTurno()] : []));
  }
  function voltear(b, c) {
    if (M.ocupado || b.classList.contains('vista')) return;
    pintarCara(b, c.cara);
    b.classList.add('vista');
    if (window.SON) SON.efecto.voltear();
    L.hablar([M.lista[c.par].voz]);
    M.abiertas.push({ b: b, c: c });
    if (M.abiertas.length < 2) return;
    var a = M.abiertas[0], z = M.abiertas[1];
    M.abiertas = [];
    M.intentos++;
    if (a.c.par === z.c.par) {
      a.b.classList.add('bien');
      z.b.classList.add('bien');
      if (J.multi()) { a.b.style.borderColor = z.b.style.borderColor = J.color(J.turno()); J.punto(); }
      M.hechas++;
      if (window.SON) SON.efecto.punto();
      if (M.hechas >= M.lista.length) setTimeout(terminarMemo, 1000);
    } else {
      M.ocupado = true;
      setTimeout(function () {
        [a.b, z.b].forEach(function (x) {
          x.classList.remove('vista');
          x.innerHTML = '';
          x.appendChild(imagen('_carta', 'reverso'));
        });
        M.ocupado = false;
        if (L.pantalla().id === 'memorama') pasarTurno();
      }, 1300);
    }
  }
  function terminarMemo() {
    if (L.pantalla().id !== 'memorama') return;
    if (J.multi()) { J.terminar(nuevaMemo); return; }
    var n = M.lista.length, k = M.intentos / n;
    var estrellas = k <= 1.5 ? 5 : k <= 2 ? 4 : k <= 2.5 ? 3 : k <= 3 ? 2 : 1;
    finSolo(estrellas, '¡Encontraste las ' + n + ' parejas en ' + M.intentos + ' intentos!', nuevaMemo);
  }

  /* ================= SOPA DE LETRAS ================= */
  var SOPA = {
    1: { lado: 5, n: 3, dirs: ['h'], texto: true, min: 3, max: 4 },
    2: { lado: 6, n: 4, dirs: ['h', 'v'], texto: true, min: 3, max: 5 },
    3: { lado: 7, n: 5, dirs: ['h', 'v'], texto: false, min: 3, max: 6 }
  };
  var RELLENO = 'abcdefghijlmnoprstuvz';
  var ps = L.pantallaNueva('sopa', 'Sopa de letras');
  var zona = el('div', 'sopa');
  var rejillaS = el('div', 'sopa-rejilla');
  var listaS = el('div', 'sopa-lista');
  zona.appendChild(rejillaS);
  zona.appendChild(listaS);
  ps.cuerpo.appendChild(zona);
  L.ATRAS.sopa = function () { L.abrirMenu('pensar'); };
  L.MUSICA.sopa = 'tranquila';
  var S = null;

  function colocar(lado, palabras, dirs, n) {
    var g = [];
    for (var i = 0; i < lado; i++) { g.push([]); for (var j = 0; j < lado; j++) g[i].push(''); }
    var puestas = [];
    mezclar(palabras).forEach(function (w) {
      if (puestas.length >= n) return;
      var letras = sinTilde(w.p).split('');
      for (var intento = 0; intento < 80; intento++) {
        var d = azar(dirs), f = entre(0, lado - 1), c = entre(0, lado - 1);
        var dx = d === 'h' ? 1 : 0, dy = d === 'v' ? 1 : 0;
        if (c + dx * (letras.length - 1) >= lado || f + dy * (letras.length - 1) >= lado) continue;
        var cabe = letras.every(function (l, k) { var x = g[f + dy * k][c + dx * k]; return !x || x === l; });
        if (!cabe) continue;
        var celdas = letras.map(function (l, k) { g[f + dy * k][c + dx * k] = l; return [f + dy * k, c + dx * k]; });
        puestas.push({ w: w, texto: letras.join(''), celdas: celdas });
        return;
      }
    });
    for (var y = 0; y < lado; y++) for (var x = 0; x < lado; x++) if (!g[y][x]) g[y][x] = RELLENO.charAt(entre(0, RELLENO.length - 1));
    return { g: g, palabras: puestas };
  }
  function nuevaSopa() {
    var nivel = J.multi() ? Math.max(2, L.nivelDe('sopa')) : L.nivelDe('sopa');
    var cfg = SOPA[nivel];
    var candidatas = P.filter(function (w) {
      var t = sinTilde(w.p);
      return t.length >= cfg.min && t.length <= cfg.max && /^[a-zñ]+$/.test(t);
    });
    var hecho = colocar(cfg.lado, candidatas, cfg.dirs, cfg.n);
    S = { cfg: cfg, nivel: nivel, g: hecho.g, palabras: hecho.palabras, inicio: null, errores: 0, halladas: 0, botones: [] };
    rejillaS.innerHTML = '';
    // Con 7 x 7 las letras son un poco más chicas para que quepa en la pantalla.
    rejillaS.className = 'sopa-rejilla' + (cfg.lado >= 7 ? ' chica' : '');
    rejillaS.style.width = (cfg.lado * (cfg.lado >= 7 ? 98 : 116) + 16) + 'px';
    listaS.innerHTML = '';
    ps.raiz.setAttribute('data-cel', 'c' + cfg.lado);
    if (J.multi()) J.nueva();
    for (var f = 0; f < cfg.lado; f++) {
      S.botones.push([]);
      for (var c = 0; c < cfg.lado; c++) {
        (function (f, c) {
          var b = el('button', 'letra-sopa', txt(S.g[f][c]));
          b.sinSonido = true;
          L.prepararFoco(b, function () { elegirLetra(f, c); });
          rejillaS.appendChild(b);
          S.botones[f].push(b);
        })(f, c);
      }
    }
    S.palabras.forEach(function (p) {
      var b = el('button', 'sopa-palabra');
      b.appendChild(imagen(p.w.k));
      if (cfg.texto) b.appendChild(el('span', '', txt(p.texto)));
      L.prepararFoco(b, function () { L.hablar(['w_' + p.w.k]); });
      p.boton = b;
      b.celdas = p.celdas;   // (para las pruebas automáticas)
      listaS.appendChild(b);
    });
    L.mostrar('sopa', S.botones[0][0]);
    L.hablar(['f_sopa'].concat(J.multi() ? [J.vozTurno()] : []));
  }
  function elegirLetra(f, c) {
    var b = S.botones[f][c];
    if (!S.inicio) {
      S.inicio = [f, c];
      b.classList.add('inicio');
      if (window.SON) SON.efecto.elegir();
      return;
    }
    var i0 = S.inicio;
    S.botones[i0[0]][i0[1]].classList.remove('inicio');
    S.inicio = null;
    if (i0[0] === f && i0[1] === c) return;   // la misma letra: se cancela
    // Las letras en línea recta (renglón o columna) entre la primera y la última.
    var celdas = [];
    if (i0[0] === f) for (var x = Math.min(i0[1], c); x <= Math.max(i0[1], c); x++) celdas.push([f, x]);
    else if (i0[1] === c) for (var y = Math.min(i0[0], f); y <= Math.max(i0[0], f); y++) celdas.push([y, c]);
    var texto = celdas.map(function (p) { return S.g[p[0]][p[1]]; }).join('');
    var reves = texto.split('').reverse().join('');
    var hallada = null;
    S.palabras.forEach(function (p) {
      if (!p.hecha && (p.texto === texto || p.texto === reves) && celdas.length === p.celdas.length) hallada = p;
    });
    if (hallada) {
      hallada.hecha = true;
      S.halladas++;
      var color = J.multi() ? J.color(J.turno()) : '#43a047';
      celdas.forEach(function (p) {
        var x = S.botones[p[0]][p[1]];
        x.classList.add('hallada');
        x.style.background = color;
      });
      hallada.boton.classList.add('hecha');
      if (J.multi()) J.punto();
      if (window.SON) SON.efecto.bien();
      L.lluvia(25);
      L.hablar(['w_' + hallada.w.k, L.felicitar()]);
      if (S.halladas >= S.palabras.length) setTimeout(terminarSopa, 1800);
    } else {
      S.errores++;
      [S.botones[i0[0]][i0[1]], S.botones[f][c]].forEach(function (x) {
        x.classList.remove('mal');
        void x.offsetWidth;
        x.classList.add('mal');
      });
      if (window.SON) SON.efecto.mal();
      if (J.multi()) pasarTurno(); else L.hablar([L.animar()]);
    }
  }
  function terminarSopa() {
    if (L.pantalla().id !== 'sopa') return;
    if (J.multi()) { J.terminar(nuevaSopa); return; }
    var estrellas = Math.max(1, 5 - S.errores);
    var mensaje = '¡Encontraste todas las palabras!';
    if (estrellas >= 4 && S.nivel < 3) {
      EST.niveles.sopa = S.nivel + 1;
      itemSopa.nota = 'Nivel ' + EST.niveles.sopa;
      mensaje = '¡Subiste al nivel ' + EST.niveles.sopa + '!';
    }
    finSolo(estrellas, mensaje, nuevaSopa);
  }

  /* ================= LABERINTO ================= */
  var LAB = { 1: [5, 4, 150], 2: [7, 5, 128], 3: [9, 6, 112] };   // columnas, renglones, tamaño
  var lab = null;
  function hacerLaberinto(W, H) {
    // Muros abiertos de cada celda (n, s, e, o), hechos con «backtracking» desde la esquina.
    var celdas = [], i;
    for (i = 0; i < W * H; i++) celdas.push({ n: false, s: false, e: false, o: false, vista: false });
    var pila = [0];
    celdas[0].vista = true;
    while (pila.length) {
      var actual = pila[pila.length - 1], x = actual % W, y = Math.floor(actual / W);
      var vecinos = [];
      if (y > 0 && !celdas[actual - W].vista) vecinos.push(['n', actual - W, 's']);
      if (y < H - 1 && !celdas[actual + W].vista) vecinos.push(['s', actual + W, 'n']);
      if (x < W - 1 && !celdas[actual + 1].vista) vecinos.push(['e', actual + 1, 'o']);
      if (x > 0 && !celdas[actual - 1].vista) vecinos.push(['o', actual - 1, 'e']);
      if (!vecinos.length) { pila.pop(); continue; }
      var v = azar(vecinos);
      celdas[actual][v[0]] = true;
      celdas[v[1]][v[2]] = true;
      celdas[v[1]].vista = true;
      pila.push(v[1]);
    }
    return celdas;
  }
  function moverRaton(dx, dy) {
    if (!lab || lab.listo) return;
    var c = lab.celdas[lab.y * lab.W + lab.x];
    var abierto = dx === 1 ? c.e : dx === -1 ? c.o : dy === 1 ? c.s : c.n;
    if (!abierto) { if (window.SON) SON.efecto.golpe(); return; }
    lab.x += dx;
    lab.y += dy;
    lab.raton.style.left = (lab.x * lab.tam) + 'px';
    lab.raton.style.top = (lab.y * lab.tam) + 'px';
    if (window.SON) SON.efecto.mover();
    if (lab.x === lab.W - 1 && lab.y === lab.H - 1) {
      lab.listo = true;
      L.lluvia(30);
      L.preguntaLista(['w_queso', L.felicitar()]);
    }
  }
  // Con las flechas del control se mueve el ratón (solo en el laberinto).
  var teclasAntes = L.TECLAS.juego;
  L.TECLAS.juego = function (k) {
    var r = L.ronda();
    if (r && r.juego === 'laberinto' && lab && !lab.listo && k >= 37 && k <= 40) {
      moverRaton(k === 37 ? -1 : k === 39 ? 1 : 0, k === 38 ? -1 : k === 40 ? 1 : 0);
      return true;
    }
    return teclasAntes ? teclasAntes(k) : false;
  };
  Q.laberinto = function (r) {
    if (r.n === 0 && !r.multi) r.total = 3;   // 3 laberintos por ronda
    var cfg = LAB[r.nivel], W = cfg[0], H = cfg[1], tam = cfg[2];
    var celdas = hacerLaberinto(W, H);
    var caja = el('div', 'laberinto');
    caja.style.width = (W * tam) + 'px';
    caja.style.height = (H * tam) + 'px';
    celdas.forEach(function (c, i) {
      var d = el('div', 'lab-celda');
      d.style.width = d.style.height = tam + 'px';
      d.style.left = ((i % W) * tam) + 'px';
      d.style.top = (Math.floor(i / W) * tam) + 'px';
      d.style.borderTopWidth = c.n ? '0' : '6px';
      d.style.borderBottomWidth = c.s ? '0' : '6px';
      d.style.borderRightWidth = c.e ? '0' : '6px';
      d.style.borderLeftWidth = c.o ? '0' : '6px';
      caja.appendChild(d);
    });
    var queso = imagen('queso', 'lab-cosa');
    queso.style.width = queso.style.height = tam + 'px';
    queso.style.left = ((W - 1) * tam) + 'px';
    queso.style.top = ((H - 1) * tam) + 'px';
    caja.appendChild(queso);
    var raton = imagen('raton', 'lab-cosa lab-raton');
    raton.style.width = raton.style.height = tam + 'px';
    raton.style.left = '0px';
    raton.style.top = '0px';
    caja.appendChild(raton);
    $('pregunta').className = 'alto';
    $('pregunta').appendChild(caja);
    lab = { celdas: celdas, W: W, H: H, tam: tam, x: 0, y: 0, raton: raton, listo: false };
    // Flechas en pantalla para el celular y el puntero (el control usa sus propias flechas).
    [['◀', -1, 0], ['▲', 0, -1], ['▼', 0, 1], ['▶', 1, 0]].forEach(function (f) {
      var b = el('button', 'opcion flecha', f[0]);
      L.prepararFoco(b, function () { moverRaton(f[1], f[2]); });
      $('opciones').appendChild(b);
    });
    $('opciones').className = 'flechas';
    r.repetir = ['f_laberinto'];
    r.voz = r.n === 0 || r.multi ? ['f_laberinto'] : [];
  };

  /* ================= SUDOKU DE DIBUJOS ================= */
  function soluciones(t, N, tope) {
    var i = t.indexOf(-1);
    if (i < 0) return 1;
    var f = Math.floor(i / N), c = i % N, total = 0;
    for (var v = 0; v < N && total < tope; v++) {
      var choca = false;
      for (var k = 0; k < N; k++) if (t[f * N + k] === v || t[k * N + c] === v) choca = true;
      if (choca) continue;
      t[i] = v;
      total += soluciones(t, N, tope - total);
      t[i] = -1;
    }
    return total;
  }
  Q.sudoku = function (r) {
    var N = r.nivel === 1 ? 3 : 4;
    var quitar = r.nivel === 1 ? 2 : r.nivel === 2 ? 4 : 7;
    var cosas = mezclar(CORTAS).slice(0, N);
    // Cuadrado latino al azar: filas, columnas y dibujos revueltos.
    var filas = mezclar(range(N)), cols = mezclar(range(N)), sim = mezclar(range(N));
    var sol = [];
    for (var f = 0; f < N; f++) for (var c = 0; c < N; c++) sol.push(sim[(filas[f] + cols[c]) % N]);
    // Se quitan casillas mientras la solución siga siendo una sola.
    var t = sol.slice(), quitadas = 0;
    mezclar(range(N * N)).forEach(function (i) {
      if (quitadas >= quitar) return;
      var v = t[i];
      t[i] = -1;
      if (soluciones(t.slice(), N, 2) === 1) quitadas++; else t[i] = v;
    });
    var caja = el('div', 'sudoku s' + N);
    var vacias = [];
    t.forEach(function (v, i) {
      if (v >= 0) {
        var d = el('div', 'casilla');
        d.appendChild(imagen(cosas[v].k));
        caja.appendChild(d);
      } else {
        var b = el('button', 'casilla vacia');
        b.indice = i;
        L.prepararFoco(b, function () { objetivo(b); });
        caja.appendChild(b);
        vacias.push(b);
      }
    });
    $('pregunta').className = 'alto-medio';
    $('pregunta').appendChild(caja);
    var actual = null, botones = [];
    function objetivo(b) {
      if (actual) actual.classList.remove('objetivo');
      actual = b;
      if (b) b.classList.add('objetivo');
      botones.forEach(function (o) { o.esCorrecta = !!actual && o.valor === sol[actual.indice]; });
    }
    cosas.forEach(function (w, v) {
      var b = el('button', 'opcion');
      b.valor = v;
      b.appendChild(imagen(w.k));
      L.prepararFoco(b, function () {
        if (!actual) return;
        if (v === sol[actual.indice]) {
          actual.innerHTML = '';
          actual.appendChild(imagen(w.k));
          actual.className = 'casilla llena';
          actual.disabled = true;
          if (window.SON) SON.efecto.punto();
          vacias = vacias.filter(function (x) { return x !== actual; });
          r.errores = 0;
          if (!vacias.length) { objetivo(null); L.lluvia(30); L.preguntaLista([L.felicitar()]); }
          else objetivo(vacias[0]);
        } else {
          L.equivocado(b, ['w_' + w.k, L.animar()]);
        }
      }, function () { L.hablar(['w_' + w.k]); });
      botones.push(b);
      $('opciones').appendChild(b);
    });
    objetivo(vacias[0]);
    r.repetir = ['f_sudoku'];
    r.voz = r.n === 0 || r.multi ? ['f_sudoku'] : [];
  };
  function range(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }

  /* ================= ¿CUÁL NO VA? ================= */
  Q.noval = function (r) {
    var correcto, opciones, vozBien;
    if (r.nivel < 3 || Math.random() < 0.4) {
      var g = azar(['a', 'c', 'o']);
      var otro = azar(['a', 'c', 'o'].filter(function (x) { return x !== g; }));
      var mismos = mezclar(GRUPOS[g]).slice(0, r.nivel === 1 ? 3 : 4);
      correcto = azar(GRUPOS[otro]);
      opciones = mezclar(mismos.concat([correcto]));
      vozBien = ['w_' + correcto.k, 'f_noson_' + g, L.felicitar()];
      opciones.forEach(function (w) {
        var b = el('button', 'opcion');
        b.esCorrecta = w === correcto;
        b.appendChild(imagen(w.k));
        L.prepararFoco(b, function () {
          if (b.classList.contains('bien')) return;
          if (w === correcto) { b.classList.add('bien'); L.lluvia(30); L.preguntaLista(vozBien); }
          else L.equivocado(b, ['w_' + w.k, L.animar()]);
        });
        $('opciones').appendChild(b);
      });
    } else {
      // Nivel 3: letras con un número, o números con una letra.
      var letras = azar([true, false]);
      var muchos = letras ? mezclar('mpslatdnefro'.split('')).slice(0, 4) : mezclar(range(10)).slice(0, 4).map(String);
      correcto = letras ? String(entre(1, 9)) : azar('mpsltdn'.split(''));
      vozBien = [letras ? 'f_noson_letras' : 'f_noson_numeros', L.felicitar()];
      mezclar(muchos.concat([correcto])).forEach(function (x) {
        var b = el('button', 'opcion', /\d/.test(x) ? x : txt(x));
        b.esCorrecta = x === correcto;
        L.prepararFoco(b, function () {
          if (b.classList.contains('bien')) return;
          if (x === correcto) { b.classList.add('bien'); L.lluvia(30); L.preguntaLista(vozBien); }
          else L.equivocado(b);
        });
        $('opciones').appendChild(b);
      });
    }
    r.repetir = ['f_noval'];
    r.voz = ['f_noval'];
  };

  /* ================= SOMBRAS ================= */
  Q.sombras = function (r) {
    var lista = r.nivel === 3 ? GRUPOS.a : P;   // nivel 3: solo animales (se parecen más)
    var libres = lista.filter(function (w) { return !contiene(r.usadas, w.k); });
    var w = azar(libres.length ? libres : lista);
    r.usadas.push(w.k);
    var otras = mezclar(lista.filter(function (x) { return x !== w; })).slice(0, r.nivel === 1 ? 2 : 3);
    var sombra = el('div', 'dibujo-grande sombra');
    sombra.appendChild(imagen(w.k));
    $('pregunta').appendChild(sombra);
    mezclar([w].concat(otras)).forEach(function (x) {
      var b = el('button', 'opcion');
      b.esCorrecta = x === w;
      b.appendChild(imagen(x.k));
      L.prepararFoco(b, function () {
        if (b.classList.contains('bien')) return;
        if (x === w) {
          b.classList.add('bien');
          sombra.className = 'dibujo-grande sombra vista';   // se ve el dibujo con sus colores
          L.lluvia(30);
          L.preguntaLista(['w_' + w.k, L.felicitar()]);
        } else L.equivocado(b, ['w_' + x.k, L.animar()]);
      }, r.nivel === 1 ? function () { L.hablar(['w_' + x.k]); } : null);
      $('opciones').appendChild(b);
    });
    r.repetir = ['f_sombra'];
    r.voz = ['f_sombra'];
  };

  /* ================= MENÚ ================= */
  L.categoria('pensar', 'Pensar');
  L.agregarJuego('pensar', { id: 'memorama', nombre: 'Memorama', img: '_carta', color: '#e1bee7', nota: '6 a 16 parejas',
    abrir: function () { pintarConf(); L.mostrar('memo-config', jugar); L.hablar(['f_memorama']); } });
  var itemSopa = { id: 'sopa', nombre: 'Sopa de letras', icono: 'ABC', tinta: '#1565c0', color: '#bbdefb',
    nota: 'Nivel ' + L.nivelDe('sopa'), abrir: nuevaSopa };
  L.agregarJuego('pensar', itemSopa);
  L.agregarJuego('pensar', { id: 'laberinto', nombre: 'Laberinto', img: 'raton', color: '#ffe0b2', ronda: true });
  L.agregarJuego('pensar', { id: 'sudoku', nombre: 'Sudoku', img: '_sudoku', color: '#c8e6c9', ronda: true });
  L.agregarJuego('pensar', { id: 'noval', nombre: '¿Cuál no va?', img: '_noval', color: '#ffcdd2', ronda: true });
  L.agregarJuego('pensar', { id: 'sombras', nombre: 'Sombras', img: '_sombra', color: '#fff9c4', ronda: true });
})();
