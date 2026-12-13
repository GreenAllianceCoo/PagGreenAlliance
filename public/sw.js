/*
 * Service worker de Green Alliance: la cuenta del asociado como app instalable
 * (amplía el carné instalable de la función 5 del plan aprobado el 2026-12-04).
 *
 * Qué hace, y nada más:
 * - Páginas de /cuenta (inicio, carné, beneficios, perfil, solicitar…): red
 *   primero. Si hay internet se muestra lo del servidor y se guarda una copia en
 *   este teléfono; si no hay, se muestra la última copia de esa página (máximo
 *   30 días). Si el servidor manda fuera de /cuenta (sesión cerrada o vencida,
 *   cuenta inactiva o en pausa), se borran TODAS las copias.
 * - Archivos de /_next/static (CSS y JS con huella, nunca cambian), imágenes del
 *   sitio y la foto del carné que piden esas páginas: se guardan para que la
 *   copia se vea igual sin internet.
 * - Cualquier otra página del sitio sin internet: la página genérica «Sin conexión».
 *   Nunca se guarda una copia de /admin, /asesor, /convenio ni de la parte pública.
 * - Las peticiones de datos (Server Actions, RSC, Supabase) van directo a la red.
 *
 * Cada pantalla de /cuenta llega con la cabecera x-ga-usuario (huella de quién
 * tiene la sesión, la pone proxy.ts). Las copias guardadas son SIEMPRE de una
 * sola persona: si llega una pantalla de otra, primero se borra todo lo de la
 * anterior; y sin internet solo se muestra una copia de esa misma persona.
 *
 * Al cerrar sesión, /ingresar borra estas copias (components/app/LimpiarDatosGuardados.tsx).
 * Sin sintaxis nueva: debe correr en Safari 12–14.
 */
// v4: copias ligadas a quien tiene la sesión. Subir la versión borra todas las copias viejas.
var VERSION = "v4";
var CACHE_PAGINAS = "ga-cuenta-paginas-" + VERSION;
var CACHE_RECURSOS = "ga-cuenta-recursos-" + VERSION;
var CACHE_BASE = "ga-base-" + VERSION;
var PAGINA_SIN_CONEXION = "/sin-conexion.html";
var ICONO = "/pwa/icono-blanco-192.png";
var MAX_DIAS = 30;
var MAX_RECURSOS = 400;
var CABECERA_GUARDADO = "x-ga-guardado";
var CABECERA_USUARIO = "x-ga-usuario";
// Dentro de CACHE_PAGINAS: de quién son las copias (se borra junto con ellas).
var LLAVE_DUENO = "/__ga-dueno-de-las-copias";
// Rutas de /cuenta que no son pantallas (descargas): nunca se guardan.
var EXCLUIDAS = ["/cuenta/carne/pdf"];

self.addEventListener("install", function (evento) {
  evento.waitUntil(
    caches
      .open(CACHE_BASE)
      .then(function (cache) {
        return cache.addAll([PAGINA_SIN_CONEXION, ICONO]);
      })
      .then(function () {
        return self.skipWaiting();
      }),
  );
});

self.addEventListener("activate", function (evento) {
  evento.waitUntil(
    caches
      .keys()
      .then(function (nombres) {
        return Promise.all(
          nombres
            .filter(function (n) {
              return n.indexOf("ga-") === 0 && n !== CACHE_PAGINAS && n !== CACHE_RECURSOS && n !== CACHE_BASE;
            })
            .map(function (n) {
              return caches.delete(n);
            }),
        );
      })
      .then(function () {
        return self.clients.claim();
      }),
  );
});

/** Borra todo lo guardado de la cuenta (al cerrar sesión o si la sesión ya no sirve). */
function borrarCuenta() {
  return Promise.all([caches.delete(CACHE_PAGINAS), caches.delete(CACHE_RECURSOS)]);
}

// Mensajes de la página: guardar una pantalla ahora (al llegar por un enlace
// interno no pasa por aquí como navegación) o borrar todo (al cerrar sesión).
self.addEventListener("message", function (evento) {
  var datos = evento.data || {};
  if (datos.tipo === "borrar-cuenta" || datos.tipo === "borrar-carne") {
    evento.waitUntil(borrarCuenta());
  } else if (datos.tipo === "guardar-pagina" && typeof datos.ruta === "string") {
    var url;
    try {
      url = new URL(datos.ruta, self.location.origin);
    } catch (e) {
      return;
    }
    if (esCuenta(url)) evento.waitUntil(guardarPaginaCompleta(url.pathname));
  } else if (datos.tipo === "guardar-carne") {
    evento.waitUntil(guardarPaginaCompleta("/cuenta/carne"));
  }
});

function esCuenta(url) {
  if (url.origin !== self.location.origin) return false;
  var p = url.pathname;
  if (p !== "/cuenta" && p.indexOf("/cuenta/") !== 0) return false;
  for (var i = 0; i < EXCLUIDAS.length; i++) {
    if (p === EXCLUIDAS[i] || p.indexOf(EXCLUIDAS[i] + "/") === 0) return false;
  }
  return true;
}

/** Llave de la copia: solo la ruta, sin parámetros ni barra final. */
function llave(pathname) {
  return pathname.length > 1 && pathname.charAt(pathname.length - 1) === "/" ? pathname.slice(0, -1) : pathname;
}

/** Pide una pantalla con la sesión, la guarda y guarda los CSS/JS, imágenes y la foto que usa. */
function guardarPaginaCompleta(pathname) {
  return fetch(pathname, { credentials: "same-origin", redirect: "follow" })
    .then(function (respuesta) {
      if (respuesta.redirected && !esCuenta(new URL(respuesta.url))) return borrarCuenta();
      if (!respuesta.ok || !esCuenta(new URL(respuesta.url))) return;
      return respuesta
        .clone()
        .text()
        .then(function (html) {
          return guardarCopia(pathname, respuesta).then(function (guardada) {
            if (guardada) return guardarRecursos(enlacesDeLaPagina(html));
          });
        });
    })
    .catch(function () {});
}

function guardarRecursos(urls) {
  return caches.open(CACHE_RECURSOS).then(function (cache) {
    return Promise.all(
      urls.map(function (u) {
        var propio = u.indexOf("/") === 0;
        var pet = new Request(u, propio ? { credentials: "same-origin" } : { mode: "no-cors", credentials: "omit" });
        return cache.match(pet).then(function (ya) {
          if (ya) return;
          return fetch(pet)
            .then(function (r) {
              if (r && (r.ok || r.type === "opaque")) return cache.put(pet, r);
            })
            .catch(function () {});
        });
      }),
    ).then(function () {
      return podarRecursos(cache);
    });
  });
}

/** Cada despliegue trae CSS/JS con otra huella: si se acumulan muchos, se empieza de cero. */
function podarRecursos(cache) {
  return cache.keys().then(function (llaves) {
    if (llaves.length > MAX_RECURSOS) return caches.delete(CACHE_RECURSOS);
  });
}

/** CSS/JS e imágenes del sitio, y la foto firmada de Supabase, que aparecen en el HTML. */
function enlacesDeLaPagina(html) {
  var vistos = {};
  var salida = [];
  var patrones = [
    /(\/_next\/static\/[^"'\s)\\]+)/g,
    /(\/logos\/[^"'\s)\\]+)/g,
    /(\/_next\/image\?[^"'\s\\]+)/g,
    /(https:\/\/[^"'\s\\]+\/storage\/v1\/object\/[^"'\s\\]+)/g,
  ];
  for (var i = 0; i < patrones.length; i++) {
    var m;
    while ((m = patrones[i].exec(html)) !== null) {
      var u = m[1].replace(/&amp;/g, "&");
      if (!vistos[u]) {
        vistos[u] = true;
        salida.push(u);
      }
    }
  }
  return salida.slice(0, 120);
}

/** De quién son las copias guardadas ("" si no hay ninguna). */
function duenoActual() {
  return caches.open(CACHE_PAGINAS).then(function (cache) {
    return cache.match(LLAVE_DUENO).then(function (r) {
      return r ? r.text() : "";
    });
  });
}

/**
 * Antes de guardar algo de `usuario`: si las copias son de otra persona (otra
 * sesión en este teléfono), se borran todas, también la foto del carné.
 */
function asegurarDueno(usuario) {
  return duenoActual().then(function (dueno) {
    if (dueno === usuario) return;
    return borrarCuenta()
      .then(function () {
        return caches.open(CACHE_PAGINAS);
      })
      .then(function (cache) {
        return cache.put(LLAVE_DUENO, new Response(usuario, { headers: { "Content-Type": "text/plain" } }));
      });
  });
}

/** Guarda una copia de la respuesta con la fecha en que se guardó, solo si dice de quién es. */
function guardarCopia(pathname, respuesta) {
  var usuario = respuesta.headers.get(CABECERA_USUARIO);
  if (!usuario) return Promise.resolve(false);
  return asegurarDueno(usuario).then(function () {
    return respuesta.blob().then(function (cuerpo) {
      var cabeceras = new Headers(respuesta.headers);
      cabeceras.set(CABECERA_GUARDADO, String(Date.now()));
      var copia = new Response(cuerpo, { status: respuesta.status, statusText: respuesta.statusText, headers: cabeceras });
      return caches.open(CACHE_PAGINAS).then(function (cache) {
        return cache.put(llave(pathname), copia).then(function () {
          return true;
        });
      });
    });
  });
}

function vigente(respuesta) {
  var guardado = Number(respuesta.headers.get(CABECERA_GUARDADO) || 0);
  return guardado > 0 && Date.now() - guardado < MAX_DIAS * 24 * 60 * 60 * 1000;
}

function sinConexion() {
  return caches.match(PAGINA_SIN_CONEXION).then(function (r) {
    return r || new Response("Sin conexión", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  });
}

function pedirPaginaCuenta(peticion, url) {
  return fetch(peticion)
    .then(function (respuesta) {
      var final = new URL(respuesta.url || peticion.url);
      if (respuesta.type === "opaqueredirect" || (respuesta.redirected && !esCuenta(final))) {
        // Sin sesión, cuenta inactiva o en pausa: no se deja ninguna copia.
        borrarCuenta();
        return respuesta;
      }
      if (respuesta.ok && esCuenta(final)) {
        guardarCopia(url.pathname, respuesta.clone()).catch(function () {});
      }
      return respuesta;
    })
    .catch(function () {
      // Sin internet: solo la copia de la persona dueña de las copias (la última
      // que abrió la cuenta con internet en este teléfono), nunca la de otra.
      return Promise.all([caches.open(CACHE_PAGINAS), duenoActual()]).then(function (r) {
        var cache = r[0];
        var dueno = r[1];
        var k = llave(url.pathname);
        return cache.match(k).then(function (guardada) {
          var deEsaPersona = guardada && dueno && guardada.headers.get(CABECERA_USUARIO) === dueno;
          if (deEsaPersona && vigente(guardada)) return guardada;
          if (guardada) cache.delete(k);
          return sinConexion();
        });
      });
    });
}

/** CSS/JS con huella e imágenes de la cuenta: si ya están guardados se usan sin esperar a la red. */
function recursoDeCuenta(peticion) {
  return caches.open(CACHE_RECURSOS).then(function (cache) {
    return cache.match(peticion).then(function (guardado) {
      if (guardado) return guardado;
      return fetch(peticion).then(function (respuesta) {
        if (respuesta && (respuesta.ok || respuesta.type === "opaque")) cache.put(peticion, respuesta.clone());
        return respuesta;
      });
    });
  });
}

function desdeCuenta(texto) {
  try {
    return esCuenta(new URL(texto));
  } catch (e) {
    return false;
  }
}

self.addEventListener("fetch", function (evento) {
  var peticion = evento.request;
  if (peticion.method !== "GET") return;
  var url = new URL(peticion.url);
  var mismoSitio = url.origin === self.location.origin;

  if (peticion.mode === "navigate") {
    if (esCuenta(url)) {
      evento.respondWith(pedirPaginaCuenta(peticion, url));
      return;
    }
    // Resto del sitio: red normal, sin copias; solo sin internet se muestra «Sin conexión».
    if (!mismoSitio) return;
    evento.respondWith(
      fetch(peticion).catch(function () {
        return sinConexion();
      }),
    );
    return;
  }

  // Ícono de la página «Sin conexión»: guardado al instalar.
  if (mismoSitio && url.pathname === ICONO) {
    evento.respondWith(
      caches.match(peticion).then(function (guardado) {
        return guardado || fetch(peticion);
      }),
    );
    return;
  }

  // Foto del carné (enlace firmado de Supabase Storage, otro dominio): el navegador
  // no dice desde qué página se pidió, así que se mira la pestaña que la pide.
  if (peticion.destination === "image" && url.pathname.indexOf("/storage/v1/object/") !== -1) {
    evento.respondWith(
      self.clients.get(evento.clientId).then(function (cliente) {
        return cliente && desdeCuenta(cliente.url) ? recursoDeCuenta(peticion) : fetch(peticion);
      }),
    );
    return;
  }

  if (!mismoSitio || !desdeCuenta(peticion.referrer)) return;
  var estatico = url.pathname.indexOf("/_next/static/") === 0;
  var imagenPropia = peticion.destination === "image";
  if (estatico || imagenPropia) {
    evento.respondWith(recursoDeCuenta(peticion));
  }
});
