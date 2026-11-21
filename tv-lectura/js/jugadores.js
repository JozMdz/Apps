/* Modo familia: de 1 a 3 jugadores por turnos, cada uno con su animalito y su color.
 *  - En el inicio, «Jugadores» elige cuántos juegan y el animalito de cada quien.
 *  - Con 2 o 3 jugadores, todos los juegos de preguntas se juegan por turnos (6 preguntas, punto al
 *    que contesta bien a la primera) y al final se ve quién ganó. Memorama y Sopa de letras también:
 *    quien encuentra una pareja o una palabra suma un punto y sigue; si falla, le toca al siguiente.
 *  - Se juega pasando el control o desde los celulares (cualquiera juega por quien tiene el turno).
 * En modo familia no cambian los niveles ni se ganan estampas: es para jugar juntos. */
(function () {
  'use strict';
  var L = window.LEO, $ = L.$, el = L.el, EST = L.EST;
  var AVATARES = ['zorro', 'oso', 'sapo', 'gato', 'unicornio', 'pulpo'];
  var COLORES = ['#e53935', '#1e88e5', '#43a047'];
  var NOMBRES = { zorro: 'Zorro', oso: 'Oso', sapo: 'Sapo', gato: 'Gato', unicornio: 'Unicornio', pulpo: 'Pulpo' };
  if (!EST.jug || !EST.jug.a) EST.jug = { n: 1, a: ['zorro', 'oso', 'sapo'] };

  function imagen(k, clase) {
    var i = el('img', clase || '');
    i.src = 'img/' + k + '.svg';
    i.alt = '';
    return i;
  }

  /* ---------- Partida ---------- */
  var puntos = [0, 0, 0], turno = 0;
  var J = {
    n: function () { return EST.jug.n; },
    multi: function () { return EST.jug.n > 1; },
    avatar: function (i) { return EST.jug.a[i]; },
    color: function (i) { return COLORES[i]; },
    nueva: function () { puntos = [0, 0, 0]; turno = 0; pintar(); },
    turno: function () { return turno; },
    ponerTurno: function (t) { turno = t % J.n(); pintar(); },
    siguiente: function () { turno = (turno + 1) % J.n(); pintar(); return turno; },
    punto: function (t) { puntos[t == null ? turno : t]++; pintar(); },
    puntos: function () { return puntos.slice(0, J.n()); },
    vozTurno: function () { return 'f_turno_' + J.avatar(turno); }
  };
  L.J = J;

  /* ---------- Marcador (a la derecha, en los juegos) ---------- */
  var marcador = el('div', '');
  marcador.id = 'marcador';
  $('escenario').insertBefore(marcador, $('confeti'));
  var CON_MARCADOR = ['juego', 'memorama', 'sopa'];
  function pintar() {
    marcador.innerHTML = '';
    for (var i = 0; i < J.n(); i++) {
      var c = el('div', 'jugador' + (i === turno ? ' turno' : ''));
      c.style.borderColor = COLORES[i];
      c.appendChild(imagen(J.avatar(i)));
      c.appendChild(el('b', '', puntos[i]));
      marcador.appendChild(c);
    }
  }
  // app.js avisa cada vez que cambia la pantalla.
  J.alMostrar = function (id) {
    marcador.className = J.multi() && L.contiene(CON_MARCADOR, id) ? 'visible' : '';
  };

  /* Fin de una partida por turnos: podio en la pantalla final. */
  J.terminar = function (otraVez) {
    var pts = J.puntos(), max = Math.max.apply(null, pts);
    var ganadores = [];
    pts.forEach(function (p, i) { if (p === max) ganadores.push(i); });
    $('fin-titulo').textContent = '¡Terminaron!';
    var cont = $('fin-estrellas');
    cont.innerHTML = '';
    var podio = el('div', 'podio');
    pts.forEach(function (p, i) {
      var c = el('div', 'podio-jugador' + (L.contiene(ganadores, i) ? ' gana' : ''));
      c.style.borderColor = COLORES[i];
      if (L.contiene(ganadores, i)) c.appendChild(imagen('corona', 'corona'));
      c.appendChild(imagen(J.avatar(i)));
      c.appendChild(el('b', '', p));
      podio.appendChild(c);
    });
    cont.appendChild(podio);
    $('fin-premio').innerHTML = '';
    var empate = ganadores.length > 1;
    $('fin-mensaje').textContent = empate ? '¡Empate! Todos jugaron muy bien.' : '¡Ganó ' + NOMBRES[J.avatar(ganadores[0])] + '!';
    $('otra-vez').alElegir = otraVez;
    L.mostrar('fin', $('otra-vez'));
    L.lluvia();
    if (window.SON) SON.efecto.ganar();
    L.hablar(['f_fin', empate ? 'f_empate' : 'f_gano_' + J.avatar(ganadores[0])]);
  };

  /* ---------- Pantalla «Jugadores» ---------- */
  var p = L.pantallaNueva('jugadores', '¿Cuántos van a jugar?');
  var filaN = el('div', 'fila-jugadores');
  var filaA = el('div', 'fila-avatares');
  var listo = el('button', 'boton-grande', '¡Listo!');
  p.cuerpo.appendChild(filaN);
  p.cuerpo.appendChild(filaA);
  p.cuerpo.appendChild(listo);
  var botonesN = [1, 2, 3].map(function (n) {
    var b = el('button', 'cuantos');
    var caras = el('span', 'caras');
    for (var i = 0; i < n; i++) caras.appendChild(imagen(EST.jug.a[i]));
    b.appendChild(caras);
    b.appendChild(el('b', '', n === 1 ? '1 jugador' : n + ' jugadores'));
    L.prepararFoco(b, function () { EST.jug.n = n; L.guardar(); pintarPantalla(); });
    filaN.appendChild(b);
    return b;
  });
  // Cada jugador: su animalito (OK cambia al siguiente que nadie más tenga).
  var botonesA = [0, 1, 2].map(function (i) {
    var b = el('button', 'avatar');
    b.style.borderColor = COLORES[i];
    L.prepararFoco(b, function () {
      var usados = EST.jug.a.filter(function (a, j) { return j !== i && j < J.n(); });
      var k = AVATARES.indexOf(EST.jug.a[i]);
      do { k = (k + 1) % AVATARES.length; } while (L.contiene(usados, AVATARES[k]));
      EST.jug.a[i] = AVATARES[k];
      L.guardar();
      pintarPantalla();
      L.hablar(['w_' + EST.jug.a[i]]);
    });
    filaA.appendChild(b);
    return b;
  });
  function pintarPantalla() {
    botonesN.forEach(function (b, i) {
      if (i + 1 === J.n()) b.classList.add('elegida'); else b.classList.remove('elegida');
      var caras = b.firstChild;
      caras.innerHTML = '';
      for (var k = 0; k <= i; k++) caras.appendChild(imagen(EST.jug.a[k]));
    });
    botonesA.forEach(function (b, i) {
      b.style.display = i < J.n() ? '' : 'none';
      b.innerHTML = '';
      b.appendChild(imagen(EST.jug.a[i]));
      b.appendChild(el('b', '', 'Jugador ' + (i + 1)));
    });
    etiqueta();
  }
  function etiqueta() {
    var b = $('ir-jugadores');
    if (!b) return;
    b.innerHTML = '';
    for (var i = 0; i < J.n(); i++) b.appendChild(imagen(EST.jug.a[i], 'ico'));
    b.appendChild(document.createTextNode(J.n() === 1 ? ' 1 jugador' : ' ' + J.n() + ' jugadores'));
  }
  L.prepararFoco(listo, function () { L.irInicio(); });
  L.ATRAS.jugadores = function () { L.irInicio(); };
  L.prepararFoco($('ir-jugadores'), function () {
    pintarPantalla();
    L.mostrar('jugadores', botonesN[J.n() - 1]);
    L.hablar(['f_jugadores']);
  });
  etiqueta();
  pintar();
})();
