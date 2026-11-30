// v2026-11-29 · búsqueda por nombre, folio y correo institucional
console.info("ver-curriculums v2026-11-29");
// 1. Configuración Global de Axios
// Esto asegura que TODAS las peticiones lleven el token y apunten a tu servidor
const { apiBaseUrl, bearerToken, sessionDurationMinutes } = window.IPES_CONFIG;

axios.defaults.baseURL = `${apiBaseUrl}/`;
axios.defaults.headers.common["Authorization"] = `Bearer ${bearerToken}`;
axios.defaults.headers.post["Content-Type"] = "application/json";

const CLAVE_SESION_CURRICULUMS = window.IPES_CONFIG.sessionStorageKey;
const DURACION_SESION_MS = sessionDurationMinutes * 60 * 1000;

function leerSesionCurriculums() {
  try {
    const sesionGuardada = JSON.parse(
      localStorage.getItem(CLAVE_SESION_CURRICULUMS)
    );

    if (sesionGuardada && Number(sesionGuardada.expiraEn) > Date.now()) {
      return sesionGuardada;
    }

    localStorage.removeItem(CLAVE_SESION_CURRICULUMS);
  } catch (error) {
    console.warn("No se pudo leer la sesion local:", error);
  }

  return null;
}

function guardarSesionCurriculums() {
  localStorage.setItem(
    CLAVE_SESION_CURRICULUMS,
    JSON.stringify({ expiraEn: Date.now() + DURACION_SESION_MS })
  );
}

function borrarSesionCurriculums() {
  localStorage.removeItem(CLAVE_SESION_CURRICULUMS);
}

const { createApp } = Vue;

// Cache de fotografias de docentes para no descargarlas mas de una vez.
const fotosCache = new Map();
const fotosPendientes = new Map();
let observadorFotos = null;

async function obtenerFotoUrl(archivoId) {
  const id = String(archivoId ?? "");

  if (!id) {
    throw new Error("El docente no tiene fotografía.");
  }

  if (fotosCache.has(id)) {
    return fotosCache.get(id);
  }

  if (fotosPendientes.has(id)) {
    return fotosPendientes.get(id);
  }

  const promesa = (async () => {
    const formData = new FormData();
    formData.append("archivoId", id);

    const response = await axios.post("docente/descargar/documento", formData, {
      responseType: "blob",
    });

    const url = window.URL.createObjectURL(response.data);
    fotosCache.set(id, url);
    return url;
  })().finally(() => fotosPendientes.delete(id));

  fotosPendientes.set(id, promesa);

  return promesa;
}

async function cargarFotoAvatar(elemento) {
  const archivoId = elemento.dataset.archivoId;
  if (!archivoId) return;

  try {
    const url = await obtenerFotoUrl(archivoId);
    elemento.src = url;
    elemento.classList.add("cargada");
  } catch (error) {
    console.warn("No se pudo cargar la foto del docente:", error);
  }
}

function observarFoto(elemento) {
  if (!("IntersectionObserver" in window)) {
    cargarFotoAvatar(elemento);
    return;
  }

  if (!observadorFotos) {
    observadorFotos = new IntersectionObserver(
      (entradas) => {
        entradas.forEach((entrada) => {
          if (!entrada.isIntersecting) return;
          observadorFotos.unobserve(entrada.target);
          cargarFotoAvatar(entrada.target);
        });
      },
      { rootMargin: "200px" }
    );
  }

  observadorFotos.observe(elemento);
}

const app = createApp({
  data() {
    return {
      // --- Control de Acceso (Modal) ---
      autenticado: Boolean(leerSesionCurriculums()),
      cargandoLogin: false,
      errorLogin: "",
      temporizadorSesion: null,
      login: {
        user: "",
        password: "",
      },

      // --- Datos de la página ---
      curriculums: [],
      curriculumsFiltrados: [], // Para la búsqueda local
      busqueda: "",
      cargaInicial: false,

      // --- Acciones admin ---
      docentePassword: null,
      passwordGenerada: "",
      passwordCopiada: false,
      faltantesAdmin: [],
      fotoAmpliada: null,
      fotoCargando: false,
    };
  },
  methods: {
    iniciarTemporizadorSesion() {
      const sesion = leerSesionCurriculums();

      if (!sesion) {
        this.cerrarSesion();
        return;
      }

      clearTimeout(this.temporizadorSesion);
      this.temporizadorSesion = setTimeout(() => {
        this.cerrarSesion("La sesion expiro. Inicia sesion nuevamente.");
      }, Math.max(0, Number(sesion.expiraEn) - Date.now()));
    },

    validarSesion() {
      if (leerSesionCurriculums()) {
        if (!this.autenticado) {
          this.autenticado = true;
          this.obtenerCurriculums();
        }
        this.iniciarTemporizadorSesion();
      } else if (this.autenticado) {
        this.cerrarSesion("La sesion expiro. Inicia sesion nuevamente.");
      }
    },

    cerrarSesion(mensaje = "") {
      borrarSesionCurriculums();
      clearTimeout(this.temporizadorSesion);
      this.temporizadorSesion = null;
      this.autenticado = false;
      this.curriculums = [];
      this.curriculumsFiltrados = [];
      this.cargaInicial = false;
      this.busqueda = "";
      this.login.user = "";
      this.login.password = "";
      this.errorLogin = mensaje;
    },

    /**
     * Intento de login al modal
     */
    async intentarLogin() {
      if (!this.login.user || !this.login.password) {
        this.errorLogin = "Ingresa usuario y contraseña.";
        return;
      }

      this.cargandoLogin = true;
      this.errorLogin = "";

      try {
        // Petición al endpoint de validación
        // Como ya configuramos baseURL arriba, solo pones el nombre del endpoint
        const response = await axios.post("auth/login/portalcv", {
          usuario: this.login.user,
          password: sha256(this.login.password),
        });

        if (response.data === true || response.data.success === true) {
          guardarSesionCurriculums();
          this.autenticado = true;
          this.iniciarTemporizadorSesion();
          // Si el login es exitoso, traemos los documentos
          this.obtenerCurriculums();
        } else {
          this.errorLogin = "Credenciales incorrectas.";
        }
      } catch (error) {
        console.error("Error en Login:", error);
        this.errorLogin = "Error de conexión con el servidor.";
      } finally {
        this.cargandoLogin = false;
      }
    },

    /**
     * Obtener la lista de currículums (Solo tras autenticarse)
     */
    async obtenerCurriculums() {
      try {
        // Esta petición ya llevará el Bearer Token automáticamente.
        // El API devuelve solo los que tienen historico = 0.
        const response = await axios.get("docente/cvs");
        const curriculumsOrdenados = [...(response.data.curriculums || [])].sort(
          (a, b) => {
            const fechaA = Date.parse(
              String(a.registro_fecha || "").replace(" ", "T")
            ) || 0;
            const fechaB = Date.parse(
              String(b.registro_fecha || "").replace(" ", "T")
            ) || 0;

            return (
              fechaB - fechaA ||
              Number(b.curriculum_docente_id || 0) -
                Number(a.curriculum_docente_id || 0)
            );
          }
        );

        this.curriculums = curriculumsOrdenados;
        this.filtrarDocentes();
      } catch (error) {
        console.error("Error al cargar datos:", error);
        alert("Error al obtener la información de la API.");
      } finally {
        this.cargaInicial = true;
      }
    },

    /**
     * Filtro dinámico por nombre, folio o correo institucional.
     */
    filtrarDocentes() {
      const normalizar = (valor) =>
        String(valor ?? "")
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .trim();

      const query = normalizar(this.busqueda);

      this.curriculumsFiltrados = this.curriculums.filter((docente) => {
        if (!query) return true;

        return [
          docente.nombre,
          docente.folio,
          docente.correo_institucional,
        ].some((campo) => normalizar(campo).includes(query));
      });
    },

    verDetalle(id) {
      window.location.href = `detalle-archivos.html?id=${id}`;
    },

    async copiarTexto(valor) {
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(valor);
          return true;
        }
      } catch (error) {
        // Continuar con el metodo alternativo.
      }

      try {
        // El textarea debe quedar dentro del modal abierto para que el
        // focus trap de Bootstrap no pierda la seleccion.
        const modalAbierto = document.querySelector(".modal.show");
        const contenedor = modalAbierto || document.body;
        const input = document.createElement("textarea");

        input.value = valor;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.top = "0";
        input.style.left = "0";
        input.style.width = "1px";
        input.style.height = "1px";
        input.style.padding = "0";
        input.style.border = "0";
        input.style.opacity = "0";

        contenedor.appendChild(input);
        input.focus();
        input.select();
        input.setSelectionRange(0, input.value.length);

        const copiado = document.execCommand("copy");
        contenedor.removeChild(input);
        return copiado;
      } catch (error) {
        return false;
      }
    },

    async generarPassword(docente) {
      const nombre = docente.nombre || docente.correo_institucional || "docente";
      if (
        !window.confirm(
          `¿Generar una nueva contraseña para ${nombre}? La contraseña anterior dejará de funcionar.`
        )
      ) {
        return;
      }

      try {
        const response = await axios.post(
          `docente/cv/${docente.curriculum_docente_id}/password`
        );

        if (Number(response.data.status) !== 200) {
          throw new Error(response.data.mensaje || "No se pudo generar la contraseña.");
        }

        this.docentePassword = docente;
        this.passwordGenerada = response.data.password;
        this.passwordCopiada = false;
        docente.tiene_password = true;

        bootstrap.Modal.getOrCreateInstance(
          document.getElementById("modalPasswordAdmin")
        ).show();
      } catch (error) {
        alert(
          error.response?.data?.mensaje ||
            error.message ||
            "No se pudo generar la contraseña."
        );
      }
    },

    async copiarPasswordAdmin() {
      if (!this.passwordGenerada) return;

      const copiado = await this.copiarTexto(this.passwordGenerada);
      this.passwordCopiada = copiado;

      if (!copiado) {
        alert("No se pudo copiar automáticamente. Selecciona la contraseña y cópiala manualmente.");
      }
    },

    async cerrarCV(docente) {
      const nombre = docente.nombre || docente.correo_institucional || "docente";
      if (!window.confirm(`¿Cerrar el CV de ${nombre}?`)) return;

      try {
        const response = await axios.post(
          `docente/cv/${docente.curriculum_docente_id}/finalizar`
        );

        if (Number(response.data.status) === 422) {
          this.faltantesAdmin = response.data.faltantes || [];
          bootstrap.Modal.getOrCreateInstance(
            document.getElementById("modalFaltantesAdmin")
          ).show();
          return;
        }

        if (Number(response.data.status) !== 200) {
          throw new Error(response.data.mensaje || "No se pudo cerrar el CV.");
        }

        docente.status = "Completado";
        docente.estado_expediente = "Cerrado";
        docente.porcentaje_avance = 100;
        docente.finalizado_fecha =
          response.data.curriculum?.finalizado_fecha || new Date().toISOString();
      } catch (error) {
        alert(
          error.response?.data?.mensaje ||
            error.message ||
            "No se pudo cerrar el CV."
        );
      }
    },

    async reabrirCV(docente) {
      const nombre = docente.nombre || docente.correo_institucional || "docente";
      if (!window.confirm(`¿Reabrir el CV de ${nombre}?`)) return;

      try {
        const response = await axios.post(
          `docente/cv/${docente.curriculum_docente_id}/reabrir`
        );

        if (Number(response.data.status) !== 200) {
          throw new Error(response.data.mensaje || "No se pudo reabrir el CV.");
        }

        docente.status = "Activo";
        docente.estado_expediente = "Abierto";
        docente.finalizado_fecha = null;
      } catch (error) {
        alert(
          error.response?.data?.mensaje ||
            error.message ||
            "No se pudo reabrir el CV."
        );
      }
    },

    /**
     * Muestra la fotografia del docente en grande dentro de un modal.
     */
    async abrirFoto(docente) {
      if (!docente?.foto) return;

      this.fotoCargando = true;
      this.fotoAmpliada = {
        nombre: docente.nombre || docente.correo_institucional || "Docente",
        url: "",
      };

      const modal = bootstrap.Modal.getOrCreateInstance(
        document.getElementById("modalFotoAdmin")
      );
      modal.show();

      try {
        const url = await obtenerFotoUrl(
          docente.foto.curriculum_docente_archivo_id
        );
        this.fotoAmpliada = { ...this.fotoAmpliada, url };
      } catch (error) {
        modal.hide();
        alert("No se pudo cargar la fotografía del docente.");
      } finally {
        this.fotoCargando = false;
      }
    },
  },
  mounted() {
    if (this.autenticado) {
      this.iniciarTemporizadorSesion();
      this.obtenerCurriculums();
    }

    window.addEventListener("focus", this.validarSesion);
  },
  beforeUnmount() {
    clearTimeout(this.temporizadorSesion);
    window.removeEventListener("focus", this.validarSesion);

    if (observadorFotos) {
      observadorFotos.disconnect();
      observadorFotos = null;
    }

    fotosCache.forEach((url) => window.URL.revokeObjectURL(url));
    fotosCache.clear();
  },
});

app.directive("foto", {
  mounted(elemento, binding) {
    elemento.dataset.archivoId = binding.value ?? "";
    observarFoto(elemento);
  },
  beforeUnmount(elemento) {
    if (observadorFotos) observadorFotos.unobserve(elemento);
  },
});

app.mount("#app");
