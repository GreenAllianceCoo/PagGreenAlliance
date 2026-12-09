/*
 * Service worker de Green Alliance: carné instalable y disponible sin internet
 * (función 5 del plan aprobado el 2026-12-04).
 *
 * Qué hace, y nada más:
 * - /cuenta/carne: red primero. Si hay internet se muestra lo del servidor y se
 *   guarda una copia en este teléfono; si no hay, se muestra la última copia
 *   (máximo 30 días). Si el servidor manda a /ingresar (sesión cerrada o
 *   vencida), la copia se borra.
 * - Archivos de /_next/static (CSS y JS con huella, nunca cambian) y la foto del
 *   carné: se guardan cuando el carné los pide, para que se vea igual sin internet.
 * - Otras páginas de /cuenta sin internet: una página genérica «Sin conexión».
 * - Nada más pasa por aquí: el resto del sitio y todas las peticiones de datos
 *   van directo a la red, como sin service worker.
 *
 * Al cerrar sesión, /ingresar borra estas copias (components/carne/LimpiarCarneGuardado.tsx).
 * Sin sintaxis nueva: debe correr en Safari 14.
 */
var VERSION = "v1";
var CACHE_CARNE = "ga-carne-" + VERSION;
var CACHE_BASE = "ga-base-" + VERSION;
var RUTA_CARNE = "/cuenta/carne";
var PAGINA_SIN_CONEXION = "/sin-conexion.html";
var MAX_DIAS = 30;
var CABECERA_GUARDADO = "x-ga-guardado";

self.addEventListener("install", function (evento) {
  evento.waitUntil(
    caches
      .open(CACHE_BASE)
      .then(function (cache) {
        return cache.addAll([PAGINA_SIN_CONEXION, "/pwa/icono-192.png"]);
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
              return n.indexOf("ga-") === 0 && n !== CACHE_CARNE && n !== CACHE_BASE;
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

// Mensajes de la página: guardar el carné ahora (también si se llegó por un enlace
// interno, que no pasa por aquí como navegación) o borrarlo (al cerrar sesión).
self.addEventListener("message", function (evento) {
  var tipo = evento.data && evento.data.tipo;
  if (tipo === "borrar-carne") {
    evento.waitUntil(caches.delete(CACHE_CARNE));
  } else if (tipo === "guardar-carne") {
    evento.waitUntil(guardarCarneCompleto());
  }
});

/** Pide el carné con la sesión, lo guarda y guarda los CSS/JS, imágenes y la foto que usa. */
function guardarCarneCompleto() {
  return fetch(RUTA_CARNE, { credentials: "same-origin", redirect: "follow" }).then(function (respuesta) {
    if (respuesta.redirected || !respuesta.ok || !esCarne(new URL(respuesta.url))) {
      return caches.delete(CACHE_CARNE);
    }
    return respuesta
      .clone()
      .text()
      .then(function (html) {
        return conFecha(respuesta).then(function (conF) {
          return caches.open(CACHE_CARNE).then(function (cache) {
            var recursos = enlacesDelCarne(html);
            return cache.put(RUTA_CARNE, conF).then(function () {
              return Promise.all(
                recursos.map(function (u) {
                  var propio = u.indexOf("/") === 0;
                  var pet = new Request(u, propio ? { credentials: "same-origin" } : { mode: "no-cors", credentials: "omit" });
                  return fetch(pet)
                    .then(function (r) {
                      if (r && (r.ok || r.type === "opaque")) return cache.put(pet, r);
                    })
                    .catch(function () {});
                }),
              );
            });
          });
        });
      });
  });
}

/** CSS/JS e imágenes del sitio, y la foto firmada de Supabase, que aparecen en el HTML del carné. */
function enlacesDelCarne(html) {
  var vistos = {};
  var salida = [];
  var patrones = [/(\/_next\/static\/[^"'\s)\\]+)/g, /(\/logos\/[^"'\s)\\]+)/g, /(\/_next\/image\?[^"'\s\\]+)/g, /(https:\/\/[^"'\s\\]+\/storage\/v1\/object\/[^"'\s\\]+)/g];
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
  return salida.slice(0, 80);
}

function esCarne(url) {
  return url.origin === self.location.origin && (url.pathname === RUTA_CARNE || url.pathname === RUTA_CARNE + "/");
}

/** Copia de la respuesta con la fecha en que se guardó. */
function conFecha(respuesta) {
  return respuesta.blob().then(function (cuerpo) {
    var cabeceras = new Headers(respuesta.headers);
    cabeceras.set(CABECERA_GUARDADO, String(Date.now()));
    return new Response(cuerpo, { status: respuesta.status, statusText: respuesta.statusText, headers: cabeceras });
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

function pedirCarne(peticion) {
  return fetch(peticion)
    .then(function (respuesta) {
      var final = new URL(respuesta.url || peticion.url);
      if (respuesta.type === "opaqueredirect" || (respuesta.redirected && !esCarne(final))) {
        // Sin sesión (o cuenta inactiva): no se deja ninguna copia.
        caches.delete(CACHE_CARNE);
        return respuesta;
      }
      if (respuesta.ok && esCarne(final)) {
        var copia = respuesta.clone();
        conFecha(copia).then(function (conF) {
          return caches.open(CACHE_CARNE).then(function (cache) {
            return cache.put(RUTA_CARNE, conF);
          });
        });
      }
      return respuesta;
    })
    .catch(function () {
      return caches.open(CACHE_CARNE).then(function (cache) {
        return cache.match(RUTA_CARNE).then(function (guardada) {
          if (guardada && vigente(guardada)) return guardada;
          if (guardada) cache.delete(RUTA_CARNE);
          return sinConexion();
        });
      });
    });
}

/** CSS/JS con huella y la foto del carné: guardados la primera vez que el carné los pide. */
function recursoDelCarne(peticion) {
  return caches.open(CACHE_CARNE).then(function (cache) {
    return cache.match(peticion).then(function (guardado) {
      var red = fetch(peticion)
        .then(function (respuesta) {
          if (respuesta && (respuesta.ok || respuesta.type === "opaque")) cache.put(peticion, respuesta.clone());
          return respuesta;
        })
        .catch(function () {
          return guardado || Response.error();
        });
      // Los archivos con huella nunca cambian: si ya están, se usan sin esperar a la red.
      return guardado || red;
    });
  });
}

self.addEventListener("fetch", function (evento) {
  var peticion = evento.request;
  if (peticion.method !== "GET") return;
  var url = new URL(peticion.url);

  if (peticion.mode === "navigate") {
    if (esCarne(url)) {
      evento.respondWith(pedirCarne(peticion));
      return;
    }
    // Otras páginas de la cuenta: red normal; solo sin internet se muestra «Sin conexión».
    if (url.origin !== self.location.origin || url.pathname.indexOf("/cuenta") !== 0) return;
    evento.respondWith(
      fetch(peticion).catch(function () {
        return sinConexion();
      }),
    );
    return;
  }

  // Ícono de la página «Sin conexión»: guardado al instalar, se sirve desde ahí.
  if (url.origin === self.location.origin && url.pathname === "/pwa/icono-192.png") {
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
        var deCarne = false;
        try {
          deCarne = !!cliente && esCarne(new URL(cliente.url));
        } catch (e) {
          deCarne = false;
        }
        return deCarne ? recursoDelCarne(peticion) : fetch(peticion);
      }),
    );
    return;
  }

  var desdeCarne = false;
  try {
    desdeCarne = esCarne(new URL(peticion.referrer));
  } catch (e) {
    desdeCarne = false;
  }
  if (!desdeCarne) return;

  var mismoSitio = url.origin === self.location.origin;
  var estatico = mismoSitio && url.pathname.indexOf("/_next/static/") === 0;
  var imagenPropia = mismoSitio && peticion.destination === "image";
  if (estatico || imagenPropia) {
    evento.respondWith(recursoDelCarne(peticion));
  }
});
