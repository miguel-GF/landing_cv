const { createApp, ref, computed, onMounted } = Vue;

createApp({
  setup() {
    const docente = ref(null);
    const cargaInicial = ref(false);
    const error = ref(null);
    const fotoUrl = ref("");

    const obtenerIdDesdeURL = () => {
      const params = new URLSearchParams(window.location.search);
      return params.get("id");
    };

    const normalizarFecha = (valor) => {
      const texto = String(valor || "").slice(0, 10);
      return /^\d{4}-\d{2}-\d{2}$/.test(texto) ? texto : "";
    };

    const formatearFecha = (valor) => {
      const fecha = normalizarFecha(valor);
      if (!fecha) return "N/A";

      const [anio, mes, dia] = fecha.split("-");
      return `${dia}/${mes}/${anio}`;
    };

    const edad = computed(() => {
      const fecha = normalizarFecha(docente.value?.fecha_nacimiento);
      if (!fecha) return null;

      const [anio, mes, dia] = fecha.split("-").map(Number);
      const nacimiento = new Date(anio, mes - 1, dia);

      if (Number.isNaN(nacimiento.getTime())) return null;

      const hoy = new Date();
      let años = hoy.getFullYear() - nacimiento.getFullYear();
      const diferenciaMes = hoy.getMonth() - nacimiento.getMonth();

      if (
        diferenciaMes < 0 ||
        (diferenciaMes === 0 && hoy.getDate() < nacimiento.getDate())
      ) {
        años--;
      }

      return años >= 0 ? años : null;
    });

    const completarEstados = (curriculum) => {
      const status = String(curriculum.status || "").toLowerCase();

      if (!curriculum.estado_global) {
        curriculum.estado_global = status === "baja" ? "Baja" : "Activo";
      }

      if (!curriculum.estado_expediente) {
        curriculum.estado_expediente =
          status === "completado" || curriculum.finalizado_fecha
            ? "Cerrado"
            : "Abierto";
      }

      if (curriculum.porcentaje_avance === null || curriculum.porcentaje_avance === undefined) {
        curriculum.porcentaje_avance = 0;
      }
    };

    const cargarFoto = async (curriculum) => {
      const foto = (curriculum.documentos || []).find(
        (documento) => documento.tipo === "foto"
      );

      if (!foto) return;

      try {
        const formData = new FormData();
        formData.append("archivoId", foto.curriculum_docente_archivo_id);

        const response = await axios.post(
          `${window.IPES_CONFIG.apiBaseUrl}/docente/descargar/documento`,
          formData,
          {
            headers: {
              Authorization: `Bearer ${window.IPES_CONFIG.bearerToken}`,
            },
            responseType: "blob",
          }
        );

        fotoUrl.value = window.URL.createObjectURL(new Blob([response.data]));
      } catch (err) {
        console.warn("No se pudo cargar la fotografía del docente:", err);
      }
    };

    const fetchDetalleDocente = async () => {
      const id = obtenerIdDesdeURL();
      try {
        const response = await axios.get(
          `${window.IPES_CONFIG.apiBaseUrl}/docente/cv/${id}`,
          {
            headers: {
              Authorization: `Bearer ${window.IPES_CONFIG.bearerToken}`,
            },
          }
        );

        const { status, mensaje, curriculum } = response.data;

        if (Number(status) !== 200) {
          error.value = mensaje || "Ocurrió un error al cargar el detalle.";
        } else {
          curriculum.documentos = [...(curriculum.documentos || [])].sort(
            (a, b) =>
              String(a.nombre || "").localeCompare(
                String(b.nombre || ""),
                "es",
                { numeric: true, sensitivity: "base" }
              ) ||
              Number(a.curriculum_docente_archivo_id || 0) -
                Number(b.curriculum_docente_archivo_id || 0)
          );
          completarEstados(curriculum);
          docente.value = curriculum;
          cargarFoto(curriculum);
        }

      } catch (err) {
        error.value = "No se pudo conectar con el servidor.";
        console.error("Error al obtener detalle del CV:", err);
      } finally {
        cargaInicial.value = true;
      }
    };

    onMounted(fetchDetalleDocente);

    const abrirFoto = () => {
      if (!fotoUrl.value) return;
      bootstrap.Modal.getOrCreateInstance(
        document.getElementById("modalFotoDetalle")
      ).show();
    };

    const descargarDocumento = async (archivoId, nombreArchivo) => {
      try {
        const formData = new FormData();
        formData.append("archivoId", archivoId)
        const response = await axios.post(
          `${window.IPES_CONFIG.apiBaseUrl}/docente/descargar/documento`,
          formData,
          {
            headers: {
              Authorization: `Bearer ${window.IPES_CONFIG.bearerToken}`,
            },
            responseType: "blob",
          }
        );

        // Crear un blob y simular la descarga
        const blob = new Blob([response.data]);
        const url = window.URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = url;
        link.download = nombreArchivo || "archivo.pdf";
        document.body.appendChild(link);
        link.click();

        window.URL.revokeObjectURL(url);
        document.body.removeChild(link);
      } catch (error) {
        console.error("Error al descargar el archivo:", error);
        alert("No se pudo descargar el archivo.");
      }
    };


    return {
      docente,
      error,
      cargaInicial,
      fotoUrl,
      edad,
      formatearFecha,
      abrirFoto,
      descargarDocumento
    };
  }
}).mount("#app");
