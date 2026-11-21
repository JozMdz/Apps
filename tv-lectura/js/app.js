/* Leo y Juego: juegos para aprender a leer en la TV.
 * Escrito en JavaScript sencillo (ES5) para que funcione también en televisores LG
 * con navegadores antiguos. Se maneja con las flechas y OK del control remoto,
 * con el puntero del Magic Remote, con teclado o con el dedo.
 */
(function () {
  'use strict';

  var D = window.DATOS;
  var POR_RONDA = 5;
  var NIVEL_MAX = 3;
  var JUEGOS = ['letras', 'escucha', 'silabas', 'palabras', 'arma'];

  function $(id) { return document.getElementById(id); }
  function el(tag, clase, texto) {
    var e = document.createElement(tag);
    if (clase) e.className = clase;
    if (texto != null) e.textContent = texto;
    return e;
  }
  function azar(lista) { return lista[Math.floor(Math.random() * lista.length)]; }
  function mezclar(lista) {
    var a = lista.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function contiene(lista, x) { return lista.indexOf(x) >= 0; }
  function sinAcento(t) {
    return t.replace(/[áà]/g, 'a').replace(/[éè]/g, 'e').replace(/[íì]/g, 'i')
      .replace(/[óò]/g, 'o').replace(/[úùü]/g, 'u');
  }
  function clave(t) { return sinAcento(t.toLowerCase().replace(/ñ/g, 'nn')).replace(/[^a-z0-9]/g, '_'); }

  /* ---------- Estado guardado ---------- */
  var EST = (function () {
    var base = { niveles: {}, estampas: [], mayus: false, voz: true, musica: true };
    try {
      var g = JSON.parse(localStorage.getItem('leoyjuego') || 'null');
      if (g) for (var k in g) base[k] = g[k];
    } catch (e) { /* sin almacenamiento: se juega igual */ }
    return base;
  })();
  function guardar() {
    try { localStorage.setItem('leoyjuego', JSON.stringify(EST)); } catch (e) { /* nada */ }
  }
  function txt(t) { return EST.mayus ? t.toUpperCase() : t; }
  // Tema de bloques desde el principio (para que no se vea un momento el clásico). Ver js/mundo.js.
  document.documentElement.className = EST.tema === 'clasico' ? '' : 'tema-bloques';
  function nivelDe(j) { return EST.niveles[j] || 1; }

  /* ---------- Escalar el escenario de 1920x1080 a la pantalla ---------- */
  function ajustar() {
    var w = window.innerWidth, h = window.innerHeight;
    var s = Math.min(w / 1920, h / 1080);
    var e = $('escenario');
    e.style.transform = 'scale(' + s + ')';
    e.style.webkitTransform = 'scale(' + s + ')';
    e.style.left = Math.round((w - 1920 * s) / 2) + 'px';
    e.style.top = Math.round((h - 1080 * s) / 2) + 'px';
  }
  window.addEventListener('resize', ajustar);

  /* ---------- Voz ----------
   * Los audios suenan por Web Audio (js/sonido.js): en la TV, un <audio> que cambia de archivo
   * para cada sílaba se comía el principio de cada clip. Si no hay Web Audio (o aún no se
   * puede), se usa un <audio> como antes. */
  var HAY_AUDIO = {};
  D.audios.forEach(function (a) { HAY_AUDIO[a] = true; });
  var reproductor = new Audio();
  var turnoVoz = 0;
  var SON = window.SON;

  function ruta(k) { return 'audio/' + k + '.mp3'; }
  function precargar(claves) {
    if (!SON) return;
    claves.forEach(function (k) { if (HAY_AUDIO[k]) SON.cargar(ruta(k)); });
  }

  /* Reproduce una lista de audios uno tras otro. Llama a alTerminar al final
   * (aunque falle el audio o la voz esté apagada). */
  function hablar(claves, alTerminar) {
    var turno = ++turnoVoz;
    var lista = (claves || []).filter(function (k) { return HAY_AUDIO[k]; });
    var terminado = false;
    var vigia = null;
    function fin() {
      clearTimeout(vigia);
      if (terminado || turno !== turnoVoz) return;
      terminado = true;
      if (alTerminar) alTerminar();
    }
    callarAudios();
    if (!EST.voz || !lista.length) { setTimeout(fin, 700); return; }
    var i = 0;
    // Por si un audio nunca avisa que terminó.
    function vigilar(ms) { clearTimeout(vigia); vigia = setTimeout(siguiente, ms); }
    function siguiente() {
      clearTimeout(vigia);
      if (turno !== turnoVoz) return;
      if (i >= lista.length) { fin(); return; }
      var url = ruta(lista[i++]);
      if (SON && SON.corriendo()) {
        vigilar(6000);
        SON.cargar(url, function (buf) {
          if (turno !== turnoVoz) return;
          clearTimeout(vigia);
          if (buf) SON.decir(buf, siguiente); else conAudio(url);
        });
      } else conAudio(url);
    }
    function conAudio(url) {
      vigilar(7000);
      reproductor.onended = siguiente;
      reproductor.onerror = siguiente;
      reproductor.src = url;
      var p = reproductor.play();
      if (p && p.catch) p.catch(function (err) {
        // El navegador no deja sonar hasta que alguien pulse algo en la TV.
        if (err && err.name === 'NotAllowedError') avisoSonido(true);
        if (turno === turnoVoz) vigilar(300);
      });
    }
    siguiente();
  }
  function callarAudios() {
    try { reproductor.pause(); } catch (e) { /* nada */ }
    if (SON) SON.callarVoz();
  }
  function avisoSonido(ver) {
    var a = $('aviso-sonido');
    if (a) a.className = ver ? 'visible' : '';
  }
  function callar() { turnoVoz++; callarAudios(); }
  function felicitar() { return 'f_bien' + (1 + Math.floor(Math.random() * 5)); }
  function animar() { return 'f_mal' + (1 + Math.floor(Math.random() * 2)); }

  /* ---------- Navegación con el control remoto ---------- */
  var pantalla = null;
  var enfocado = null;

  function focosVisibles() {
    if (!pantalla) return [];
    return [].filter.call(pantalla.querySelectorAll('.foco'), function (e) {
      return e.offsetParent !== null && !e.disabled && !e.classList.contains('usada');
    });
  }
  var esperaVoz = null;
  function enfocar(e, sinVoz) {
    if (enfocado === e) return;
    if (enfocado) enfocado.classList.remove('enfocado');
    enfocado = e;
    clearTimeout(esperaVoz);
    if (!e) return;
    e.classList.add('enfocado');
    if (e.scrollIntoView && e.parentNode && e.parentNode.id === 'album-rejilla') {
      e.scrollIntoView({ block: 'nearest' });
    }
    if (sinVoz) return;
    if (SON) SON.efecto.mover();
    // Dice el botón solo si el foco se queda en él un momento: al pasar rápido por varios
    // botones se oían pedacitos de cada uno.
    // Tampoco mientras se oye la pregunta o el «¡muy bien!» (si la cortara, la ronda se atoraba).
    if (e.alEnfocar) esperaVoz = setTimeout(function () {
      if (enfocado === e && !bloqueado && !preguntando) e.alEnfocar();
    }, 280);
  }
  function centro(e) {
    var r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r };
  }
  function mover(dx, dy) {
    var todos = focosVisibles();
    if (!todos.length) return;
    if (!enfocado || !contiene(todos, enfocado)) { enfocar(todos[0]); return; }
    var o = centro(enfocado);
    var mejor = null, mejorPuntos = Infinity;
    todos.forEach(function (c) {
      if (c === enfocado) return;
      var p = centro(c);
      var vx = p.x - o.x, vy = p.y - o.y;
      var principal = dx ? vx * dx : vy * dy;   // avance en la dirección pedida
      var lateral = dx ? Math.abs(vy) : Math.abs(vx);
      if (principal <= 10) return;
      var puntos = principal + lateral * 2.5;
      if (puntos < mejorPuntos) { mejorPuntos = puntos; mejor = c; }
    });
    if (mejor) enfocar(mejor);
  }

  var bloqueado = false;
  // Los botones de respuesta y los de los instrumentos ya tienen su propio sonido.
  function sonidoElegir(e) {
    if (!SON || e.classList.contains('opcion') || e.classList.contains('pad') || e.sinSonido) return;
    SON.efecto.elegir();
  }
  // Después de cambiar de pantalla, de pregunta o de ficha, OK espera un momento: con un doble OK
  // rápido se contestaba sin ver la pregunta.
  var okDesde = 0;
  function esperarOK(ms) { okDesde = Date.now() + (ms || 450); }
  function activar(e) {
    if (!e || bloqueado || Date.now() < okDesde) return;
    if (e.alElegir) { sonidoElegir(e); e.alElegir(); } else e.click();
  }

  var TECLAS = {};   // teclas propias de una pantalla: TECLAS[id](codigo) devuelve true si la usó
  var ATRAS = {};    // a dónde regresa cada pantalla
  var colores = '';
  // Atiende una tecla del control remoto (o del celular). Devuelve true si la usó.
  function tecla(k) {
    var manejada = true;
    avisoSonido(false);
    // Botones de colores rojo, verde, amarillo, azul seguidos: borra el PIN olvidado.
    if (k >= 403 && k <= 406) {
      colores = (colores + (k - 403)).slice(-4);
      if (colores === '0123') { EST.pin = null; guardar(); colores = ''; }
    } else colores = '';
    if (pantalla && TECLAS[pantalla.id] && TECLAS[pantalla.id](k)) return true;
    if (k === 37) mover(-1, 0);
    else if (k === 39) mover(1, 0);
    else if (k === 38) mover(0, -1);
    else if (k === 40) mover(0, 1);
    else if (k === 13) activar(enfocado);
    else if (k === 461 || k === 27 || k === 8 || k === 10009) atras();
    else if (k === 403 || k === 415) repetir();       // botón rojo o Play: repetir voz
    else manejada = false;
    return manejada;
  }
  document.addEventListener('keydown', function (ev) {
    if (SON) SON.activar();   // una tecla del control permite que suene la TV
    if (ev.repeat && ev.keyCode === 13) { ev.preventDefault(); return; }   // OK dejado presionado
    if (tecla(ev.keyCode)) ev.preventDefault();
  });

  function prepararFoco(e, alElegir, alEnfocar) {
    e.classList.add('foco');
    e.alElegir = alElegir;
    e.alEnfocar = alEnfocar || null;
    e.addEventListener('click', function (ev) {
      ev.preventDefault();
      enfocar(e, true);
      if (!bloqueado && Date.now() >= okDesde && e.alElegir) { sonidoElegir(e); e.alElegir(); }
    });
    e.addEventListener('mouseover', function () { enfocar(e); });
    return e;
  }

  // Música de fondo de cada pantalla (las que no están aquí llevan la alegre; null = sin música).
  var MUSICA = { juego: 'tranquila' };
  function mostrar(id, foco) {
    callar();
    if (SON) SON.musica(MUSICA.hasOwnProperty(id) ? MUSICA[id] : 'alegre');
    if (window.LEO && window.LEO.J) window.LEO.J.alMostrar(id);
    bloqueado = false;
    esperarOK();
    var nueva = $(id);
    if (pantalla) pantalla.classList.remove('activa');
    nueva.classList.add('activa');
    pantalla = nueva;
    enfocado = null;
    [].forEach.call(document.querySelectorAll('.enfocado'), function (x) { x.classList.remove('enfocado'); });
    enfocar(foco || focosVisibles()[0], true);
  }

  function atras() {
    if (!pantalla) return;
    var id = pantalla.id;
    if (ATRAS[id]) { ATRAS[id](); return; }
    if (id === 'inicio') { salir(); return; }
    if (id === 'juego' || id === 'fin') {
      ronda = null;
      if (catActual) { abrirMenu(catActual); return; }
    }
    // Un menú dentro de otro (Cuentos está dentro de «Ya leo») regresa al de afuera.
    if (id === 'menu' && catActual && CATS[catActual].padre) { abrirMenu(CATS[catActual].padre); return; }
    irInicio();
  }
  function salir() {
    try {
      if (window.webOS && window.webOS.platformBack) { window.webOS.platformBack(); return; }
      if (window.PalmSystem && window.PalmSystem.platformBack) { window.PalmSystem.platformBack(); return; }
    } catch (e) { /* nada */ }
    window.close();
  }

  /* ---------- Palabras y letras ---------- */
  var SILABA_SIMPLE = /^(ch|ll|qu|rr|[bcdfghjklmnñprstvwxyz])?[aeiouáéíóú]$/;
  var P = D.palabras;
  P.forEach(function (w) {
    w.simple = w.s.length === 2 && w.s.every(function (s) { return SILABA_SIMPLE.test(s); });
    var dos = w.p.substr(0, 2);
    w.inicial = (dos === 'ch' || dos === 'll') ? null : sinAcento(w.p.charAt(0));
  });
  var SIMPLES = P.filter(function (w) { return w.simple; });
  // Nivel 1 de Sílabas, Palabras y Arma: solo las consonantes que se ven primero en kínder.
  var KINDER = SIMPLES.filter(function (w) { return /^[mpsltdnaeiou]+$/.test(w.p); });
  var DOS = P.filter(function (w) { return w.s.length === 2; });
  var CORTAS = P.filter(function (w) { return w.s.length <= 2; });
  var LARGAS = P.filter(function (w) { return w.s.length >= 3; });
  var TRES = P.filter(function (w) { return w.s.length === 3; });
  var TODAS_SILABAS = [];
  P.forEach(function (w) { w.s.forEach(function (s) { if (w.s.length > 1 && !contiene(TODAS_SILABAS, s)) TODAS_SILABAS.push(s); }); });

  // Letras que suenan parecido: no se ponen juntas como opciones.
  var GRUPOS = ['ckqsz', 'bv', 'gj', 'ly', 'haeiou'];
  function parecidas(a, b) {
    if (a === b) return true;
    return GRUPOS.some(function (g) { return g.indexOf(a) >= 0 && g.indexOf(b) >= 0; });
  }
  var LETRAS_NIVEL = {
    1: ['a', 'e', 'i', 'o', 'u'],
    2: ['a', 'e', 'i', 'o', 'u', 'm', 'p', 's', 'l', 't', 'd', 'n'],
    3: Object.keys(D.letras)
  };

  function img(w) {
    var i = el('img');
    i.src = 'img/' + w.k + '.svg';
    i.alt = w.p;
    return i;
  }
  function dibujoGrande(w) {
    var d = el('div', 'dibujo-grande');
    d.appendChild(img(w));
    return d;
  }
  // Escoge n elementos de la lista que cumplan la condición, sin repetir.
  function escoger(lista, n, condicion) {
    return mezclar(lista.filter(condicion || function () { return true; })).slice(0, n);
  }

  /* ---------- Rondas ---------- */
  var ronda = null;

  function empezar(juego) {
    ronda = { juego: juego, nivel: nivelDe(juego), n: 0, aciertos: 0, marcas: [], usadas: [], total: POR_RONDA };
    // Modo familia (js/jugadores.js): 6 preguntas por turnos.
    var J = window.LEO.J;
    if (J && J.multi()) { ronda.multi = true; ronda.total = 6; J.nueva(); }
    mostrar('juego', $('volver'));
    siguientePregunta();
  }

  function dibujarProgreso() {
    var p = $('progreso');
    p.innerHTML = '';
    for (var i = 0; i < ronda.total; i++) {
      var c = el('i');
      if (ronda.marcas[i] === 'ok') c.className = 'ok';
      else if (ronda.marcas[i] === 'medio') c.className = 'medio';
      else if (i === ronda.n) c.className = 'actual';
      p.appendChild(c);
    }
  }

  function siguientePregunta() {
    if (!ronda) return;
    if (ronda.n >= ronda.total) { terminarRonda(); return; }
    ronda.fallo = false;
    ronda.errores = 0;
    bloqueado = false;
    $('pregunta').innerHTML = '';
    $('pregunta').className = '';
    $('opciones').innerHTML = '';
    $('opciones').className = '';
    ronda.voz = [];
    ronda.repetir = null;
    PREGUNTAS[ronda.juego](ronda);
    if (ronda.multi) {   // modo familia: «Le toca al zorro» antes de la pregunta
      ronda.turno = ronda.n % window.LEO.J.n();
      window.LEO.J.ponerTurno(ronda.turno);
      ronda.voz = [window.LEO.J.vozTurno()].concat(ronda.voz);
    }
    dibujarProgreso();
    var ops = $('opciones').querySelectorAll('.foco');
    enfocar(ops[0] || $('repetir'), true);
    esperarOK();
    preguntando = true;
    hablar(ronda.voz, function () { preguntando = false; });
    // Por si la voz se corta (otra voz, la app se oculta): no dejar bloqueada la voz al enfocar.
    setTimeout(function () { preguntando = false; }, 6000);
  }
  var preguntando = false;

  function repetir() {
    if (pantalla && pantalla.id === 'juego' && ronda && ronda.voz && !bloqueado) hablar(ronda.repetir || ronda.voz);
  }

  // Marca la respuesta de la pregunta actual y pasa a la siguiente.
  function preguntaLista(voz) {
    bloqueado = true;
    if (SON) SON.efecto.bien();
    ronda.marcas[ronda.n] = ronda.fallo ? 'medio' : 'ok';
    if (!ronda.fallo) ronda.aciertos++;
    if (ronda.multi && !ronda.fallo) window.LEO.J.punto(ronda.turno);   // punto a quien acertó a la primera
    ronda.n++;
    dibujarProgreso();
    var r = ronda, n = r.n, hecho = false;
    function seguir() {
      if (hecho || ronda !== r || r.n !== n) return;
      hecho = true;
      setTimeout(function () { if (ronda === r && r.n === n) siguientePregunta(); }, 350);
    }
    hablar(voz, seguir);
    // Respaldo: si la voz no termina (se cortó o la app se ocultó), seguir de todos modos.
    setTimeout(seguir, 9000);
  }
  /* buena: el botón correcto (en los juegos de armar, la ficha que sigue). Si no se da, se busca
   * entre las opciones la que tenga esCorrecta. */
  function equivocado(boton, voz, temporal, buena) {
    ronda.fallo = true;
    ronda.errores = (ronda.errores || 0) + 1;
    // A la segunda equivocación se le enseña la respuesta: el botón correcto brilla.
    if (ronda.errores >= 2) {
      if (!buena) buena = [].filter.call($('opciones').querySelectorAll('.opcion'), function (x) {
        return x.esCorrecta && !x.classList.contains('bien') && !x.classList.contains('usada');
      })[0];
      if (buena) pista(buena);
    }
    if (SON) SON.efecto.mal();
    boton.classList.remove('mal');
    void boton.offsetWidth;  // reinicia la animación
    boton.classList.add('mal');
    // En los juegos de armar, la ficha puede servir después: se vuelve a encender.
    if (temporal) setTimeout(function () { boton.classList.remove('mal'); }, 700);
    hablar(voz || [animar()]);
  }

  function pista(b) {
    b.classList.remove('pista');
    void b.offsetWidth;
    b.classList.add('pista');
  }
  function opcionDibujo(w, correcta, conVoz, alAcertar) {
    var b = el('button', 'opcion');
    b.esCorrecta = w === correcta;
    b.appendChild(img(w));
    prepararFoco(b, function () {
      if (b.classList.contains('bien')) return;
      if (w === correcta) {
        b.classList.add('bien');
        lluviaChica();
        alAcertar(b);
      } else {
        equivocado(b, ['w_' + w.k, animar()]);
      }
    }, conVoz ? function () { hablar(['w_' + w.k]); } : null);
    return b;
  }

  var PREGUNTAS = {
    /* Letras: ve la letra y busca el dibujo que empieza con ella. */
    letras: function (r) {
      var posibles = LETRAS_NIVEL[r.nivel].filter(function (l) {
        return !contiene(r.usadas, l) && P.some(function (w) { return w.inicial === l; });
      });
      if (!posibles.length) { r.usadas = []; posibles = LETRAS_NIVEL[r.nivel]; }
      var letra = azar(posibles);
      r.usadas.push(letra);
      var correcta = azar(P.filter(function (w) { return w.inicial === letra; }));
      var cuantas = r.nivel >= 3 ? 4 : 3;
      var otras = [], iniciales = [];
      mezclar(P).forEach(function (w) {
        if (otras.length >= cuantas - 1 || !w.inicial) return;
        if (parecidas(w.inicial, letra)) return;
        if (iniciales.some(function (i) { return parecidas(i, w.inicial); })) return;
        otras.push(w); iniciales.push(w.inicial);
      });
      var t = el('div', 'letra-grande', letra.toUpperCase() + ' ' + letra);
      $('pregunta').appendChild(t);
      mezclar([correcta].concat(otras)).forEach(function (w) {
        $('opciones').appendChild(opcionDibujo(w, correcta, true, function () {
          preguntaLista(['w_' + w.k, felicitar()]);
        }));
      });
      r.voz = ['l_' + clave(letra)];
      precargar(['w_' + correcta.k]);
    },

    /* Escucha: oye una sílaba y busca cómo se escribe. */
    escucha: function (r) {
      var base = D.escucha;
      var correcta, otras;
      var cuantas = r.nivel >= 3 ? 4 : 3;
      do { correcta = azar(base); } while (contiene(r.usadas, correcta) && r.usadas.length < base.length);
      r.usadas.push(correcta);
      if (r.nivel === 1) {          // m, p, s, l como en kínder; misma consonante, distinta vocal: ma / me / mo
        while (!contiene(['m', 'p', 's', 'l'], correcta.charAt(0))) correcta = azar(base);
        r.usadas[r.usadas.length - 1] = correcta;
        otras = escoger(base, cuantas - 1, function (s) { return s !== correcta && s.charAt(0) === correcta.charAt(0); });
      } else if (r.nivel === 2) {   // misma vocal, distinta consonante: ma / pa / sa
        otras = escoger(base, cuantas - 1, function (s) { return s !== correcta && s.slice(-1) === correcta.slice(-1); });
      } else {
        otras = escoger(base, cuantas - 1, function (s) { return s !== correcta; });
      }
      var bocina = el('button', 'altavoz-grande');
      var ib = el('img'); ib.src = 'img/_altavoz.svg'; bocina.appendChild(ib);
      prepararFoco(bocina, function () { hablar(['s_' + clave(correcta)]); });
      $('pregunta').appendChild(bocina);
      mezclar([correcta].concat(otras)).forEach(function (s) {
        var b = el('button', 'opcion', txt(s));
        b.esCorrecta = s === correcta;
        prepararFoco(b, function () {
          if (b.classList.contains('bien')) return;
          if (s === correcta) {
            b.classList.add('bien');
            lluviaChica();
            preguntaLista(['s_' + clave(s), felicitar()]);
          } else {
            equivocado(b, [animar(), 's_' + clave(correcta)]);
          }
        });
        $('opciones').appendChild(b);
      });
      r.repetir = ['s_' + clave(correcta)];
      r.voz = (r.n === 0 ? ['f_escucha'] : []).concat(r.repetir);
    },

    /* Sílabas: completa la palabra con la sílaba que falta. */
    silabas: function (r) {
      var lista = r.nivel === 1 ? KINDER : r.nivel === 2 ? DOS : LARGAS;
      var w = nuevaPalabra(r, lista);
      var hueco = r.nivel === 1 ? 0 : Math.floor(Math.random() * w.s.length);
      var falta = w.s[hueco];
      var cuantas = r.nivel >= 3 ? 4 : 3;
      var otras = escoger(TODAS_SILABAS, cuantas - 1, function (s) {
        // Nivel 1: solo sílabas sencillas (ma, pe…), para no descartar las raras por su forma.
        if (r.nivel === 1 && !SILABA_SIMPLE.test(s)) return false;
        return sinAcento(s) !== sinAcento(falta) && (r.nivel < 3 || s.charAt(0) === falta.charAt(0) || s.slice(-1) === falta.slice(-1));
      });
      if (otras.length < cuantas - 1) {
        otras = otras.concat(escoger(TODAS_SILABAS, cuantas - 1 - otras.length, function (s) {
          return sinAcento(s) !== sinAcento(falta) && !contiene(otras, s);
        }));
      }
      $('pregunta').appendChild(dibujoGrande(w));
      var fila = el('div', 'palabra-huecos');
      var cajas = w.s.map(function (s, i) {
        var c = el('div', 'hueco' + (i === hueco ? ' vacio' : ''), txt(s));
        fila.appendChild(c);
        return c;
      });
      $('pregunta').appendChild(fila);
      mezclar([falta].concat(otras)).forEach(function (s) {
        var b = el('button', 'opcion', txt(s));
        b.esCorrecta = s === falta;
        prepararFoco(b, function () {
          if (b.classList.contains('bien')) return;
          if (s === falta) {
            b.classList.add('bien');
            cajas[hueco].className = 'hueco lleno';
            lluviaChica();
            preguntaLista(['w_' + w.k, felicitar()]);
          } else {
            equivocado(b);
          }
        }, r.nivel === 1 ? function () { hablar(['s_' + clave(s)]); } : null);
        $('opciones').appendChild(b);
      });
      r.repetir = ['w_' + w.k];
      r.voz = (r.n === 0 ? ['f_silabas'] : []).concat(r.repetir);
    },

    /* Palabras: lee la palabra y busca su dibujo (sin ayuda de voz). */
    palabras: function (r) {
      var lista = r.nivel === 1 ? KINDER : r.nivel === 2 ? CORTAS : LARGAS;
      var w = nuevaPalabra(r, lista);
      var cuantas = r.nivel >= 3 ? 4 : 3;
      var otras = [];
      if (r.nivel >= 2) {  // distractores que se parecen: misma primera letra o sílaba
        otras = escoger(P, cuantas - 1, function (x) {
          return x !== w && (x.s[0] === w.s[0] || x.p.charAt(0) === w.p.charAt(0) || x.p.slice(-2) === w.p.slice(-2));
        });
      }
      if (otras.length < cuantas - 1) {
        otras = otras.concat(escoger(r.nivel === 1 ? SIMPLES : P, cuantas - 1 - otras.length, function (x) {
          return x !== w && !contiene(otras, x);
        }));
      }
      $('pregunta').appendChild(el('div', 'palabra-grande', txt(w.p)));
      mezclar([w].concat(otras)).forEach(function (x) {
        $('opciones').appendChild(opcionDibujo(x, w, false, function () {
          preguntaLista(['w_' + w.k, felicitar()]);
        }));
      });
      r.repetir = ['f_palabras'];
      r.voz = r.n === 0 ? ['f_palabras'] : [];
    },

    /* Arma: elige las sílabas en orden para formar la palabra del dibujo. */
    arma: function (r) {
      var lista = r.nivel === 1 ? KINDER : r.nivel === 2 ? TRES : LARGAS;
      var w = nuevaPalabra(r, lista);
      var extra = escoger(TODAS_SILABAS, r.nivel >= 3 ? 2 : 1, function (s) { return !contiene(w.s, s); });
      $('pregunta').appendChild(dibujoGrande(w));
      var fila = el('div', 'palabra-huecos');
      var cajas = w.s.map(function (s) {
        var c = el('div', 'hueco vacio', txt(s));
        fila.appendChild(c);
        return c;
      });
      $('pregunta').appendChild(fila);
      var pos = 0;
      if (w.s.length + extra.length >= 6) $('opciones').className = 'muchas';
      mezclar(w.s.concat(extra)).forEach(function (s) {
        var b = el('button', 'opcion', txt(s));
        prepararFoco(b, function () {
          if (b.classList.contains('usada')) return;
          if (s === w.s[pos]) {
            cajas[pos].className = 'hueco lleno';
            pos++;
            b.classList.add('usada');
            var resto = focosVisibles().filter(function (x) { return x.parentNode.id === 'opciones'; });
            if (pos >= w.s.length) {
              lluviaChica();
              preguntaLista(['w_' + w.k, felicitar()]);
            } else {
              enfocar(masCercano(b, resto), true);
              esperarOK();
              hablar(['s_' + clave(s)]);
            }
          } else {
            var sigue = [].filter.call($('opciones').querySelectorAll('.opcion'), function (x) {
              return x.textContent === txt(w.s[pos]) && !x.classList.contains('usada');
            })[0];
            equivocado(b, null, true, sigue);
          }
        }, function () { hablar(['s_' + clave(s)]); });
        $('opciones').appendChild(b);
      });
      r.repetir = ['w_' + w.k];
      r.voz = (r.n === 0 ? ['f_arma'] : []).concat(r.repetir);
    }
  };

  function nuevaPalabra(r, lista) {
    var libres = lista.filter(function (w) { return !contiene(r.usadas, w.k); });
    if (!libres.length) libres = lista;
    var w = azar(libres);
    r.usadas.push(w.k);
    return w;
  }
  function masCercano(desde, lista) {
    var o = centro(desde), mejor = lista[0], d = Infinity;
    lista.forEach(function (x) {
      var p = centro(x), dd = Math.abs(p.x - o.x) + Math.abs(p.y - o.y);
      if (dd < d) { d = dd; mejor = x; }
    });
    return mejor;
  }

  function terminarRonda() {
    var r = ronda;
    ronda = null;
    // Modo familia: podio, sin cambiar niveles ni dar estampas.
    if (r.multi) { window.LEO.J.terminar(function () { empezar(r.juego); }); return; }
    $('fin-titulo').textContent = '¡Terminaste!';
    r.aciertos = Math.round(r.aciertos * POR_RONDA / r.total);   // siempre sobre 5 estrellas
    var cont = $('fin-estrellas');
    cont.innerHTML = '';
    for (var i = 0; i < POR_RONDA; i++) {
      var s = el('img', i < r.aciertos ? '' : 'apagada');
      s.src = 'img/_estrella.svg';
      s.style.animationDelay = (0.15 * i) + 's';
      cont.appendChild(s);
    }
    var voz = ['f_fin'];
    var premio = $('fin-premio');
    premio.innerHTML = '';
    var mensaje = '';
    if (r.aciertos >= 3) {
      var libres = P.filter(function (w) { return !contiene(EST.estampas, w.k); });
      if (libres.length) {
        var nueva = azar(libres);
        EST.estampas.push(nueva.k);
        var c = el('div', 'estampa-nueva');
        c.appendChild(img(nueva));
        premio.appendChild(c);
        premio.appendChild(el('span', '', txt(nueva.p)));
        voz.push('f_estampa', 'w_' + nueva.k);
      }
      lluvia();
    }
    if (!EST.flojas) EST.flojas = {};
    EST.flojas[r.juego] = r.aciertos < 2 ? (EST.flojas[r.juego] || 0) + 1 : 0;
    if (EST.flojas[r.juego] >= 2 && nivelDe(r.juego) > 1) {
      // Le está costando: baja un nivel para que practique y no se frustre.
      EST.niveles[r.juego] = nivelDe(r.juego) - 1;
      EST.flojas[r.juego] = 0;
      mensaje = '¡Vamos a practicar en el nivel ' + EST.niveles[r.juego] + '!';
      voz.push('f_otra');
    } else if (r.aciertos >= 4 && nivelDe(r.juego) < NIVEL_MAX) {
      EST.niveles[r.juego] = nivelDe(r.juego) + 1;
      mensaje = '¡Subiste al nivel ' + EST.niveles[r.juego] + '!';
      voz.push('f_nivel');
    } else if (r.aciertos < 3) {
      mensaje = '¡Sigue practicando!';
      voz.push('f_otra');
    }
    // Bloques para «Mi mundo»: uno por estrella (js/mundo.js).
    if (window.LEO.premio) window.LEO.premio(r.aciertos, premio, voz);
    guardar();
    $('fin-mensaje').textContent = mensaje;
    $('otra-vez').alElegir = function () { empezar(r.juego); };
    mostrar('fin', $('otra-vez'));
    hablar(voz);
  }

  /* ---------- Confeti ---------- */
  var COLORES = ['#e53935', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#fb8c00'];
  function lluvia(cuantos) {
    var c = $('confeti');
    for (var i = 0; i < (cuantos || 80); i++) {
      var p = el('i');
      p.style.left = Math.random() * 1920 + 'px';
      p.style.background = azar(COLORES);
      p.style.animationDelay = Math.random() * 0.8 + 's';
      p.style.animationDuration = 1.6 + Math.random() * 1.4 + 's';
      c.appendChild(p);
    }
    setTimeout(function () { c.innerHTML = ''; }, 4000);
  }
  function lluviaChica() { lluvia(30); }

  /* ---------- Inicio y menús ---------- */
  var CATS = {};
  var catActual = null;
  var ultimoItem = {};
  var ultimaTarjeta = null;

  function categoria(id, nombre) {
    if (!CATS[id]) CATS[id] = { id: id, nombre: nombre || id, items: [] };
    else if (nombre) CATS[id].nombre = nombre;
    return CATS[id];
  }
  /* Agrega un juego o actividad a un menú.
   * item: { id, nombre, color, icono (texto) o img (archivo de img/), ronda: true si es de
   * preguntas (PREGUNTAS[id]), abrir: función para las demás, antes(seguir): permiso previo } */
  function agregarJuego(cat, item) {
    categoria(cat).items.push(item);
    if (item.ronda && !contiene(JUEGOS, item.id)) JUEGOS.push(item.id);
  }
  function tarjeta(it) {
    var b = el('button', 'tarjeta');
    b.style.background = it.color;
    b.setAttribute('data-color', it.color);
    var ic = el('span', 't-icono' + (it.icono && it.icono.length > 3 ? ' largo' : ''));
    if (it.img) { var i = el('img', 't-img'); i.src = 'img/' + it.img + '.svg'; ic.appendChild(i); }
    else { ic.textContent = it.icono; ic.style.color = it.tinta || '#263238'; }
    b.appendChild(ic);
    b.appendChild(el('span', 't-nombre', it.nombre));
    b.appendChild(el('span', 't-nivel', it.ronda ? 'Nivel ' + nivelDe(it.id) : (it.nota || '')));
    return b;
  }
  function abrirMenu(id) {
    var c = CATS[id];
    catActual = id;
    $('menu-titulo').textContent = c.titulo ? c.titulo() : c.nombre;
    var cont = $('menu-tarjetas');
    cont.innerHTML = '';
    // Más de 6 juegos: tarjetas chicas en dos renglones.
    cont.className = 'menu' + (c.items.length > 5 ? ' chico' : '') + (c.items.length > 6 ? ' filas' : '');
    var foco = null;
    c.items.forEach(function (it) {
      var b = tarjeta(it);
      prepararFoco(b, function () {
        ultimoItem[id] = it.id;
        var ir = function () { if (it.ronda) empezar(it.id); else it.abrir(); };
        if (it.antes) it.antes(ir); else ir();
      });
      cont.appendChild(b);
      if (ultimoItem[id] === it.id) foco = b;
    });
    mostrar('menu', foco || cont.firstChild);
  }
  function irInicio() {
    catActual = null;
    $('cuenta-estampas').textContent = EST.estampas.length + ' / ' + P.length;
    mostrar('inicio', ultimaTarjeta || document.querySelector('#inicio .tarjeta'));
  }

  [].forEach.call(document.querySelectorAll('#inicio .tarjeta'), function (t) {
    prepararFoco(t, function () {
      ultimaTarjeta = t;
      var c = CATS[t.getAttribute('data-cat')];
      if (!c) return;
      if (c.antes) c.antes(function () { abrirMenu(c.id); }); else abrirMenu(c.id);
    });
  });
  categoria('leer', 'Leer');
  agregarJuego('leer', { id: 'letras', nombre: 'Letras', icono: 'Aa', tinta: '#c62828', color: '#ffcdd2', ronda: true });
  agregarJuego('leer', { id: 'escucha', nombre: 'Escucha', img: '_altavoz', color: '#ffe0b2', ronda: true });
  agregarJuego('leer', { id: 'silabas', nombre: 'Sílabas', icono: 'ma·no', tinta: '#2e7d32', color: '#c8e6c9', ronda: true });
  agregarJuego('leer', { id: 'palabras', nombre: 'Palabras', img: '_libro', color: '#bbdefb', ronda: true });
  agregarJuego('leer', { id: 'arma', nombre: 'Arma', img: '_rompecabezas', color: '#e1bee7', ronda: true });

  function pantallaNueva(id, titulo) {
    var s = el('section', 'pantalla');
    s.id = id;
    var barra = el('div', 'barra');
    var b = el('button', 'boton-redondo nav-atras');
    b.innerHTML = '<svg viewBox="0 0 24 24" width="56" height="56"><path d="M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z" fill="#263238"/></svg>';
    prepararFoco(b, function () { atras(); });
    var h = el('h2', '', titulo);
    barra.appendChild(b); barra.appendChild(h); barra.appendChild(el('span'));
    s.appendChild(barra);
    var cuerpo = el('div', 'cuerpo');
    s.appendChild(cuerpo);
    $('escenario').insertBefore(s, $('confeti'));
    return { raiz: s, barra: barra, titulo: h, cuerpo: cuerpo, atras: b };
  }

  prepararFoco($('ir-album'), function () { abrirAlbum(); });
  prepararFoco($('ir-papas'), function () {
    if (window.LEO.pedirPIN && EST.pin) window.LEO.pedirPIN('Para papás', abrirPapas); else abrirPapas();
  });
  prepararFoco($('menu-volver'), function () { atras(); });
  prepararFoco($('volver'), function () { atras(); });
  prepararFoco($('repetir'), function () { repetir(); });
  prepararFoco($('otra-vez'), function () { /* se asigna al terminar la ronda */ });
  prepararFoco($('fin-inicio'), function () { atras(); });
  prepararFoco($('album-volver'), function () { irInicio(); });
  prepararFoco($('papas-volver'), function () { irInicio(); });

  /* ---------- Álbum de estampas ---------- */
  function abrirAlbum() {
    var rej = $('album-rejilla');
    rej.innerHTML = '';
    $('album-palabra').textContent = '';
    var tengo = P.filter(function (w) { return contiene(EST.estampas, w.k); });
    var faltan = P.filter(function (w) { return !contiene(EST.estampas, w.k); });
    tengo.concat(faltan).forEach(function (w) {
      var mia = contiene(EST.estampas, w.k);
      var b = el('button', 'estampa' + (mia ? '' : ' bloqueada'));
      b.appendChild(img(w));
      prepararFoco(b, function () { if (mia) hablar(['w_' + w.k]); }, function () {
        $('album-palabra').textContent = mia ? txt(w.p) : '?';
        if (mia) hablar(['w_' + w.k]);
      });
      rej.appendChild(b);
    });
    rej.scrollTop = 0;
    mostrar('album', rej.firstChild);
    hablar(['f_album']);
  }

  /* ---------- Papás ---------- */
  var confirmarBorrado = false;
  function etiquetasPapas() {
    $('aj-letra').textContent = 'Letra: ' + (EST.mayus ? 'MAYÚSCULAS' : 'minúsculas');
    $('aj-voz').textContent = 'Voz: ' + (EST.voz ? 'encendida' : 'apagada');
    $('aj-musica').textContent = 'Música de fondo: ' + (EST.musica ? 'encendida' : 'apagada');
    var n = JUEGOS.map(nivelDe);
    var iguales = n.every(function (x) { return x === n[0]; });
    $('aj-nivel').textContent = 'Nivel de los juegos: ' + (iguales ? n[0] : 'cada uno el suyo') + ' (OK: todos al siguiente)';
    if (window.LEO.etiquetasPapas) window.LEO.etiquetasPapas();
    $('aj-borrar').textContent = confirmarBorrado ? '¿Seguro? Pulsa OK otra vez para borrar' : 'Borrar progreso y estampas';
  }
  prepararFoco($('aj-letra'), function () { EST.mayus = !EST.mayus; guardar(); etiquetasPapas(); });
  prepararFoco($('aj-voz'), function () { EST.voz = !EST.voz; guardar(); etiquetasPapas(); });
  prepararFoco($('aj-musica'), function () {
    EST.musica = !EST.musica;
    guardar();
    if (SON) SON.prenderMusica(EST.musica);
    etiquetasPapas();
  });
  prepararFoco($('aj-nivel'), function () {
    // Pone todos los juegos en el mismo nivel: 1 → 2 → 3 → 1
    var n = nivelDe('letras') % NIVEL_MAX + 1;
    JUEGOS.forEach(function (j) { EST.niveles[j] = n; });
    guardar(); etiquetasPapas();
  });
  prepararFoco($('aj-borrar'), function () {
    if (!confirmarBorrado) { confirmarBorrado = true; etiquetasPapas(); return; }
    confirmarBorrado = false;
    EST.estampas = [];
    JUEGOS.forEach(function (j) { EST.niveles[j] = 1; });
    guardar(); etiquetasPapas();
  });
  function abrirPapas() { confirmarBorrado = false; etiquetasPapas(); mostrar('papas'); }

  /* ---------- Para el control desde el celular (js/conexion.js) ---------- */
  window.LEO = {
    focos: focosVisibles,
    pantalla: function () { return pantalla; },
    enfocado: function () { return enfocado; },
    elegir: function (e) { enfocar(e, true); activar(e); },
    mover: mover, atras: atras, repetir: repetir, tecla: tecla,
    // Para los demás módulos (extra.js, papas.js, musica.js, mini.js)
    $: $, el: el, azar: azar, mezclar: mezclar, escoger: escoger, contiene: contiene, clave: clave, txt: txt,
    D: D, P: P, EST: EST, guardar: guardar, nivelDe: nivelDe,
    hablar: hablar, callar: callar, felicitar: felicitar, animar: animar,
    prepararFoco: prepararFoco, enfocar: enfocar, mostrar: mostrar, lluvia: lluvia,
    PREGUNTAS: PREGUNTAS, preguntaLista: preguntaLista, equivocado: equivocado, empezar: empezar, pista: pista,
    esperarOK: esperarOK,
    categoria: categoria, agregarJuego: agregarJuego, abrirMenu: abrirMenu, irInicio: irInicio,
    pantallaNueva: pantallaNueva, TECLAS: TECLAS, ATRAS: ATRAS, abrirPapas: abrirPapas, MUSICA: MUSICA,
    precargar: precargar,
    ronda: function () { return ronda; }
  };

  /* ---------- Arranque ---------- */
  document.addEventListener('click', function () { avisoSonido(false); if (SON) SON.activar(); }, true);
  if (SON) SON.prenderMusica(EST.musica);
  ajustar();
  precargar(['f_hola', 'f_bien1', 'f_bien2', 'f_bien3', 'f_bien4', 'f_bien5', 'f_mal1', 'f_mal2']);
  irInicio();
  hablar(['f_hola']);
  // Si la TV pone la app en segundo plano, se calla.
  document.addEventListener('visibilitychange', function () { if (document.hidden) callar(); });
  document.addEventListener('webOSRelaunch', function () { irInicio(); });
})();
