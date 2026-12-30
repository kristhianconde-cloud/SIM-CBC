/* ==========================================================================
   SIGECA - PÁGINA PLAN DE ESTUDIOS (Excel Programas y Estadísticas)
   ========================================================================== */
import { db } from "../services/db.js?v=20261230.PROPUESTA_A_STITCH";

// Helper para extraer valor numérico del porcentaje de virtualidad
function parseVirtualidadPct(p) {
  if (!p || p.porcentajeVirtualidad === undefined || p.porcentajeVirtualidad === null) return null;
  const raw = String(p.porcentajeVirtualidad).trim().replace(/%/g, "").replace(",", ".");
  if (raw === "") return null;
  const num = parseFloat(raw);
  return isNaN(num) ? null : num;
}

// Helper para generar gráfico de barras 3D interactivo en SVG
function generate3DBarChartSVG(data, width = 420, height = 240) {
  const top = 30;
  const right = 20;
  const bottom = 40;
  const left = 40;
  const dx = 10; // Proyección 3D en X
  const dy = 8;  // Proyección 3D en Y
  
  const drawWidth = width - left - right - dx;
  const drawHeight = height - top - bottom - dy;
  
  const values = data.map(d => d.value);
  const maxVal = Math.max(...values, 1);
  const niceMax = Math.ceil(maxVal / 5) * 5 || 5;
  
  let gridHtml = "";
  const ticks = 4;
  for (let i = 0; i <= ticks; i++) {
    const val = (niceMax / ticks) * i;
    const y = height - bottom - (val / niceMax) * drawHeight;
    gridHtml += `
      <line x1="${left}" y1="${y}" x2="${width - right}" y2="${y}" stroke="var(--border-color)" stroke-dasharray="3,3" />
      <text x="${left - 8}" y="${y + 4.5}" fill="var(--text-400)" font-size="11.5" font-weight="700" text-anchor="end">${Math.round(val)}</text>
    `;
  }
  
  const barCount = data.length;
  const barSpacing = 20;
  const totalSpacing = barSpacing * (barCount - 1);
  const barWidth = Math.max((drawWidth - totalSpacing) / barCount, 15);
  
  let barsHtml = "";
  data.forEach((d, idx) => {
    const x = left + idx * (barWidth + barSpacing);
    const y_bottom = height - bottom;
    
    if (d.value === 0) {
      // Dibujar base 3D de valor 0
      barsHtml += `
        <g class="bar-3d-group" data-label="${d.label}" data-value="${d.value}">
          <!-- Mini diamante plano en la base -->
          <polygon points="${x},${y_bottom} ${x + dx},${y_bottom - dy} ${x + barWidth + dx},${y_bottom - dy} ${x + barWidth},${y_bottom}" fill="var(--bg-dark-600)" opacity="0.5" />
          <text x="${x + barWidth/2}" y="${y_bottom + 18}" fill="var(--text-300)" font-size="11" text-anchor="middle" font-weight="700">${d.label}</text>
          <text x="${x + barWidth/2}" y="${y_bottom - 5}" fill="var(--text-400)" font-size="12" font-weight="800" text-anchor="middle">0</text>
        </g>
      `;
      return;
    }
    
    const h = (d.value / niceMax) * drawHeight;
    const y_top = y_bottom - h;
    const color = d.color || "var(--accent)";
    
    barsHtml += `
      <g class="bar-3d-group" data-label="${d.label}" data-value="${d.value}">
        <!-- Cara Superior (Top) -->
        <polygon points="${x},${y_top} ${x + dx},${y_top - dy} ${x + barWidth + dx},${y_top - dy} ${x + barWidth},${y_top}" fill="${color}" opacity="0.9" />
        <polygon points="${x},${y_top} ${x + dx},${y_top - dy} ${x + barWidth + dx},${y_top - dy} ${x + barWidth},${y_top}" fill="rgba(255, 255, 255, 0.25)" />
        
        <!-- Cara Lateral Derecha (Right) -->
        <polygon points="${x + barWidth},${y_top} ${x + barWidth + dx},${y_top - dy} ${x + barWidth + dx},${y_bottom - dy} ${x + barWidth},${y_bottom}" fill="${color}" opacity="0.9" />
        <polygon points="${x + barWidth},${y_top} ${x + barWidth + dx},${y_top - dy} ${x + barWidth + dx},${y_bottom - dy} ${x + barWidth},${y_bottom}" fill="rgba(0, 0, 0, 0.25)" />
        
        <!-- Cara Frontal (Front) -->
        <polygon points="${x},${y_top} ${x + barWidth},${y_top} ${x + barWidth},${y_bottom} ${x},${y_bottom}" fill="${color}" opacity="0.95" />
        
        <!-- Etiquetas de valor (más grandes) -->
        <text x="${x + barWidth/2}" y="${y_top - 8}" fill="var(--text-100)" font-size="13" font-weight="900" text-anchor="middle">${d.value}</text>
        <!-- Etiqueta de Categoría (eje X) -->
        <text x="${x + barWidth/2}" y="${y_bottom + 18}" fill="var(--text-300)" font-size="11" text-anchor="middle" font-weight="700">${d.label}</text>
      </g>
    `;
  });
  
  return `
    <svg viewBox="0 0 ${width} ${height}" style="width: 100%; height: auto; display: block; overflow: visible;">
      <style>
        .bar-3d-group {
          cursor: pointer;
          outline: none;
          transition: transform var(--transition-fast), filter var(--transition-fast);
        }
        .bar-3d-group:hover {
          filter: brightness(1.15) drop-shadow(0 6px 12px rgba(0,0,0,0.45));
          transform: translateY(-4px);
        }
      </style>
      
      <!-- Línea base del eje X -->
      <line x1="${left}" y1="${height - bottom}" x2="${width - right + dx}" y2="${height - bottom}" stroke="var(--bg-dark-600)" stroke-width="2" />
      
      <!-- Grilla e Y-Axis labels -->
      ${gridHtml}
      
      <!-- Columnas 3D y etiquetas X -->
      ${barsHtml}
    </svg>
  `;
}

// Helper para vincular eventos de tooltip premium a los gráficos 3D
function attachTooltipEvents(containerEl) {
  let tooltip = document.querySelector("#s-chart-tooltip");
  if (!tooltip) {
    tooltip = document.createElement("div");
    tooltip.id = "s-chart-tooltip";
    tooltip.style.position = "fixed";
    tooltip.style.display = "none";
    tooltip.style.backgroundColor = "rgba(11, 15, 25, 0.95)";
    tooltip.style.border = "1px solid var(--accent-light)";
    tooltip.style.padding = "8px 12px";
    tooltip.style.borderRadius = "8px";
    tooltip.style.color = "var(--text-100)";
    tooltip.style.fontSize = "0.75rem";
    tooltip.style.boxShadow = "var(--shadow-lg)";
    tooltip.style.pointerEvents = "none";
    tooltip.style.zIndex = "9999";
    tooltip.style.backdropFilter = "blur(8px)";
    tooltip.style.transition = "opacity 0.15s ease";
    document.body.appendChild(tooltip);
  }

  containerEl.querySelectorAll(".bar-3d-group").forEach(group => {
    group.onmouseenter = () => {
      tooltip.style.opacity = "1";
    };
    
    group.onmousemove = (e) => {
      const label = group.getAttribute("data-label");
      const val = group.getAttribute("data-value");
      tooltip.innerHTML = `
        <div style="font-weight: 700; color: var(--accent-light); margin-bottom: 2px;">${label}</div>
        <div style="display: flex; justify-content: space-between; gap: 12px;">
          <span style="color: var(--text-300);">Programas:</span>
          <span style="font-weight: 800; color: var(--text-100);">${val}</span>
        </div>
      `;
      tooltip.style.display = "block";
      tooltip.style.left = (e.clientX + 14) + "px";
      tooltip.style.top = (e.clientY - 35) + "px";
    };

    group.onmouseleave = () => {
      tooltip.style.display = "none";
    };
  });
}

export async function renderPlanPage(container, userRole = "admin") {
  // Cargar programas iniciales
  let programas = await db.getProgramas();

  // Asegurar que todos los programas tengan modalidad inicializada
  programas = programas.map(p => {
    if (!p.modalidad) {
      if (p.semiCuentaResolucion === "SI" || (p.semiResolucionAprobacion && p.semiResolucionAprobacion !== "NO" && p.semiResolucionAprobacion !== "--")) {
        p.modalidad = "semipresencial";
      } else {
        p.modalidad = "presencial";
      }
    }
    return p;
  });

  // Helper para convertir fecha a formato del datepicker (YYYY-MM-DD)
  const formatForDatePicker = (dateStr) => {
    if (!dateStr) return "";
    if (dateStr.includes("-") && dateStr.split("-").length === 3) {
      return dateStr;
    }
    if (dateStr.includes("/")) {
      const parts = dateStr.split("/");
      if (parts.length === 3) {
        return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
      }
    }
    const parsedYear = parseInt(dateStr);
    if (!isNaN(parsedYear) && parsedYear >= 1900 && parsedYear <= 2100) {
      return `${parsedYear}-01-01`;
    }
    return "";
  };

  let activeTab = "relacion"; // "relacion", "estadisticas" o "declaraciones"
  let searchQuery = "";
  let filterFacultad = "todos";
  let filterTipo = "todos";
  let filterEstado = "todos";
  let filterModalidad = "todos";
  let selectedLevelForChart = "Pregrado";
  let statsStageTab = "modalidad"; // "modalidad" | "actualizacion" | "anios" | "vigencia"
  let statsDrillKey = "";
  let statsDrillSearch = "";
  let statsVigenciaLevel = "todos";
  
  let declaracionesData = [];
  let decSearchQuery = "";
  let decFilterFacultad = "todos";
  let decFilterAnio = "todos";
  let decActiveView = "tabla"; // "tabla" o "dashboard"
  
  // Paginación
  let currentPage = 1;
  const itemsPerPage = 15;

  const isEditable = userRole === "Administrador" || userRole === "Colaborador";

  // Facultades únicas para el selector de filtro
  const facultades = [...new Set(programas.map(p => p.facultad).filter(Boolean))];

  const drawTabs = () => {
    const tabContainer = container.querySelector("#cbc-tabs-container");
    if (!tabContainer) return;

    tabContainer.innerHTML = `
      <button class="tab-btn ${activeTab === 'relacion' ? 'active' : ''}" id="btn-tab-relacion">
        <i data-lucide="list"></i>
        <span>Relación de Programas</span>
      </button>
      <button class="tab-btn ${activeTab === 'estadisticas' ? 'active' : ''}" id="btn-tab-estadisticas" style="position: relative;">
        <i data-lucide="bar-chart-3"></i>
        <span>Estadísticas y Resumen</span>
        <span class="badge-status cumple" style="font-size: 0.65rem; padding: 0.1rem 0.35rem; margin-left: 6px;">En Vivo</span>
      </button>
      <button class="tab-btn ${activeTab === 'declaraciones' ? 'active' : ''}" id="btn-tab-declaraciones">
        <i data-lucide="award"></i>
        <span>Seguimiento de declaraciones</span>
      </button>
    `;

    if (window.lucide) window.lucide.createIcons();

    // Eventos de pestañas
    container.querySelector("#btn-tab-relacion").onclick = () => {
      activeTab = "relacion";
      container.querySelector("#cbc-relacion-view").style.display = "block";
      container.querySelector("#cbc-estadisticas-view").style.display = "none";
      container.querySelector("#cbc-declaraciones-view").style.display = "none";
      drawTabs();
      drawRelacion();
    };

    container.querySelector("#btn-tab-estadisticas").onclick = () => {
      activeTab = "estadisticas";
      container.querySelector("#cbc-relacion-view").style.display = "none";
      container.querySelector("#cbc-estadisticas-view").style.display = "block";
      container.querySelector("#cbc-declaraciones-view").style.display = "none";
      drawTabs();
      drawEstadisticas();
    };

    container.querySelector("#btn-tab-declaraciones").onclick = () => {
      activeTab = "declaraciones";
      container.querySelector("#cbc-relacion-view").style.display = "none";
      container.querySelector("#cbc-estadisticas-view").style.display = "none";
      container.querySelector("#cbc-declaraciones-view").style.display = "block";
      drawTabs();
      drawDeclaraciones();
    };
  };

  const drawRelacion = () => {
    const tableBody = container.querySelector("#programas-table-body");
    const paginator = container.querySelector("#programas-paginator");
    if (!tableBody || !paginator) return;

    // Aplicar filtros y búsqueda
    const filtered = programas.filter(p => {
      const matchSearch = String(p.nombre || "").toLowerCase().includes(String(searchQuery || "").toLowerCase()) || 
                          String(p.codigo || "").toLowerCase().includes(String(searchQuery || "").toLowerCase());
      const matchFacultad = filterFacultad === "todos" || p.facultad === filterFacultad;
      const matchTipo = filterTipo === "todos" || p.tipo === filterTipo;
      const matchEstado = filterEstado === "todos" || p.estado === filterEstado;
      const matchModalidad = filterModalidad === "todos" || (p.modalidad || "").toLowerCase() === filterModalidad.toLowerCase();
      
      return matchSearch && matchFacultad && matchTipo && matchEstado && matchModalidad;
    });

    // Calcular páginas
    const totalItems = filtered.length;
    const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
    if (currentPage > totalPages) currentPage = totalPages;

    const startIdx = (currentPage - 1) * itemsPerPage;
    const endIdx = startIdx + itemsPerPage;
    const pageItems = filtered.slice(startIdx, endIdx);

    // Actualizar contador de resultados
    container.querySelector("#results-counter").innerHTML = `
      Mostrando <strong>${startIdx + 1} - ${Math.min(endIdx, totalItems)}</strong> de <strong>${totalItems}</strong> programas.
    `;

    // Renderizar cuerpo de la tabla
    if (pageItems.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="${isEditable ? 11 : 10}" style="text-align: center; color: var(--text-400); padding: 4rem 1rem;">
            <i data-lucide="search-code" style="width: 40px; height: 40px; margin-bottom: 0.5rem; color: var(--text-400);"></i>
            <p>No se encontraron programas con los filtros seleccionados.</p>
          </td>
        </tr>
      `;
    } else {
      tableBody.innerHTML = pageItems.map((p, index) => {
        const estadoClass = p.estado === "ACTIVO" ? "cumple" : "nocumple";
        
        const isEnviadoOk = p.enviadoSunedu === "SI" || p.enviadoSunedu === "SÍ" || (p.enviadoSunedu && String(p.enviadoSunedu).trim().length > 2 && p.enviadoSunedu !== "NO");
        const enviadoClass = isEnviadoOk ? "cumple" : "nocumple";
        const enviadoText = (p.enviadoSunedu && String(p.enviadoSunedu).trim() !== "") ? p.enviadoSunedu : "NO";
        const enviadoStyle = isEnviadoOk
          ? "font-size: 0.82rem; font-weight: 800; padding: 0.28rem 0.72rem; letter-spacing: 0.4px;"
          : "font-size: 0.82rem; font-weight: 800; padding: 0.28rem 0.72rem; letter-spacing: 0.4px; background-color: rgba(148, 163, 184, 0.12); color: #e2e8f0; border: 1px solid rgba(148, 163, 184, 0.28);";

        const virtNum = parseVirtualidadPct(p);
        let virtualidadHtml = `<span style="font-size: 0.82rem; color: var(--text-400); font-weight: 600;">—</span>`;
        if (virtNum !== null) {
          const virtFmt = Number.isInteger(virtNum) ? `${virtNum}%` : `${Math.round(virtNum * 100) / 100}%`;
          if (virtNum > 0) {
            virtualidadHtml = `<span class="badge-status" style="font-size: 0.82rem; font-weight: 800; padding: 0.28rem 0.72rem; background-color: rgba(56, 189, 248, 0.14); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.35); text-transform: none;">${virtFmt}</span>`;
          } else {
            virtualidadHtml = `<span class="badge-status" style="font-size: 0.82rem; font-weight: 700; padding: 0.25rem 0.65rem; background-color: rgba(148, 163, 184, 0.1); color: #cbd5e1; border: 1px solid rgba(148, 163, 184, 0.22); text-transform: none;">0%</span>`;
          }
        }

        let year = NaN;
        if (p.anoResolucion) {
          if (p.anoResolucion.includes("-")) {
            year = parseInt(p.anoResolucion.split("-")[0]);
          } else if (p.anoResolucion.includes("/")) {
            const parts = p.anoResolucion.split("/");
            if (parts.length === 3) year = parseInt(parts[2]);
          } else {
            year = parseInt(p.anoResolucion);
          }
        }

        let vigenciaHtml = "";
        if (isNaN(year)) {
          vigenciaHtml = `<span style="font-size: 0.62rem; padding: 0.2rem 0.5rem; border-radius: 4px; border: 1px solid rgba(255,255,255,0.08); background-color: rgba(255,255,255,0.03); color: var(--text-300); font-weight: 700; text-transform: uppercase; line-height: 1;">Sin Fecha</span>`;
        } else {
          const diffYears = 2026 - year;
          let color = "";
          let bgColor = "";
          let borderColor = "";
          let badgeText = "";
          
          if (diffYears <= 2) {
            // Verde: menos de 3 años (0, 1 o 2 años)
            color = "#10b981";
            bgColor = "rgba(16, 185, 129, 0.1)";
            borderColor = "rgba(16, 185, 129, 0.25)";
            badgeText = "Vigente / Actualizado";
          } else if (diffYears === 3) {
            // Amarillo: 3 años exacto
            color = "#fbbf24";
            bgColor = "rgba(251, 191, 36, 0.1)";
            borderColor = "rgba(251, 191, 36, 0.25)";
            badgeText = "Vigente / Próx. Vencer";
          } else if (diffYears >= 4 && diffYears <= 6) {
            // Naranja: 4 a 6 años
            color = "#f97316";
            bgColor = "rgba(249, 115, 22, 0.1)";
            borderColor = "rgba(249, 115, 22, 0.25)";
            badgeText = "Desactualizado / En riesgo";
          } else {
            // Rojo: 7 a más años
            color = "#ef4444";
            bgColor = "rgba(239, 68, 68, 0.1)";
            borderColor = "rgba(239, 68, 68, 0.25)";
            badgeText = "Obsoleto / No vigente";
          }

          vigenciaHtml = `
            <div style="display: flex; flex-direction: column; align-items: center; gap: 4px;">
              <span style="font-weight: 800; color: ${color}; font-size: 0.85rem;">${diffYears} años</span>
              <span style="font-size: 0.6rem; padding: 0.2rem 0.45rem; border-radius: 4px; border: 1px solid ${borderColor}; background-color: ${bgColor}; color: ${color}; font-weight: 700; text-transform: uppercase; line-height: 1.1; text-align: center; max-width: 140px; white-space: normal;">
                ${badgeText}
              </span>
            </div>
          `;
        }

        const obsHtml = (p.observaciones && p.observaciones.trim().length > 0) ? 
          `<span style="display: inline-flex; align-items: center; cursor: help; background-color: rgba(244, 63, 94, 0.12); border: 1px solid rgba(244, 63, 94, 0.3); padding: 1px 4px; border-radius: 4px;" title="${p.observaciones.replaceAll('"', '&quot;')}">` +
            `<i data-lucide="bookmark" style="width: 12px; height: 12px; fill: #f43f5e; color: #f43f5e;"></i>` +
            `<span style="font-size: 0.65rem; color: #f43f5e; font-weight: 800; margin-left: 2px; text-transform: uppercase; letter-spacing: 0.3px;">Obs</span>` +
          `</span>` : '';

        const resolucionText = p.resolucionUltimaActualizacion || "Sin resolución";
        const linkUrl = p.resolucionLink || "https://institucion-my.sharepoint.com/:b:/g/personal/resolucion_aprobacion_pdf";
        let resolucionHtml = "";
        
        if (p.resolucionUltimaActualizacion && p.resolucionUltimaActualizacion !== "--" && p.resolucionUltimaActualizacion !== "-") {
          resolucionHtml = `
            <a href="${linkUrl}" target="_blank" style="display: inline-flex; align-items: center; gap: 4px; color: var(--accent-light); font-weight: 600; font-size: 0.75rem;" title="Ver resolución">
              <i data-lucide="file-text" style="width: 12px; height: 12px;"></i>
              <span style="max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${resolucionText}</span>
            </a>
          `;
        } else {
          resolucionHtml = `<span style="font-size: 0.75rem; color: var(--text-400);">${resolucionText}</span>`;
        }

        return `
          <tr>
            <td style="font-family: monospace; font-size: 0.8rem; font-weight: 700; color: var(--text-100);">${p.codigo}</td>
            <td style="font-weight: 600; color: var(--text-100); max-width: 250px; line-height: 1.4; white-space: normal; word-break: break-word;">
              <div style="display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                <span>${p.nombre}</span>
                ${obsHtml}
              </div>
            </td>
            <td style="font-size: 0.8rem; color: var(--text-300);">${p.facultad}</td>
            <td style="font-size: 0.8rem; color: var(--text-300);">${p.tipo}</td>
            <td class="text-center">
              <span class="badge-status ${estadoClass}" style="font-size: 0.82rem; font-weight: 800; padding: 0.28rem 0.72rem; letter-spacing: 0.4px;">${p.estado}</span>
            </td>
            <td class="text-center">
              <span class="badge-status ${enviadoClass}" style="${enviadoStyle}">${enviadoText}</span>
            </td>
            <td class="text-center">
              ${virtualidadHtml}
            </td>
            <td class="text-center" style="font-weight: 600; font-size: 0.8rem;">
              ${(() => {
                if (!p.anoResolucion) return "-";
                if (p.anoResolucion.includes("-")) {
                  const parts = p.anoResolucion.split("-");
                  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
                }
                return p.anoResolucion;
              })()}
            </td>
            <td class="text-center">
              ${vigenciaHtml}
            </td>
            <td class="text-center">
              ${resolucionHtml}
            </td>
            ${isEditable ? `
              <td class="text-center">
                <div style="display: flex; gap: 0.25rem; justify-content: center;">
                  <button class="btn btn-secondary btn-edit-prog" data-id="${p.id}" style="padding: 0.35rem; border-radius: 4px;" title="Editar Detalles">
                    <i data-lucide="edit-3" style="width: 13px; height: 13px;"></i>
                  </button>
                  <button class="btn btn-danger btn-delete-prog" data-id="${p.id}" style="padding: 0.35rem; border-radius: 4px;" title="Eliminar Programa">
                    <i data-lucide="trash-2" style="width: 13px; height: 13px;"></i>
                  </button>
                </div>
              </td>
            ` : ""}
          </tr>
        `;
      }).join("");
    }

    // Renderizar paginador
    let paginatorHtml = `
      <button class="btn btn-secondary" id="btn-page-prev" ${currentPage === 1 ? 'disabled' : ''} style="padding: 0.4rem 0.6rem;">
        <i data-lucide="chevron-left" style="width: 14px; height: 14px;"></i>
      </button>
    `;

    // Mostrar números de página simplificados
    const maxVisiblePages = 5;
    let startPage = Math.max(1, currentPage - 2);
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
    if (endPage - startPage < maxVisiblePages - 1) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    for (let pNum = startPage; pNum <= endPage; pNum++) {
      paginatorHtml += `
        <button class="btn ${currentPage === pNum ? 'btn-primary' : 'btn-secondary'}" data-page-num="${pNum}" style="padding: 0.4rem 0.75rem; font-size: 0.8rem;">
          ${pNum}
        </button>
      `;
    }

    paginatorHtml += `
      <button class="btn btn-secondary" id="btn-page-next" ${currentPage === totalPages ? 'disabled' : ''} style="padding: 0.4rem 0.6rem;">
        <i data-lucide="chevron-right" style="width: 14px; height: 14px;"></i>
      </button>
    `;

    paginator.innerHTML = paginatorHtml;

    if (window.lucide) window.lucide.createIcons();

    // Eventos del paginador
    const prevBtn = paginator.querySelector("#btn-page-prev");
    if (prevBtn) prevBtn.onclick = () => {
      if (currentPage > 1) {
        currentPage--;
        drawRelacion();
      }
    };

    const nextBtn = paginator.querySelector("#btn-page-next");
    if (nextBtn) nextBtn.onclick = () => {
      if (currentPage < totalPages) {
        currentPage++;
        drawRelacion();
      }
    };

    paginator.querySelectorAll("[data-page-num]").forEach(btn => {
      btn.onclick = () => {
        currentPage = parseInt(btn.getAttribute("data-page-num"));
        drawRelacion();
      };
    });

    // Eventos de editar y eliminar filas
    tableBody.querySelectorAll(".btn-edit-prog").forEach(btn => {
      btn.onclick = () => {
        const id = btn.getAttribute("data-id");
        const prog = programas.find(p => p.id === id);
        openProgramaModal(prog);
      };
    });

    tableBody.querySelectorAll(".btn-delete-prog").forEach(btn => {
      btn.onclick = async () => {
        const id = btn.getAttribute("data-id");
        const prog = programas.find(p => p.id === id);
        if (confirm(`¿Está seguro de eliminar el programa "${prog.nombre}" del Plan de Estudios?`)) {
          await db.deletePrograma(id);
          // Recargar programas en memoria
          programas = await db.getProgramas();
          drawRelacion();
        }
      };
    });
  };

  const drawEstadisticas = () => {
    const statsContainer = container.querySelector("#cbc-estadisticas-view");
    if (!statsContainer) return;

    // Filtrar programas de acuerdo con la facultad seleccionada en estadísticas
    const statsProgs = filterFacultad === "todos" ? programas : programas.filter(p => p.facultad === filterFacultad);
    
    const totalProgs = statsProgs.length;
    const activos = statsProgs.filter(p => p.estado === "ACTIVO");
    const inactivos = statsProgs.filter(p => p.estado === "INACTIVO");

    const activosPregrado = activos.filter(p => p.tipo === "Pregrado");
    const activosMaestria = activos.filter(p => p.tipo === "Maestría");
    const activosDoctorado = activos.filter(p => p.tipo === "Doctorado");
    const activosSE = activos.filter(p => p.tipo === "Segunda Especialidad");

    const inactivosPregrado = inactivos.filter(p => p.tipo === "Pregrado");
    const inactivosMaestria = inactivos.filter(p => p.tipo === "Maestría");
    const inactivosDoctorado = inactivos.filter(p => p.tipo === "Doctorado");
    const inactivosSE = inactivos.filter(p => p.tipo === "Segunda Especialidad");

    // Helper para obtener el año de resolución de un programa
    const getProgramAge = (p) => {
      let year = NaN;
      if (p.anoResolucion) {
        if (p.anoResolucion.includes("-")) {
          year = parseInt(p.anoResolucion.split("-")[0]);
        } else if (p.anoResolucion.includes("/")) {
          const parts = p.anoResolucion.split("/");
          if (parts.length === 3) year = parseInt(parts[2]);
        } else {
          year = parseInt(p.anoResolucion);
        }
      }
      return year;
    };

    // Criterio de Actualización según SUNEDU (Declarado y en verde)
    const actualizados = statsProgs.filter(p => {
      return p.enviadoSunedu === "SI" || p.enviadoSunedu === "SÍ" || (p.enviadoSunedu && p.enviadoSunedu.length > 2 && p.enviadoSunedu !== "NO");
    });
    
    // Planes no actualizados: todos los que digan NO o vacíos
    const noActualizados = statsProgs.filter(p => {
      return !p.enviadoSunedu || p.enviadoSunedu === "NO";
    });

    const pctActualizados = totalProgs > 0 ? (actualizados.length / totalProgs) * 100 : 0;
    const pctNoActualizados = totalProgs > 0 ? (noActualizados.length / totalProgs) * 100 : 0;

    // Ratios por Modalidad
    const presencialesList = statsProgs.filter(p => (p.modalidad || "").toLowerCase() === "presencial");
    const countPresencial = presencialesList.length;
    const countSemipresencial = statsProgs.filter(p => (p.modalidad || "").toLowerCase() === "semipresencial").length;
    const countDistancia = statsProgs.filter(p => (p.modalidad || "").toLowerCase() === "a distancia / no presencial").length;

    // Virtualidad desglosada por modalidad (Presencial / Semipresencial / A Distancia)
    const modalidadesVirt = [
      { key: "presencial", label: "Presencial", color: "#3b82f6" },
      { key: "semipresencial", label: "Semipresencial", color: "#8b5cf6" },
      { key: "a distancia / no presencial", label: "A Distancia", color: "#06b6d4" }
    ].map(m => {
      const list = statsProgs.filter(p => (p.modalidad || "").toLowerCase() === m.key);
      const con = list.filter(p => { const v = parseVirtualidadPct(p); return v !== null && v > 0; });
      const sin = list.filter(p => !con.includes(p));
      const pct = list.length > 0 ? Math.round((con.length / list.length) * 10000) / 100 : 0;
      const avg = con.length > 0 ? Math.round((con.reduce((acc, p) => acc + (parseVirtualidadPct(p) || 0), 0) / con.length) * 100) / 100 : 0;
      return { ...m, list, con, sin, pct, avg };
    });
    const totalVirtProgs = modalidadesVirt.reduce((a, m) => a + m.list.length, 0);
    const totalVirtCon = modalidadesVirt.reduce((a, m) => a + m.con.length, 0);
    const totalVirtSin = totalVirtProgs - totalVirtCon;
    const totalVirtPct = totalVirtProgs > 0 ? Math.round((totalVirtCon / totalVirtProgs) * 10000) / 100 : 0;

    // Matriz de actualización por Tipo de Programa (solo Activos)
    const levels = ["Pregrado", "Maestría", "Doctorado", "Segunda Especialidad"];
    const matrix = {};
    
    levels.forEach(level => {
      const levelActivos = activos.filter(p => p.tipo === level);
      
      const c_less3 = levelActivos.filter(p => {
        const age = 2026 - getProgramAge(p);
        return !isNaN(age) && age < 3;
      }).length;
      
      const c_equal3 = levelActivos.filter(p => {
        const age = 2026 - getProgramAge(p);
        return !isNaN(age) && age === 3;
      }).length;
      
      const c_4to6 = levelActivos.filter(p => {
        const age = 2026 - getProgramAge(p);
        return !isNaN(age) && age >= 4 && age <= 6;
      }).length;
      
      const c_more6 = levelActivos.filter(p => {
        const age = 2026 - getProgramAge(p);
        return isNaN(age) || age >= 7;
      }).length;
      
      matrix[level] = {
        less3: c_less3,
        equal3: c_equal3,
        range4to6: c_4to6,
        more6: c_more6,
        total: levelActivos.length
      };
    });

    // Gráficos 3D datos (más altos y legibles)
    const globalChartSvg = generate3DBarChartSVG([
      { label: "Actualizados", value: actualizados.length, color: "var(--color-cumple)" },
      { label: "No Actualizados", value: noActualizados.length, color: "var(--color-nocumple)" }
    ], 380, 220);

    const actInactChartSvg = generate3DBarChartSVG([
      { label: "Activos", value: activos.length, color: "var(--color-cumple)" },
      { label: "Inactivos", value: inactivos.length, color: "var(--color-nocumple)" }
    ], 380, 220);

    const modalityChartSvg = generate3DBarChartSVG([
      { label: "Presencial", value: countPresencial, color: "#3b82f6" },
      { label: "Semipresencial", value: countSemipresencial, color: "#8b5cf6" },
      { label: "A Distancia", value: countDistancia, color: "#06b6d4" }
    ], 380, 220);

    const presencialVirtualChartSvg = generate3DBarChartSVG(
      modalidadesVirt.map(m => ({ label: m.label, value: m.con.length, color: m.color })),
      380,
      220
    );

    // NUEVO: Programas declarados por año (solo activos)
    const declaredYears = ["2021", "2022", "2023", "2024", "2025", "2026"];
    const declaredColors = ["#3b82f6", "#10b981", "#fbbf24", "#a78bfa", "#f43f5e", "#06b6d4"];
    const declaredYearCounts = {};
    declaredYears.forEach(yr => {
      declaredYearCounts[yr] = activos.filter(p => p.enviadoSunedu === yr).length;
    });

    const declaredYearChartSvg = generate3DBarChartSVG(
      declaredYears.map((yr, idx) => ({
        label: yr,
        value: declaredYearCounts[yr],
        color: declaredColors[idx % declaredColors.length]
      })),
      380,
      220
    );

    // Gráfico 3D para el tipo de programa seleccionado en el selector local
    const lvlData = matrix[selectedLevelForChart];
    const levelChartSvg = generate3DBarChartSVG([
      { label: "< 3 años", value: lvlData.less3, color: "#10b981" },
      { label: "3 años", value: lvlData.equal3, color: "#60a5fa" },
      { label: "4 a 6 años", value: lvlData.range4to6, color: "#f59e0b" },
      { label: "7 a + años", value: lvlData.more6, color: "#ef4444" }
    ], 520, 220);

    // Calcular totales de vigencias por columnas para programas activos
    let totalLess3 = 0;
    let totalEqual3 = 0;
    let totalRange4to6 = 0;
    let totalMore6 = 0;
    let totalActivos = 0;

    levels.forEach(level => {
      const data = matrix[level];
      totalLess3 += data.less3;
      totalEqual3 += data.equal3;
      totalRange4to6 += data.range4to6;
      totalMore6 += data.more6;
      totalActivos += data.total;
    });

    // Auxiliares de formato para Propuesta A (Executive Academic Telemetry)
    const pctActFmt = (Math.round(pctActualizados * 10) / 10).toFixed(1);
    const pctNoActFmt = (Math.round(pctNoActualizados * 10) / 10).toFixed(1);
    const ringCirc = 94.25; // 2 * pi * 15
    const ringOffset = (ringCirc - (Math.min(100, Math.max(0, pctActualizados)) / 100) * ringCirc).toFixed(2);

    const mPres = modalidadesVirt[0];
    const mSemi = modalidadesVirt[1];
    const mDist = modalidadesVirt[2];

    const virtSubParts = [
      `${mPres.con.length} Presenciales${mPres.con.length > 0 ? ` (prom. ${mPres.avg}%)` : ""}`,
      `${mSemi.con.length} Semipresencial${mSemi.con.length !== 1 ? "es" : ""}`
    ];
    if (mDist.con.length > 0) {
      virtSubParts.push(`${mDist.con.length} A Distancia`);
    }

    // Construir catálogo de selecciones posibles para el panel lateral (Drill-Down)
    const drillCatalog = {};

    // Tab 1: Modalidad y Virtualidad
    modalidadesVirt.forEach(m => {
      drillCatalog[`mod:${m.key}:con`] = {
        title: `Programas con Virtualidad — ${m.label}`,
        items: m.con,
        badgeMode: "virt"
      };
      drillCatalog[`mod:${m.key}:sin`] = {
        title: `Sin Virtualidad — ${m.label}`,
        items: m.sin,
        badgeMode: "virt"
      };
      drillCatalog[`mod:${m.key}:all`] = {
        title: `Todos los Programas — ${m.label}`,
        items: m.list,
        badgeMode: "virt"
      };
    });
    drillCatalog["mod:all:con"] = {
      title: "Todos los Programas con Virtualidad (> 0%)",
      items: statsProgs.filter(p => { const v = parseVirtualidadPct(p); return v !== null && v > 0; }),
      badgeMode: "virt"
    };

    // Tab 2: Actualización y Actividad
    drillCatalog["act:sunedu:si"] = {
      title: "Planes Actualizados (Declarados a SUNEDU)",
      items: actualizados,
      badgeMode: "sunedu"
    };
    drillCatalog["act:sunedu:no"] = {
      title: "Planes No Actualizados (Pendientes)",
      items: noActualizados,
      badgeMode: "sunedu"
    };
    drillCatalog["act:estado:ACTIVO"] = {
      title: "Portafolio Total — Programas Activos",
      items: activos,
      badgeMode: "estado"
    };
    drillCatalog["act:estado:INACTIVO"] = {
      title: "Portafolio Total — Programas Inactivos",
      items: inactivos,
      badgeMode: "estado"
    };
    const levelRows = [
      { label: "Pregrado", act: activosPregrado, inact: inactivosPregrado },
      { label: "Maestría", act: activosMaestria, inact: inactivosMaestria },
      { label: "Doctorado", act: activosDoctorado, inact: inactivosDoctorado },
      { label: "Segunda Especialidad", act: activosSE, inact: inactivosSE }
    ];
    levelRows.forEach(lr => {
      drillCatalog[`act:lvl:${lr.label}:ACTIVO`] = {
        title: `${lr.label} — Programas Activos`,
        items: lr.act,
        badgeMode: "estado"
      };
      drillCatalog[`act:lvl:${lr.label}:INACTIVO`] = {
        title: `${lr.label} — Programas Inactivos`,
        items: lr.inact,
        badgeMode: "estado"
      };
      drillCatalog[`act:lvl:${lr.label}:ALL`] = {
        title: `${lr.label} — Todos los Programas`,
        items: [...lr.act, ...lr.inact],
        badgeMode: "estado"
      };
    });

    // Tab 3: Declaraciones por Año (2021–2026)
    declaredYears.forEach(yr => {
      drillCatalog[`yr:${yr}`] = {
        title: `Planes Activos Declarados — Año ${yr}`,
        items: activos.filter(p => p.enviadoSunedu === yr),
        badgeMode: "sunedu"
      };
    });

    // Tab 4: Semáforo de Vigencia
    const filterByBand = (list, band) => {
      if (band === "less3") return list.filter(p => { const a = 2026 - getProgramAge(p); return !isNaN(a) && a < 3; });
      if (band === "equal3") return list.filter(p => { const a = 2026 - getProgramAge(p); return !isNaN(a) && a === 3; });
      if (band === "range4to6") return list.filter(p => { const a = 2026 - getProgramAge(p); return !isNaN(a) && a >= 4 && a <= 6; });
      if (band === "more6") return list.filter(p => { const a = 2026 - getProgramAge(p); return isNaN(a) || a >= 7; });
      return list;
    };
    const bandLabels = {
      less3: "< 3 años (Vigente)",
      equal3: "3 años (Próx. Vencer)",
      range4to6: "4 a 6 años (En riesgo)",
      more6: "7 a + años (Obsoleto)",
      all: "Todos los Activos"
    };
    ["todos", ...levels].forEach(lv => {
      const baseList = lv === "todos" ? activos : activos.filter(p => p.tipo === lv);
      const lvTitle = lv === "todos" ? "Todos los Niveles" : lv;
      Object.keys(bandLabels).forEach(bKey => {
        drillCatalog[`vig:${lv}:${bKey}`] = {
          title: `Vigencia ${bandLabels[bKey]} — ${lvTitle}`,
          items: filterByBand(baseList, bKey),
          badgeMode: "vigencia"
        };
      });
    });

    // Determinar selección por defecto coherente con la pestaña activa
    const defaultKeyForTab = (tab) => {
      if (tab === "modalidad") {
        if (mPres.con.length > 0) return "mod:presencial:con";
        if (totalVirtCon > 0) return "mod:all:con";
        return "mod:presencial:all";
      }
      if (tab === "actualizacion") return "act:sunedu:si";
      if (tab === "anios") {
        const bestYr = [...declaredYears].reverse().find(y => declaredYearCounts[y] > 0) || "2025";
        return `yr:${bestYr}`;
      }
      if (tab === "vigencia") return `vig:${statsVigenciaLevel}:less3`;
      return "mod:presencial:con";
    };

    const tabPrefixMap = { modalidad: "mod:", actualizacion: "act:", anios: "yr:", vigencia: "vig:" };
    if (!statsDrillKey || !drillCatalog[statsDrillKey] || !statsDrillKey.startsWith(tabPrefixMap[statsStageTab])) {
      statsDrillKey = defaultKeyForTab(statsStageTab);
    }

    const activeDrill = drillCatalog[statsDrillKey] || { title: "Programas Seleccionados", items: [], badgeMode: "virt" };

    // Renderizador parcial de ítems del panel derecho (permite filtrar sin perder foco del input)
    const renderDrillItemsHtml = (queryText) => {
      const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      const q = norm(queryText).trim();
      const list = activeDrill.items.filter(p => {
        if (!q) return true;
        return norm(p.nombre).includes(q) || norm(p.codigo).includes(q) || norm(p.facultad).includes(q) || norm(p.resolucionUltimaActualizacion).includes(q);
      });

      if (list.length === 0) {
        return `
          <div style="padding: 2.5rem 1rem; text-align: center; color: var(--text-400); font-size: 0.84rem;">
            No se encontraron programas para este criterio${q ? ` ("${queryText.replace(/"/g, "&quot;")}")` : ""}.
          </div>
        `;
      }

      return list.map(p => {
        const vPct = parseVirtualidadPct(p);
        const age = 2026 - getProgramAge(p);
        const obsHtml = (p.observaciones && p.observaciones.trim().length > 0)
          ? `<span style="display: inline-flex; align-items: center; cursor: help; background-color: rgba(244, 63, 94, 0.14); border: 1px solid rgba(244, 63, 94, 0.32); padding: 1px 5px; border-radius: 4px; font-size: 0.64rem; color: #fb7185; font-weight: 800; text-transform: uppercase;" title="${p.observaciones.replaceAll('"', '&quot;')}">Obs</span>`
          : "";

        let rightBadge = "";
        if (activeDrill.badgeMode === "virt") {
          if (vPct !== null && vPct > 0) {
            rightBadge = `<span style="padding: 0.25rem 0.65rem; border-radius: 999px; background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.32); font-size: 0.78rem; font-weight: 800; font-variant-numeric: tabular-nums;">${vPct}%</span>`;
          } else {
            rightBadge = `<span style="padding: 0.22rem 0.6rem; border-radius: 999px; background: rgba(148, 163, 184, 0.1); color: var(--text-300); border: 1px solid rgba(148, 163, 184, 0.2); font-size: 0.75rem; font-weight: 700;">${vPct === 0 ? "0%" : "Sin reg."}</span>`;
          }
        } else if (activeDrill.badgeMode === "sunedu") {
          const envTxt = (p.enviadoSunedu && String(p.enviadoSunedu).trim() !== "" && p.enviadoSunedu !== "NO") ? p.enviadoSunedu : "Pendiente";
          const isOk = envTxt !== "Pendiente";
          rightBadge = `<span style="padding: 0.24rem 0.65rem; border-radius: 999px; background: ${isOk ? "rgba(16, 185, 129, 0.14)" : "rgba(248, 113, 113, 0.14)"}; color: ${isOk ? "#34d399" : "#f87171"}; border: 1px solid ${isOk ? "rgba(16, 185, 129, 0.3)" : "rgba(248, 113, 113, 0.28)"}; font-size: 0.75rem; font-weight: 800;">${envTxt}</span>`;
        } else if (activeDrill.badgeMode === "vigencia") {
          let bCol = "#ef4444";
          let bBg = "rgba(239, 68, 68, 0.14)";
          if (!isNaN(age) && age < 3) { bCol = "#34d399"; bBg = "rgba(16, 185, 129, 0.14)"; }
          else if (!isNaN(age) && age === 3) { bCol = "#60a5fa"; bBg = "rgba(96, 165, 250, 0.14)"; }
          else if (!isNaN(age) && age <= 6) { bCol = "#fbbf24"; bBg = "rgba(251, 191, 36, 0.14)"; }
          const ageLbl = isNaN(age) ? "S/F" : `${age} ${age === 1 ? "año" : "años"}`;
          rightBadge = `<span style="padding: 0.24rem 0.65rem; border-radius: 999px; background: ${bBg}; color: ${bCol}; border: 1px solid ${bCol}44; font-size: 0.75rem; font-weight: 800; white-space: nowrap;">${ageLbl}</span>`;
        } else {
          const isAct = p.estado === "ACTIVO";
          rightBadge = `<span style="padding: 0.24rem 0.65rem; border-radius: 999px; background: ${isAct ? "rgba(16, 185, 129, 0.14)" : "rgba(248, 113, 113, 0.14)"}; color: ${isAct ? "#34d399" : "#f87171"}; border: 1px solid ${isAct ? "rgba(16, 185, 129, 0.3)" : "rgba(248, 113, 113, 0.28)"}; font-size: 0.73rem; font-weight: 800;">${p.estado}</span>`;
        }

        const extraVirtChip = (activeDrill.badgeMode !== "virt" && vPct !== null && vPct > 0)
          ? `<span style="padding: 0.18rem 0.5rem; border-radius: 999px; background: rgba(56, 189, 248, 0.12); color: #38bdf8; font-size: 0.7rem; font-weight: 700;">Virt. ${vPct}%</span>`
          : "";

        return `
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0.8rem 0.85rem; border-bottom: 1px solid rgba(148, 163, 184, 0.1); border-radius: 8px; transition: background-color 0.15s;" onmouseover="this.style.backgroundColor='rgba(255,255,255,0.03)'" onmouseout="this.style.backgroundColor='transparent'">
            <div style="min-width: 0; display: flex; flex-direction: column; gap: 3px;">
              <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                <span style="font-size: 0.86rem; font-weight: 600; color: var(--text-100); line-height: 1.35;">${p.codigo} · ${p.nombre}</span>
                ${obsHtml}
              </div>
              <span style="font-size: 0.73rem; color: var(--text-400); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                ${p.facultad} · ${p.tipo}${p.resolucionUltimaActualizacion && p.resolucionUltimaActualizacion !== "--" ? ` · ${p.resolucionUltimaActualizacion}` : ""}
              </span>
            </div>
            <div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
              ${extraVirtChip}
              ${rightBadge}
            </div>
          </div>
        `;
      }).join("");
    };

    // Contenido dinámico del Panel Izquierdo (62%) según la píldora seleccionada
    let leftStageHtml = "";

    if (statsStageTab === "modalidad") {
      const maxModCount = Math.max(...modalidadesVirt.map(m => m.list.length), 1);
      const modPalette = [
        { dot: "#38bdf8", bar: "#38bdf8", pillBg: "rgba(56, 189, 248, 0.14)", pillCol: "#7dd3fc" },
        { dot: "#c4b5fd", bar: "#c4b5fd", pillBg: "rgba(196, 181, 253, 0.15)", pillCol: "#ddd6fe" },
        { dot: "#94a3b8", bar: "#38bdf8", pillBg: "rgba(148, 163, 184, 0.14)", pillCol: "#cbd5e1" }
      ];

      leftStageHtml = `
        <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
          <h3 style="margin: 0; font-size: 1.15rem; font-weight: 700; color: var(--text-100); letter-spacing: -0.01em;">
            Desglose de Virtualidad por Modalidad
          </h3>
          <span style="font-size: 0.8rem; color: var(--text-400); font-weight: 500;">Total: ${totalProgs} planes</span>
        </div>

        <!-- 3 Tarjetas Horizontales Espaciadas -->
        <div style="display: flex; flex-direction: column; gap: 1rem;">
          ${modalidadesVirt.map((m, idx) => {
            const pal = modPalette[idx] || modPalette[0];
            const isSelectedMod = statsDrillKey.startsWith(`mod:${m.key}:`);
            const defaultTargetKey = m.con.length > 0 ? `mod:${m.key}:con` : `mod:${m.key}:all`;
            return `
              <div class="stage-drill-trigger" data-drill="${defaultTargetKey}" style="padding: 1.15rem 1.3rem; border-radius: 12px; background-color: rgba(8, 14, 29, 0.55); border: 1px solid ${isSelectedMod ? "rgba(56, 189, 248, 0.55)" : "var(--border-color)"}; box-shadow: ${isSelectedMod ? "0 0 0 1px rgba(56, 189, 248, 0.18)" : "none"}; display: flex; flex-direction: column; gap: 0.75rem; cursor: pointer; transition: border-color 0.18s, background-color 0.18s;">
                <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
                  <div style="display: flex; align-items: center; gap: 9px;">
                    <span style="width: 10px; height: 10px; border-radius: 50%; background-color: ${pal.dot}; display: inline-block;"></span>
                    <span style="font-size: 0.98rem; font-weight: 700; color: var(--text-100);">${m.label}</span>
                    <span style="font-size: 0.8rem; color: var(--text-400);">· ${m.list.length} programas totales</span>
                  </div>
                  <span style="padding: 0.2rem 0.7rem; border-radius: 999px; background: ${pal.pillBg}; color: ${pal.pillCol}; font-size: 0.76rem; font-weight: 700; font-variant-numeric: tabular-nums;">
                    ${m.con.length > 0 ? `Promedio: ${m.avg}%` : "—"}
                  </span>
                </div>

                <div style="width: 100%; height: 9px; border-radius: 999px; background-color: rgba(148, 163, 184, 0.14); overflow: hidden;">
                  <div style="height: 100%; width: ${Math.min(100, m.pct)}%; border-radius: 999px; background-color: ${pal.bar}; transition: width 0.35s ease;"></div>
                </div>

                <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; font-size: 0.84rem; color: var(--text-300);">
                  <button type="button" class="stage-drill-trigger" data-drill="mod:${m.key}:con" style="background: ${statsDrillKey === `mod:${m.key}:con` ? "rgba(56, 189, 248, 0.14)" : "transparent"}; border: 1px solid ${statsDrillKey === `mod:${m.key}:con` ? "rgba(56, 189, 248, 0.35)" : "transparent"}; color: inherit; padding: 0.18rem 0.5rem; margin-left: -0.5rem; border-radius: 6px; cursor: pointer; font-size: 0.83rem;">
                    <strong style="color: ${pal.pillCol}; font-weight: 800;">${m.con.length}</strong> con virtualidad · ${m.pct}%
                  </button>
                  <button type="button" class="stage-drill-trigger" data-drill="mod:${m.key}:sin" style="background: ${statsDrillKey === `mod:${m.key}:sin` ? "rgba(148, 163, 184, 0.16)" : "transparent"}; border: 1px solid ${statsDrillKey === `mod:${m.key}:sin` ? "rgba(148, 163, 184, 0.35)" : "transparent"}; color: var(--text-300); padding: 0.18rem 0.5rem; margin-right: -0.5rem; border-radius: 6px; cursor: pointer; font-size: 0.83rem;">
                    <strong style="color: var(--text-100); font-weight: 700;">${m.sin.length}</strong> sin virtualidad
                  </button>
                </div>
              </div>
            `;
          }).join("")}
        </div>

        <!-- Gráfico Comparativo Agrupado Limpio -->
        <div style="padding: 1.35rem 1.5rem; border-radius: 12px; background-color: rgba(8, 14, 29, 0.55); border: 1px solid var(--border-color);">
          <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 1.1rem;">
            <span style="font-size: 0.95rem; font-weight: 700; color: var(--text-100);">Comparativa: Total de Planes vs. Con Virtualidad</span>
            <div style="display: flex; align-items: center; gap: 14px; font-size: 0.76rem; color: var(--text-300);">
              <span style="display: inline-flex; align-items: center; gap: 6px;"><span style="width: 10px; height: 10px; border-radius: 3px; background: #334155; border: 1px solid #475569;"></span>Total Programas</span>
              <span style="display: inline-flex; align-items: center; gap: 6px;"><span style="width: 10px; height: 10px; border-radius: 3px; background: #38bdf8;"></span>Con Virtualidad</span>
            </div>
          </div>

          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.25rem; align-items: end; height: 155px; padding-top: 22px; border-bottom: 1px solid var(--border-color);">
            ${modalidadesVirt.map(m => {
              const totH = Math.max(m.list.length > 0 ? 10 : 3, Math.round((m.list.length / maxModCount) * 112));
              const conH = m.con.length > 0 ? Math.max(10, Math.round((m.con.length / maxModCount) * 112)) : 3;
              return `
                <div style="display: flex; justify-content: center; align-items: flex-end; gap: 12px; height: 100%;">
                  <div class="stage-drill-trigger" data-drill="mod:${m.key}:all" title="Ver todos en ${m.label} (${m.list.length})" style="display: flex; flex-direction: column; align-items: center; gap: 5px; cursor: pointer;">
                    <span style="font-size: 0.76rem; font-weight: 700; color: var(--text-300); font-variant-numeric: tabular-nums;">${m.list.length}</span>
                    <div style="width: 32px; height: ${totH}px; background: #334155; border-radius: 6px 6px 0 0; transition: filter 0.15s;" onmouseover="this.style.filter='brightness(1.2)'" onmouseout="this.style.filter='none'"></div>
                  </div>
                  <div class="stage-drill-trigger" data-drill="mod:${m.key}:con" title="Ver con virtualidad en ${m.label} (${m.con.length})" style="display: flex; flex-direction: column; align-items: center; gap: 5px; cursor: pointer;">
                    <span style="font-size: 0.76rem; font-weight: 800; color: #38bdf8; font-variant-numeric: tabular-nums;">${m.con.length}</span>
                    <div style="width: 32px; height: ${conH}px; background: ${m.con.length > 0 ? "#38bdf8" : "rgba(56,189,248,0.22)"}; border-radius: 6px 6px 0 0; transition: filter 0.15s;" onmouseover="this.style.filter='brightness(1.15)'" onmouseout="this.style.filter='none'"></div>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.25rem; padding-top: 0.65rem; text-align: center; font-size: 0.8rem; font-weight: 600; color: var(--text-300);">
            ${modalidadesVirt.map(m => `<span>${m.label}</span>`).join("")}
          </div>
        </div>
      `;
    } else if (statsStageTab === "actualizacion") {
      leftStageHtml = `
        <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
          <h3 style="margin: 0; font-size: 1.15rem; font-weight: 700; color: var(--text-100);">
            Estado Regulatorio SUNEDU y Actividad por Nivel
          </h3>
          <span style="font-size: 0.8rem; color: var(--text-400);">Haz clic en cualquier bloque para listar sus programas</span>
        </div>

        <!-- Bloque 1: Declarados vs No Declarados -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 1rem;">
          <div class="stage-drill-trigger" data-drill="act:sunedu:si" style="padding: 1.2rem 1.35rem; border-radius: 12px; background: rgba(8, 14, 29, 0.55); border: 1px solid ${statsDrillKey === "act:sunedu:si" ? "rgba(16, 185, 129, 0.55)" : "var(--border-color)"}; cursor: pointer; display: flex; flex-direction: column; gap: 0.65rem;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <span style="font-size: 0.84rem; font-weight: 600; color: var(--text-200);">Actualizados (SUNEDU)</span>
              <span style="font-size: 0.78rem; font-weight: 800; color: #34d399;">${pctActFmt}%</span>
            </div>
            <div style="font-size: 1.75rem; font-weight: 800; color: #34d399; font-variant-numeric: tabular-nums;">${actualizados.length} <span style="font-size: 0.82rem; font-weight: 500; color: var(--text-400);">planes</span></div>
            <div style="height: 8px; border-radius: 999px; background: rgba(148,163,184,0.14); overflow: hidden;">
              <div style="width: ${pctActualizados}%; height: 100%; background: #10b981; border-radius: 999px;"></div>
            </div>
          </div>

          <div class="stage-drill-trigger" data-drill="act:sunedu:no" style="padding: 1.2rem 1.35rem; border-radius: 12px; background: rgba(8, 14, 29, 0.55); border: 1px solid ${statsDrillKey === "act:sunedu:no" ? "rgba(248, 113, 113, 0.55)" : "var(--border-color)"}; cursor: pointer; display: flex; flex-direction: column; gap: 0.65rem;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <span style="font-size: 0.84rem; font-weight: 600; color: var(--text-200);">No Actualizados / Pendientes</span>
              <span style="font-size: 0.78rem; font-weight: 800; color: #f87171;">${pctNoActFmt}%</span>
            </div>
            <div style="font-size: 1.75rem; font-weight: 800; color: #f87171; font-variant-numeric: tabular-nums;">${noActualizados.length} <span style="font-size: 0.82rem; font-weight: 500; color: var(--text-400);">planes</span></div>
            <div style="height: 8px; border-radius: 999px; background: rgba(148,163,184,0.14); overflow: hidden;">
              <div style="width: ${pctNoActualizados}%; height: 100%; background: #ef4444; border-radius: 999px;"></div>
            </div>
          </div>
        </div>

        <!-- Bloque 2: Activos vs Inactivos por Nivel Académico -->
        <div style="padding: 1.35rem 1.5rem; border-radius: 12px; background: rgba(8, 14, 29, 0.55); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 1.05rem;">
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
            <span style="font-size: 0.96rem; font-weight: 700; color: var(--text-100);">Portafolio Activo vs. Inactivo por Nivel Académico</span>
            <div style="display: flex; gap: 12px; font-size: 0.76rem; color: var(--text-300);">
              <span style="display: inline-flex; align-items: center; gap: 5px;"><span style="width: 9px; height: 9px; border-radius: 50%; background: #10b981;"></span>Activos (${activos.length})</span>
              <span style="display: inline-flex; align-items: center; gap: 5px;"><span style="width: 9px; height: 9px; border-radius: 50%; background: #ef4444;"></span>Inactivos (${inactivos.length})</span>
            </div>
          </div>

          ${levelRows.map(lr => {
            const totLv = lr.act.length + lr.inact.length;
            const actPct = totLv > 0 ? (lr.act.length / totLv) * 100 : 0;
            return `
              <div style="display: flex; flex-direction: column; gap: 0.45rem; padding-bottom: 0.75rem; border-bottom: 1px solid rgba(148,163,184,0.08);">
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
                  <button type="button" class="stage-drill-trigger" data-drill="act:lvl:${lr.label}:ALL" style="background: transparent; border: none; padding: 0; color: var(--text-100); font-size: 0.9rem; font-weight: 700; cursor: pointer;">
                    ${lr.label} <span style="font-weight: 500; color: var(--text-400); font-size: 0.8rem;">(${totLv} total)</span>
                  </button>
                  <div style="display: flex; gap: 8px;">
                    <button type="button" class="stage-drill-trigger" data-drill="act:lvl:${lr.label}:ACTIVO" style="padding: 0.2rem 0.6rem; border-radius: 999px; background: rgba(16, 185, 129, 0.14); color: #34d399; border: 1px solid ${statsDrillKey === `act:lvl:${lr.label}:ACTIVO` ? "#34d399" : "rgba(16, 185, 129, 0.25)"}; font-size: 0.75rem; font-weight: 700; cursor: pointer;">
                      ${lr.act.length} Activos
                    </button>
                    <button type="button" class="stage-drill-trigger" data-drill="act:lvl:${lr.label}:INACTIVO" style="padding: 0.2rem 0.6rem; border-radius: 999px; background: rgba(248, 113, 113, 0.12); color: #f87171; border: 1px solid ${statsDrillKey === `act:lvl:${lr.label}:INACTIVO` ? "#f87171" : "rgba(248, 113, 113, 0.22)"}; font-size: 0.75rem; font-weight: 700; cursor: pointer;">
                      ${lr.inact.length} Inactivos
                    </button>
                  </div>
                </div>
                <div style="height: 9px; border-radius: 999px; background: rgba(239, 68, 68, 0.24); overflow: hidden;">
                  <div style="width: ${actPct}%; height: 100%; background: #10b981; border-radius: 999px;"></div>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    } else if (statsStageTab === "anios") {
      const maxYrVal = Math.max(...declaredYears.map(y => declaredYearCounts[y]), 1);
      const totalDeclaradosActivos = declaredYears.reduce((a, y) => a + declaredYearCounts[y], 0);

      leftStageHtml = `
        <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
          <h3 style="margin: 0; font-size: 1.15rem; font-weight: 700; color: var(--text-100);">
            Evolución de Declaraciones SUNEDU por Año (Activos)
          </h3>
          <span style="font-size: 0.8rem; color: var(--text-400);">Total declarados activos: ${totalDeclaradosActivos}</span>
        </div>

        <div style="padding: 1.6rem 1.5rem 1.25rem; border-radius: 12px; background: rgba(8, 14, 29, 0.55); border: 1px solid var(--border-color);">
          <div style="display: grid; grid-template-columns: repeat(${declaredYears.length}, 1fr); gap: 1rem; align-items: end; height: 220px; padding-top: 26px; border-bottom: 1px solid var(--border-color);">
            ${declaredYears.map((yr, idx) => {
              const cnt = declaredYearCounts[yr];
              const barH = cnt > 0 ? Math.max(14, Math.round((cnt / maxYrVal) * 168)) : 4;
              const isSel = statsDrillKey === `yr:${yr}`;
              const col = isSel ? "#34d399" : "#38bdf8";
              return `
                <div class="stage-drill-trigger" data-drill="yr:${yr}" style="display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; gap: 8px; cursor: pointer;">
                  <span style="font-size: 0.92rem; font-weight: 800; color: ${isSel ? "#34d399" : "var(--text-100)"}; font-variant-numeric: tabular-nums;">${cnt}</span>
                  <div style="width: 100%; max-width: 54px; height: ${barH}px; border-radius: 8px 8px 0 0; background: ${cnt > 0 ? `linear-gradient(180deg, ${col}, ${isSel ? "#059669" : "#0284c7"})` : "rgba(148,163,184,0.18)"}; box-shadow: ${isSel ? "0 0 16px rgba(52, 211, 153, 0.35)" : "none"}; transition: transform 0.15s, filter 0.15s;" onmouseover="this.style.filter='brightness(1.15)'" onmouseout="this.style.filter='none'"></div>
                </div>
              `;
            }).join("")}
          </div>
          <div style="display: grid; grid-template-columns: repeat(${declaredYears.length}, 1fr); gap: 1rem; padding-top: 0.75rem; text-align: center;">
            ${declaredYears.map(yr => {
              const isSel = statsDrillKey === `yr:${yr}`;
              return `<span class="stage-drill-trigger" data-drill="yr:${yr}" style="font-size: 0.84rem; font-weight: ${isSel ? "800" : "600"}; color: ${isSel ? "#34d399" : "var(--text-300)"}; cursor: pointer;">${yr}</span>`;
            }).join("")}
          </div>
        </div>

        <!-- Tarjetas rápidas por año -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 0.75rem;">
          ${declaredYears.map(yr => {
            const isSel = statsDrillKey === `yr:${yr}`;
            return `
              <button type="button" class="stage-drill-trigger" data-drill="yr:${yr}" style="padding: 0.85rem 1rem; border-radius: 10px; background: rgba(8, 14, 29, 0.55); border: 1px solid ${isSel ? "#34d399" : "var(--border-color)"}; display: flex; justify-content: space-between; align-items: center; cursor: pointer;">
                <span style="font-size: 0.82rem; color: var(--text-300); font-weight: 600;">Año ${yr}</span>
                <span style="font-size: 0.92rem; color: ${isSel ? "#34d399" : "#38bdf8"}; font-weight: 800;">${declaredYearCounts[yr]}</span>
              </button>
            `;
          }).join("")}
        </div>
      `;
    } else if (statsStageTab === "vigencia") {
      const vigBands = [
        { key: "less3", label: "< 3 años", sub: "Actualizado", col: "#34d399", bg: "rgba(16, 185, 129, 0.14)", total: totalLess3 },
        { key: "equal3", label: "3 años", sub: "Próx. Vencer", col: "#60a5fa", bg: "rgba(96, 165, 250, 0.14)", total: totalEqual3 },
        { key: "range4to6", label: "4 a 6 años", sub: "En riesgo", col: "#fbbf24", bg: "rgba(251, 191, 36, 0.14)", total: totalRange4to6 },
        { key: "more6", label: "7 a + años", sub: "Obsoleto", col: "#f87171", bg: "rgba(248, 113, 113, 0.14)", total: totalMore6 }
      ];

      leftStageHtml = `
        <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px;">
          <div>
            <h3 style="margin: 0; font-size: 1.15rem; font-weight: 700; color: var(--text-100);">
              Semáforo de Vigencia Curricular (Programas Activos)
            </h3>
            <p style="margin: 3px 0 0; font-size: 0.78rem; color: var(--text-400);">Antigüedad desde la última resolución aprobada respecto al año 2026 (${totalActivos} programas activos).</p>
          </div>
        </div>

        <!-- 4 Bandas Resumen Clicables -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(135px, 1fr)); gap: 0.85rem;">
          ${vigBands.map(b => {
            const k = `vig:todos:${b.key}`;
            const isSel = statsDrillKey === k;
            return `
              <div class="stage-drill-trigger" data-drill="${k}" style="padding: 1rem 1.1rem; border-radius: 12px; background: rgba(8, 14, 29, 0.55); border: 1px solid ${isSel ? b.col : "var(--border-color)"}; cursor: pointer; display: flex; flex-direction: column; gap: 4px;">
                <span style="font-size: 0.76rem; font-weight: 700; color: ${b.col}; text-transform: uppercase;">${b.label}</span>
                <span style="font-size: 1.55rem; font-weight: 800; color: var(--text-100); font-variant-numeric: tabular-nums;">${b.total}</span>
                <span style="font-size: 0.73rem; color: var(--text-400);">${b.sub}</span>
              </div>
            `;
          }).join("")}
        </div>

        <!-- Matriz Espaciada por Nivel Académico -->
        <div style="padding: 1.25rem 1.35rem; border-radius: 12px; background: rgba(8, 14, 29, 0.55); border: 1px solid var(--border-color); overflow-x: auto;">
          <table style="width: 100%; border-collapse: collapse; font-size: 0.84rem;">
            <thead>
              <tr style="border-bottom: 1px solid var(--border-color); font-size: 0.73rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--text-400);">
                <th style="padding: 0.65rem 0.5rem; text-align: left;">Nivel Académico</th>
                <th style="padding: 0.65rem 0.4rem; text-align: center; color: #34d399;">&lt; 3 años</th>
                <th style="padding: 0.65rem 0.4rem; text-align: center; color: #60a5fa;">3 años</th>
                <th style="padding: 0.65rem 0.4rem; text-align: center; color: #fbbf24;">4 a 6 años</th>
                <th style="padding: 0.65rem 0.4rem; text-align: center; color: #f87171;">7 a + años</th>
                <th style="padding: 0.65rem 0.5rem; text-align: center; color: var(--text-200);">Total</th>
              </tr>
            </thead>
            <tbody>
              ${levels.map(level => {
                const d = matrix[level];
                const cellPill = (val, bKey, col, bg) => {
                  const dk = `vig:${level}:${bKey}`;
                  const sel = statsDrillKey === dk;
                  return `<button type="button" class="stage-drill-trigger" data-drill="${dk}" style="min-width: 38px; padding: 0.25rem 0.6rem; border-radius: 999px; background: ${bg}; color: ${col}; border: 1px solid ${sel ? col : "transparent"}; font-weight: 800; font-size: 0.8rem; cursor: pointer;">${val}</button>`;
                };
                return `
                  <tr style="border-bottom: 1px solid rgba(148,163,184,0.08);">
                    <td style="padding: 0.8rem 0.5rem; font-weight: 700; color: var(--text-100);">${level}</td>
                    <td style="padding: 0.8rem 0.4rem; text-align: center;">${cellPill(d.less3, "less3", "#34d399", "rgba(16,185,129,0.14)")}</td>
                    <td style="padding: 0.8rem 0.4rem; text-align: center;">${cellPill(d.equal3, "equal3", "#60a5fa", "rgba(96,165,250,0.14)")}</td>
                    <td style="padding: 0.8rem 0.4rem; text-align: center;">${cellPill(d.range4to6, "range4to6", "#fbbf24", "rgba(251,191,36,0.14)")}</td>
                    <td style="padding: 0.8rem 0.4rem; text-align: center;">${cellPill(d.more6, "more6", "#f87171", "rgba(248,113,113,0.14)")}</td>
                    <td style="padding: 0.8rem 0.5rem; text-align: center;">
                      <button type="button" class="stage-drill-trigger" data-drill="vig:${level}:all" style="background: transparent; border: none; color: var(--text-100); font-weight: 800; font-size: 0.86rem; cursor: pointer;">${d.total}</button>
                    </td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      `;
    }

    statsContainer.innerHTML = `
      <style>
        .prop-a-kpi-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
          gap: 1.5rem;
          margin-bottom: 1.5rem;
        }
        .prop-a-stage-split {
          display: grid;
          grid-template-columns: minmax(0, 62fr) minmax(300px, 38fr);
          gap: 1.5rem;
          align-items: start;
        }
        @media (max-width: 1024px) {
          .prop-a-stage-split {
            grid-template-columns: 1fr;
          }
        }
      </style>

      <!-- 1. Barra Superior de Resumen Estadístico -->
      <div style="display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 1.25rem; margin-top: 0.75rem; margin-bottom: 1.5rem;">
        <div>
          <h3 style="margin: 0; font-size: 1.45rem; font-weight: 700; color: var(--text-100); letter-spacing: -0.015em;">
            Resumen Estadístico de Planes de Estudio
          </h3>
          <p style="margin: 5px 0 0; font-size: 0.88rem; color: var(--text-300);">
            Monitoreo dinámico de actualización SUNEDU, modalidades, virtualidad y vigencia curricular
          </p>
        </div>

        <div style="display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap;">
          <select id="stats-faculty-select" class="input-control" style="background-color: var(--bg-dark-900); border: 1px solid var(--border-color); color: var(--text-100); font-size: 0.84rem; min-width: 235px; padding: 0.55rem 0.9rem; border-radius: 8px; font-weight: 600; cursor: pointer;">
            <option value="todos">Facultad: Todas las Facultades</option>
            ${facultades.map(f => `<option value="${f}" ${filterFacultad === f ? "selected" : ""}>Facultad: ${f}</option>`).join("")}
          </select>
          <button id="btn-export-word" class="btn" style="background-color: #38bdf8; color: #082f49; border: none; padding: 0.58rem 1.05rem; border-radius: 8px; font-size: 0.84rem; font-weight: 700; display: inline-flex; align-items: center; gap: 7px; cursor: pointer; transition: filter 0.15s;" onmouseover="this.style.filter='brightness(1.08)'" onmouseout="this.style.filter='none'">
            <i data-lucide="file-text" style="width: 16px; height: 16px;"></i>
            <span>Exportar Reporte (Word)</span>
          </button>
        </div>
      </div>

      <!-- 2. Fila Superior: 4 Tarjetas Ejecutivas Espaciadas -->
      <div class="prop-a-kpi-grid">
        <!-- KPI 1: Portafolio Total -->
        <div class="card" style="padding: 1.55rem 1.65rem; border-radius: 14px; background-color: var(--bg-dark-900); border: 1px solid var(--border-color); display: flex; flex-direction: column; justify-content: space-between; gap: 0.95rem; margin: 0;">
          <div style="display: flex; align-items: center; justify-content: space-between;">
            <span style="font-size: 0.8rem; font-weight: 600; color: var(--text-300);">Portafolio Total</span>
            <i data-lucide="folder-kanban" style="width: 18px; height: 18px; color: var(--text-400);"></i>
          </div>
          <div style="font-size: 2.35rem; font-weight: 800; color: var(--text-100); line-height: 1.1; font-variant-numeric: tabular-nums;">
            ${totalProgs}
          </div>
          <div style="display: flex; flex-wrap: wrap; gap: 8px;">
            <button type="button" class="kpi-jump-btn" data-tab="actualizacion" data-drill="act:estado:ACTIVO" style="display: inline-flex; align-items: center; gap: 6px; padding: 0.24rem 0.68rem; border-radius: 999px; background: rgba(16, 185, 129, 0.14); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.24); font-size: 0.75rem; font-weight: 700; cursor: pointer;">
              <span style="width: 6px; height: 6px; border-radius: 50%; background: #34d399;"></span>
              ${activos.length} Activos
            </button>
            <button type="button" class="kpi-jump-btn" data-tab="actualizacion" data-drill="act:estado:INACTIVO" style="display: inline-flex; align-items: center; gap: 6px; padding: 0.24rem 0.68rem; border-radius: 999px; background: rgba(248, 113, 113, 0.14); color: #f87171; border: 1px solid rgba(248, 113, 113, 0.24); font-size: 0.75rem; font-weight: 700; cursor: pointer;">
              <span style="width: 6px; height: 6px; border-radius: 50%; background: #f87171;"></span>
              ${inactivos.length} Inactivos
            </button>
          </div>
        </div>

        <!-- KPI 2: Declarados a SUNEDU -->
        <div class="card kpi-jump-btn" data-tab="actualizacion" data-drill="act:sunedu:si" style="padding: 1.55rem 1.65rem; border-radius: 14px; background-color: var(--bg-dark-900); border: 1px solid var(--border-color); display: flex; flex-direction: column; justify-content: space-between; gap: 0.95rem; margin: 0; cursor: pointer;">
          <div style="display: flex; align-items: center; justify-content: space-between;">
            <span style="font-size: 0.8rem; font-weight: 600; color: var(--text-300);">Declarados a SUNEDU</span>
            <i data-lucide="shield-check" style="width: 18px; height: 18px; color: #34d399;"></i>
          </div>
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px;">
            <div style="font-size: 2.35rem; font-weight: 800; color: var(--text-100); line-height: 1.1; font-variant-numeric: tabular-nums;">
              ${pctActFmt}%
            </div>
            <svg width="48" height="48" viewBox="0 0 36 36" style="transform: rotate(-90deg); flex-shrink: 0;">
              <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(148,163,184,0.18)" stroke-width="3.5"></circle>
              <circle cx="18" cy="18" r="15" fill="none" stroke="#34d399" stroke-width="3.5" stroke-dasharray="${ringCirc}" stroke-dashoffset="${ringOffset}" stroke-linecap="round"></circle>
            </svg>
          </div>
          <div style="font-size: 0.82rem; color: var(--text-300);">
            ${actualizados.length} actualizados de ${totalProgs} planes
          </div>
        </div>

        <!-- KPI 3: Distribución Modal -->
        <div class="card kpi-jump-btn" data-tab="modalidad" data-drill="mod:presencial:all" style="padding: 1.55rem 1.65rem; border-radius: 14px; background-color: var(--bg-dark-900); border: 1px solid var(--border-color); display: flex; flex-direction: column; justify-content: space-between; gap: 0.95rem; margin: 0; cursor: pointer;">
          <div style="display: flex; align-items: center; justify-content: space-between;">
            <span style="font-size: 0.8rem; font-weight: 600; color: var(--text-300);">Distribución Modal</span>
            <i data-lucide="network" style="width: 18px; height: 18px; color: #c4b5fd;"></i>
          </div>
          <div style="font-size: 1.85rem; font-weight: 800; color: var(--text-100); line-height: 1.15; font-variant-numeric: tabular-nums;">
            ${countPresencial} Presencial
          </div>
          <div style="font-size: 0.82rem; color: var(--text-300);">
            ${countSemipresencial} Semipresencial · ${countDistancia} A Distancia
          </div>
        </div>

        <!-- KPI 4: Programas con Virtualidad -->
        <div class="card kpi-jump-btn" data-tab="modalidad" data-drill="mod:all:con" style="padding: 1.55rem 1.65rem; border-radius: 14px; background-color: var(--bg-dark-900); border: 1px solid var(--border-color); display: flex; flex-direction: column; justify-content: space-between; gap: 0.95rem; margin: 0; cursor: pointer;">
          <div style="display: flex; align-items: center; justify-content: space-between;">
            <span style="font-size: 0.8rem; font-weight: 600; color: var(--text-300);">Programas con Virtualidad</span>
            <i data-lucide="monitor" style="width: 18px; height: 18px; color: #38bdf8;"></i>
          </div>
          <div style="font-size: 2.35rem; font-weight: 800; color: #38bdf8; line-height: 1.1; font-variant-numeric: tabular-nums;">
            ${totalVirtCon}
          </div>
          <div style="font-size: 0.82rem; color: var(--text-300); line-height: 1.35;">
            ${virtSubParts.join(" · ")}
          </div>
        </div>
      </div>

      <!-- 3. Fila Inferior: Escenario Único Interactivo con Píldoras + Panel Lateral Fijo -->
      <div class="card" style="padding: 1.75rem; border-radius: 16px; background-color: var(--bg-dark-900); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 1.6rem; margin: 0;">
        
        <!-- Selector Segmentado de Píldoras -->
        <div style="border-bottom: 1px solid var(--border-color); padding-bottom: 1.1rem; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.75rem;">
          <div style="display: inline-flex; flex-wrap: wrap; gap: 6px; padding: 6px; border-radius: 12px; background-color: rgba(8, 14, 29, 0.7); border: 1px solid var(--border-color);">
            ${[
              { id: "modalidad", label: "Modalidad y Virtualidad" },
              { id: "actualizacion", label: "Actualización y Actividad" },
              { id: "anios", label: "Declaraciones por Año (2021–2026)" },
              { id: "vigencia", label: "Semáforo de Vigencia" }
            ].map(tab => {
              const active = statsStageTab === tab.id;
              return `
                <button type="button" class="stage-pill-tab" data-stage-tab="${tab.id}" style="padding: 0.52rem 1.05rem; border-radius: 8px; border: none; font-size: 0.84rem; font-weight: ${active ? "700" : "600"}; background-color: ${active ? "#38bdf8" : "transparent"}; color: ${active ? "#082f49" : "var(--text-300)"}; cursor: pointer; transition: all 0.18s;">
                  ${tab.label}
                </button>
              `;
            }).join("")}
          </div>
        </div>

        <!-- Cuerpo Dividido 62% Izquierda / 38% Derecha -->
        <div class="prop-a-stage-split">
          
          <!-- Panel Izquierdo (62%) -->
          <div style="display: flex; flex-direction: column; gap: 1.35rem;">
            ${leftStageHtml}
          </div>

          <!-- Panel Derecho Fijo (38% — Drill-Down con Buscador en Vivo) -->
          <div style="padding: 1.35rem 1.4rem; border-radius: 14px; background-color: rgba(8, 14, 29, 0.55); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 1rem;">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
              <h4 style="margin: 0; font-size: 0.96rem; font-weight: 700; color: var(--text-100); line-height: 1.35;">
                ${activeDrill.title} (${activeDrill.items.length})
              </h4>
            </div>

            <div style="position: relative;">
              <input type="text" id="stage-drill-search" autocomplete="off" spellcheck="false" placeholder="Filtrar programa..." value="${statsDrillSearch.replace(/"/g, "&quot;")}" style="width: 100%; background-color: var(--bg-dark-900); color: var(--text-100); border: 1px solid var(--border-color); border-radius: 8px; padding: 0.55rem 0.85rem 0.55rem 2.2rem; font-size: 0.83rem; outline: none;" onfocus="this.style.borderColor='#38bdf8'" onblur="this.style.borderColor='var(--border-color)'" />
              <i data-lucide="search" style="width: 15px; height: 15px; color: var(--text-400); position: absolute; left: 11px; top: 50%; transform: translateY(-50%); pointer-events: none;"></i>
            </div>

            <div id="stage-drill-list" style="display: flex; flex-direction: column; max-height: 500px; overflow-y: auto; padding-right: 4px;">
              ${renderDrillItemsHtml(statsDrillSearch)}
            </div>
          </div>

        </div>
      </div>
    `;

    // Inicializar iconos Lucide
    if (window.lucide) window.lucide.createIcons();

    // Eventos de cambio de píldora en el escenario central
    statsContainer.querySelectorAll(".stage-pill-tab").forEach(btn => {
      btn.onclick = () => {
        const nextTab = btn.getAttribute("data-stage-tab");
        if (nextTab && nextTab !== statsStageTab) {
          statsStageTab = nextTab;
          statsDrillKey = defaultKeyForTab(nextTab);
          drawEstadisticas();
        }
      };
    });

    // Eventos de salto directo desde los KPIs superiores
    statsContainer.querySelectorAll(".kpi-jump-btn").forEach(el => {
      el.onclick = (e) => {
        e.stopPropagation();
        const targetTab = el.getAttribute("data-tab");
        const targetDrill = el.getAttribute("data-drill");
        if (targetTab) statsStageTab = targetTab;
        if (targetDrill) statsDrillKey = targetDrill;
        drawEstadisticas();
      };
    });

    // Eventos de selección (Drill-Down) dentro del panel izquierdo
    statsContainer.querySelectorAll(".stage-drill-trigger").forEach(el => {
      el.onclick = (e) => {
        e.stopPropagation();
        const key = el.getAttribute("data-drill");
        if (key && drillCatalog[key]) {
          statsDrillKey = key;
          drawEstadisticas();
        }
      };
    });

    // Buscador en vivo del panel derecho (actualiza solo la lista sin perder el foco)
    const drillSearchInput = statsContainer.querySelector("#stage-drill-search");
    if (drillSearchInput) {
      drillSearchInput.oninput = (e) => {
        statsDrillSearch = e.target.value;
        const listEl = statsContainer.querySelector("#stage-drill-list");
        if (listEl) {
          listEl.innerHTML = renderDrillItemsHtml(statsDrillSearch);
        }
      };
    }

    // Selector de Facultad
    const statsSelect = statsContainer.querySelector("#stats-faculty-select");
    if (statsSelect) {
      statsSelect.onchange = (e) => {
        filterFacultad = e.target.value;
        const relSelect = container.querySelector("#filter-facultad");
        if (relSelect) relSelect.value = filterFacultad;
        drawEstadisticas();
      };
    }

    // Exportar Reporte Word
    const btnExportWord = statsContainer.querySelector("#btn-export-word");
    if (btnExportWord) {
      btnExportWord.onclick = () => {
        exportarReporteWord();
      };
    }

    const generateCoverPageImage = (reportTitle, subTitle = "") => {
      return new Promise((resolve) => {
        const img = new Image();
        img.src = 'assets/caratula.jpg';
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 724;
          canvas.height = 1024;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(60, 440, 620, 180);
          ctx.fillRect(60, 725, 120, 30);
          ctx.fillStyle = '#0b2545';
          ctx.font = "bold 26px Georgia, 'Times New Roman', serif";
          const fullTitleText = subTitle ? reportTitle + "\n" + subTitle : reportTitle;
          const lines = fullTitleText.split('\n');
          let currentY = 488;
          const x = 64;
          const maxWidth = 600;
          const lineHeight = 34;
          for (const lineText of lines) {
            const words = lineText.split(' ');
            let line = '';
            for (let n = 0; n < words.length; n++) {
              let testLine = line + words[n] + ' ';
              let metrics = ctx.measureText(testLine);
              if (metrics.width > maxWidth && n > 0) {
                ctx.fillText(line, x, currentY);
                line = words[n] + ' ';
                currentY += lineHeight;
              } else {
                line = testLine;
              }
            }
            ctx.fillText(line, x, currentY);
            currentY += lineHeight;
          }
          ctx.font = "bold 26px Georgia, 'Times New Roman', serif";
          ctx.fillStyle = '#0b2545';
          ctx.fillText(new Date().getFullYear().toString(), 64, 750);
          resolve(canvas.toDataURL('image/jpeg', 0.95));
        };
        img.onerror = () => {
          resolve('');
        };
      });
    };

    const exportarReporteWord = async () => {
      const facultadTitle = filterFacultad === "todos" ? "Todas las Facultades" : filterFacultad;
      const reportTitle = "REPORTE ESTADÍSTICO DE PLANES DE ESTUDIO";
      const currentYear = new Date().getFullYear();

      // Generar imagen de carátula
      const coverImg = await generateCoverPageImage(reportTitle, "FACULTAD: " + facultadTitle);

      // Construcción del contenido HTML del Word con diseño institucional y análisis detallados
      let docHTML = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8">
        <title>Reporte Estadístico de Planes de Estudio - UPT</title>
        <!--[if gte mso 9]>
        <xml>
          <w:WordDocument>
            <w:View>Print</w:View>
            <w:Zoom>100</w:Zoom>
            <w:DoNotOptimizeForBrowser/>
          </w:WordDocument>
        </xml>
        <![endif]-->
        <style>
          @page CoverPage {
            size: 210mm 297mm;
            margin: 0mm 0mm 0mm 0mm;
            mso-header-margin: 0mm;
            mso-footer-margin: 0mm;
            mso-header: none;
            mso-footer: none;
          }
          @page SectionRpt {
            size: 210mm 297mm;
            margin: 25mm 25mm 25mm 25mm;
            mso-header-margin: 15mm;
            mso-footer-margin: 15mm;
            mso-header: none;
            mso-footer: none;
          }
          div.Cover {
            page: CoverPage;
            margin: 0mm;
            padding: 0mm;
            width: 210mm;
            height: 297mm;
          }
          div.Report {
            page: SectionRpt;
          }
          body {
            font-family: 'Arial', sans-serif;
            font-size: 11pt;
            color: #2d3748;
            line-height: 1.6;
          }
          h1 {
            font-size: 20pt;
            color: #0b2545;
            text-align: center;
            margin-top: 50px;
            margin-bottom: 10px;
            font-weight: bold;
          }
          h2 {
            font-size: 14pt;
            color: #134074;
            border-bottom: 2px solid #0078d4;
            padding-bottom: 5px;
            margin-top: 30px;
            margin-bottom: 15px;
            font-weight: bold;
          }
          h3 {
            font-size: 12pt;
            color: #2d3748;
            margin-top: 20px;
            margin-bottom: 10px;
            font-weight: bold;
          }
          p {
            margin-bottom: 12px;
            text-align: justify;
          }
          table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 15px;
            margin-bottom: 20px;
          }
          table.data-table th {
            background-color: #134074;
            color: #ffffff;
            font-weight: bold;
            padding: 8px 10px;
            font-size: 10pt;
            border: 1px solid #cbd5e0;
            text-align: left;
          }
          table.data-table td {
            padding: 8px 10px;
            font-size: 9.5pt;
            border: 1px solid #cbd5e0;
          }
          table.data-table tr.total-row {
            font-weight: bold;
            background-color: #e6f2ff;
          }
          .analysis-box {
            background-color: #f8fafc;
            border-left: 4px solid #0078d4;
            padding: 12px 18px;
            margin-top: 15px;
            margin-bottom: 25px;
            font-style: italic;
          }
          .analysis-title {
            font-weight: bold;
            color: #0078d4;
            margin-bottom: 6px;
            font-size: 10.5pt;
            font-style: normal;
          }
          .page-break {
            page-break-before: always;
            clear: both;
          }
          .text-center {
            text-align: center;
          }
        </style>
      </head>
      <body>

        <!-- PÁGINA 1: PORTADA (Con la imagen generada, sin bordes, formato A4) -->
        ${coverImg ? `
        <div class="Cover">
          <table border="0" cellpadding="0" cellspacing="0" style="width: 210mm; height: 297mm; border-collapse: collapse; margin: 0; padding: 0;">
            <tr>
              <td style="text-align: center; vertical-align: top; padding: 0; margin: 0; width: 210mm; height: 297mm;">
                <img src="${coverImg}" style="width: 210mm; height: 297mm; display: block; margin: 0; padding: 0;" />
              </td>
            </tr>
          </table>
        </div>
        ` : ''}

        <div class="Report">
          <!-- PÁGINA 2: ACTUALIZACIÓN GLOBAL -->
          <h2>1. ACTUALIZACIÓN GLOBAL DE PLANES DE ESTUDIO (SUNEDU)</h2>
          <p>
            El primer indicador evalúa el cumplimiento regulatorio de los planes de estudio en función de su declaración e informe de actualización ante la Superintendencia Nacional de Educación Superior Universitaria (SUNEDU). Este registro binario diferencia a los programas que cuentan con el trámite correspondiente finalizado de aquellos pendientes de validación.
          </p>

          <table class="data-table">
            <thead>
              <tr>
                <th>Estado de Declaración a SUNEDU</th>
                <th style="text-align: center; width: 25%;">Cantidad de Planes</th>
                <th style="text-align: center; width: 25%;">Porcentaje (%)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Planes Actualizados (Enviado a SUNEDU)</td>
                <td class="text-center" style="font-weight: bold; color: #0078d4;">${actualizados.length}</td>
                <td class="text-center" style="font-weight: bold; color: #0078d4;">${Math.round(pctActualizados * 100) / 100}%</td>
              </tr>
              <tr>
                <td>Planes No Actualizados (Pendientes / No Declarados)</td>
                <td class="text-center" style="font-weight: bold; color: #134074;">${noActualizados.length}</td>
                <td class="text-center" style="font-weight: bold; color: #134074;">${Math.round(pctNoActualizados * 100) / 100}%</td>
              </tr>
              <tr class="total-row">
                <td>Total Evaluado</td>
                <td class="text-center">${totalProgs}</td>
                <td class="text-center">100.00%</td>
              </tr>
            </tbody>
          </table>

          <div class="analysis-box">
            <div class="analysis-title">ANÁLISIS ESTADÍSTICO PROFESIONAL EN GESTIÓN EDUCATIVA (Estadístico Senior)</div>
            <p>
              Desde la perspectiva del análisis cuantitativo aplicado a la gestión educativa, la tasa de actualización global de los planes de estudio representa un indicador de calidad de tipo binario (cumplimiento regulatorio versus rezago) crítico para la acreditación y el licenciamiento continuo de la universidad. Al evaluar la facultad o conjunto de programas analizados (${facultadTitle}), con un total de ${totalProgs} planes de estudio, se observa que el ${Math.round(pctActualizados * 100) / 100}% se encuentra en estado actualizado ante SUNEDU (equivalente a ${actualizados.length} planes), mientras que el ${Math.round(pctNoActualizados * 100) / 100}% se mantiene pendiente de declaración o no actualizado (${noActualizados.length} planes). Estadísticamente, una concentración elevada de planes no actualizados incrementa significativamente la variabilidad en los estándares de aprendizaje impartidos y debilita la coherencia curricular de la institución. Para la gestión educativa, este desequilibrio porcentual introduce riesgos administrativos y académicos durante procesos de auditoría externa. Desde un enfoque predictivo, se aconseja priorizar la regularización curricular de los programas pendientes a fin de establecer un límite de confianza del 95% de actualización. De esta manera se homogeniza la calidad docente y se minimiza la desviación típica en el cumplimiento de los estándares de licenciamiento exigidos por las entidades supervisoras nacionales.
            </p>
          </div>

          <div class="page-break"></div>

          <!-- PÁGINA 3: ACTIVOS VS INACTIVOS -->
          <h2>2. ANÁLISIS DE ACTIVIDAD ACADÉMICA Y PORTAFOLIO DE PROGRAMAS</h2>
          <p>
            Este indicador muestra la relación entre los programas académicos que se encuentran en estado ACTIVO frente a aquellos catalogados como INACTIVOS en el portafolio curricular de la institución. La estratificación se realiza por niveles de enseñanza (Pregrado, Maestría, Doctorado y Segunda Especialidad).
          </p>

          <table class="data-table">
            <thead>
              <tr>
                <th>Nivel Académico / Tipo de Programa</th>
                <th style="text-align: center; width: 25%;">Programas Activos</th>
                <th style="text-align: center; width: 25%;">Programas Inactivos</th>
                <th style="text-align: center; width: 20%;">Total Nivel</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Pregrado</td>
                <td class="text-center" style="font-weight: bold;">${activosPregrado.length}</td>
                <td class="text-center" style="color: #4a5568;">${inactivosPregrado.length}</td>
                <td class="text-center">${activosPregrado.length + inactivosPregrado.length}</td>
              </tr>
              <tr>
                <td>Maestría</td>
                <td class="text-center" style="font-weight: bold;">${activosMaestria.length}</td>
                <td class="text-center" style="color: #4a5568;">${inactivosMaestria.length}</td>
                <td class="text-center">${activosMaestria.length + inactivosMaestria.length}</td>
              </tr>
              <tr>
                <td>Doctorado</td>
                <td class="text-center" style="font-weight: bold;">${activosDoctorado.length}</td>
                <td class="text-center" style="color: #4a5568;">${inactivosDoctorado.length}</td>
                <td class="text-center">${activosDoctorado.length + inactivosDoctorado.length}</td>
              </tr>
              <tr>
                <td>Segunda Especialidad</td>
                <td class="text-center" style="font-weight: bold;">${activosSE.length}</td>
                <td class="text-center" style="color: #4a5568;">${inactivosSE.length}</td>
                <td class="text-center">${activosSE.length + inactivosSE.length}</td>
              </tr>
              <tr class="total-row">
                <td>Total General</td>
                <td class="text-center" style="color: #0078d4;">${activos.length}</td>
                <td class="text-center" style="color: #134074;">${inactivos.length}</td>
                <td class="text-center">${activos.length + inactivos.length}</td>
              </tr>
            </tbody>
          </table>

          <div class="analysis-box">
            <div class="analysis-title">ANÁLISIS ESTADÍSTICO PROFESIONAL EN GESTIÓN EDUCATIVA (Estadístico Senior)</div>
            <p>
              El análisis de la distribución de programas académicos en estado activo frente a inactivos, estratificado por niveles de enseñanza (Pregrado, Maestría, Doctorado y Segunda Especialidad), proporciona información diagnóstica esencial para la toma de decisiones estratégicas y la gestión óptima del portafolio curricular. Contamos con un total de ${activos.length} programas activos y ${inactivos.length} programas inactivos dentro del portafolio curricular evaluado. Desde la mirada de la modelación operativa en la gestión educativa, un volumen excesivo de programas inactivos representa recursos docentes e infraestructura subutilizados, incrementando los costos fijos indirectos por programa. Por otro lado, una saturación de programas activos sin una tasa de rotación anual planificada puede dispersar los esfuerzos de autoevaluación e internacionalización. Estadísticamente, se sugiere correlacionar la inactividad de programas con la demanda laboral regional para proyectar el ciclo de vida de los planes académicos. Esto permitirá estructurar un modelo de optimización que prediga con precisión probabilística la necesidad de cierre temporal o rediseño de las menciones académicas de posgrado y pregrado, asegurando la sostenibilidad y competitividad institucional basada en datos de demanda empíricos.
            </p>
          </div>

          <div class="page-break"></div>

          <!-- PÁGINA 4: DISTRIBUCIÓN POR MODALIDAD -->
          <h2>3. DISTRIBUCIÓN POR MODALIDAD DE ESTUDIO Y COBERTURA ACADÉMICA</h2>
          <p>
            La segregación de la oferta académica por modalidades permite evaluar el nivel de flexibilidad educativa y cobertura territorial de la universidad. Las modalidades analizadas corresponden a Presencial, Semipresencial y A Distancia.
          </p>

          <table class="data-table">
            <thead>
              <tr>
                <th>Modalidad de Enseñanza</th>
                <th style="text-align: center; width: 30%;">Número de Programas</th>
                <th style="text-align: center; width: 30%;">Distribución Porcentual (%)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Presencial</td>
                <td class="text-center">${countPresencial}</td>
                <td class="text-center">${totalProgs > 0 ? Math.round((countPresencial / totalProgs) * 10000) / 100 : 0}%</td>
              </tr>
              <tr>
                <td>Semipresencial</td>
                <td class="text-center">${countSemipresencial}</td>
                <td class="text-center">${totalProgs > 0 ? Math.round((countSemipresencial / totalProgs) * 10000) / 100 : 0}%</td>
              </tr>
              <tr>
                <td>A distancia / no presencial</td>
                <td class="text-center">${countDistancia}</td>
                <td class="text-center">${totalProgs > 0 ? Math.round((countDistancia / totalProgs) * 10000) / 100 : 0}%</td>
              </tr>
              <tr class="total-row">
                <td>Total Programas</td>
                <td class="text-center">${countPresencial + countSemipresencial + countDistancia}</td>
                <td class="text-center">100.00%</td>
              </tr>
            </tbody>
          </table>

          <h3>3.1. Desglose de Virtualidad por Modalidad (&gt; 0%)</h3>
          <table class="data-table">
            <thead>
              <tr>
                <th>Modalidad</th>
                <th style="text-align: center;">Total Programas</th>
                <th style="text-align: center;">Con Virtualidad</th>
                <th style="text-align: center;">Sin Virtualidad</th>
                <th style="text-align: center;">% con Virtualidad</th>
                <th style="text-align: center;">Promedio Virt.</th>
              </tr>
            </thead>
            <tbody>
              ${modalidadesVirt.map(m => `
                <tr>
                  <td style="font-weight: bold;">${m.label}</td>
                  <td class="text-center">${m.list.length}</td>
                  <td class="text-center" style="font-weight: bold; color: #0078d4;">${m.con.length}</td>
                  <td class="text-center">${m.sin.length}</td>
                  <td class="text-center" style="font-weight: bold; color: #0078d4;">${m.pct}%</td>
                  <td class="text-center">${m.con.length > 0 ? m.avg + '%' : '—'}</td>
                </tr>
              `).join("")}
              <tr class="total-row">
                <td>Total</td>
                <td class="text-center">${totalVirtProgs}</td>
                <td class="text-center">${totalVirtCon}</td>
                <td class="text-center">${totalVirtSin}</td>
                <td class="text-center">${totalVirtPct}%</td>
                <td class="text-center">—</td>
              </tr>
            </tbody>
          </table>

          <div class="analysis-box">
            <div class="analysis-title">ANÁLISIS ESTADÍSTICO PROFESIONAL EN GESTIÓN EDUCATIVA (Estadístico Senior)</div>
            <p>
              La segregación de los programas según su modalidad de enseñanza (Presencial: ${countPresencial}, Semipresencial: ${countSemipresencial}, y A Distancia: ${countDistancia}) conforma una variable categórica nominal fundamental para evaluar la cobertura y la adaptabilidad institucional en la gestión educativa contemporánea. Desde el punto de vista de la gestión en educación, esta distribución porcentual ilustra la diversificación de la oferta educativa de la universidad y su capacidad de resiliencia frente a cambios demográficos y tecnológicos. Un estadístico en gestión educativa debe analizar los índices de aprobación y deserción de estudiantes según cada modalidad de manera segmentada para construir curvas de retención estudiantil personalizadas. Aplicando pruebas estadísticas no paramétricas (como la prueba de chi-cuadrada de independencia) con un p-valor menor a 0.05, es viable contrastar si la modalidad influye significativamente en la tasa de deserción temprana. En última instancia, mantener una distribución equilibrada y controlada de modalidades de estudio mitiga el riesgo de concentración de matrícula y optimiza la distribución de recursos tecnológicos y físicos, permitiendo planificar ampliaciones de campus o inversiones en servidores virtuales de acuerdo con la proyección estadística del número de ingresantes.
            </p>
          </div>

          <div class="page-break"></div>

          <!-- PÁGINA 5: VIGENCIA Y ANTIGÜEDAD -->
          <h2>4. ANÁLISIS DE SUPERVIVENCIA Y VIGENCIA TEMPORAL DE PLANES DE ESTUDIO</h2>
          <p>
            Este indicador representa la vigencia temporal de los planes de estudio para los programas académicos que se encuentran en estado ACTIVO. La clasificación temporal evalúa la antigüedad en años desde la aprobación de su última resolución de actualización (referencia año fiscal de simulación: 2026).
          </p>

          <table class="data-table">
            <thead>
              <tr>
                <th>Nivel Académico</th>
                <th style="text-align: center; width: 18%; color: #0078d4;">&lt; 3 años</th>
                <th style="text-align: center; width: 18%; color: #2b6cb0;">3 años</th>
                <th style="text-align: center; width: 18%; color: #134074;">4 a 6 años</th>
                <th style="text-align: center; width: 18%; color: #4a5568;">7 a + años</th>
                <th style="text-align: center; width: 18%; font-weight: bold;">Total Activos</th>
              </tr>
            </thead>
            <tbody>
              ${levels.map(level => {
                const data = matrix[level];
                return `
                  <tr>
                    <td style="font-weight: bold;">${level}</td>
                    <td class="text-center">${data.less3}</td>
                    <td class="text-center">${data.equal3}</td>
                    <td class="text-center">${data.range4to6}</td>
                    <td class="text-center">${data.more6}</td>
                    <td class="text-center" style="font-weight: bold; background-color: #f8fafc;">${data.total}</td>
                  </tr>
                `;
              }).join("")}
              <tr class="total-row" style="background-color: #edf2f7;">
                <td>Total Acumulado</td>
                <td class="text-center" style="color: #0078d4;">${totalLess3}</td>
                <td class="text-center" style="color: #2b6cb0;">${totalEqual3}</td>
                <td class="text-center" style="color: #134074;">${totalRange4to6}</td>
                <td class="text-center" style="color: #4a5568;">${totalMore6}</td>
                <td class="text-center" style="background-color: #e2e8f0;">${totalActivos}</td>
              </tr>
            </tbody>
          </table>

          <div class="analysis-box">
            <div class="analysis-title">ANÁLISIS ESTADÍSTICO PROFESIONAL EN GESTIÓN EDUCATIVA (Estadístico Senior)</div>
            <p>
              La vigencia temporal de los planes de estudio para los programas activos es un indicador cuantitativo continuo clave para evaluar la pertinencia curricular y la supervivencia de la oferta formativa institucional. Al discretizar la antigüedad en bandas temporales (menor a 3 años: ${totalLess3}, igual a 3 años: ${totalEqual3}, de 4 a 6 años: ${totalRange4to6}, y de 7 a más años: ${totalMore6}), se evidencia que el control estadístico de procesos (SPC) es indispensable para mitigar el riesgo de obsolescencia. Los planes que se sitúan en la categoría de 7 a más años representan desviaciones significativas respecto a la media de vigencia recomendada, lo que afecta directamente el cumplimiento de las Condiciones Básicas de Calidad (CBC) de la SUNEDU. Desde el enfoque estadístico de gestión educativa, el objetivo probabilístico es sostener la mediana de la antigüedad por debajo de los 3 años. Se aconseja programar intervenciones curriculares prioritarias sobre los programas de 4 a 6 años antes de que transicionen de forma natural hacia la banda de obsolescencia de 7 o más años, reduciendo la varianza del rendimiento académico interfacultades y garantizando un perfil de egresado alineado con las demandas sociolaborales del entorno actual.
            </p>
          </div>

          <br><br><br>
          <table style="width: 100%; margin-top: 50px; border: none;">
            <tr>
              <td style="text-align: center; border: none;">
                <hr style="border: 0; border-top: 1px solid #cbd5e0; width: 40%; margin: 0 auto 15px auto;">
                <span style="font-size: 10pt; font-weight: bold; color: #0b2545;">SISTEMA DE INFORMACIÓN Y MONITOREO DE LAS CONDICIONES BÁSICAS DE CALIDAD (SIM-CBC)</span><br>
                <span style="font-size: 8.5pt; color: #718096; font-weight: 500;">Evaluador Curricular y Licenciamiento CBC - UPT</span>
              </td>
            </tr>
          </table>
        </div>

      </body>
      </html>
      `;

      const blob = new Blob(['\ufeff' + docHTML], { type: 'application/msword;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Reporte_Estadistico_Planes_Estudio_${filterFacultad.replace(/\s+/g, '_')}_2026.doc`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    };

  };

  // Crear HTML Base con las dos pestañas internas
  container.innerHTML = `
    <div class="page-content">
      
      <!-- Fila de Encabezado Principal y Pestañas -->
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; flex-wrap: wrap; gap: 1rem; border-bottom: 1px solid var(--border-color); padding-bottom: 1rem;">
        <div>
          <h2 style="font-size: 1.5rem; font-weight: 700; color: var(--text-100); display: flex; align-items: center; gap: 10px;">
            <i data-lucide="award" style="color: var(--accent-light); width: 28px; height: 28px;"></i>
            <span>Plan de Estudios (CBC)</span>
          </h2>
          <p style="font-size: 0.85rem; color: var(--text-300); margin-top: 4px;">
            Control de planes de estudio vigentes, resoluciones, rediseño curricular y semáforo de cumplimiento académico de la UPT.
          </p>
        </div>
        
        <div class="tab-container" id="cbc-tabs-container" style="border: none; margin: 0; background: var(--bg-dark-900); padding: 4px; border-radius: 8px;">
          <!-- Pestañas internas dibujadas por JS -->
        </div>
      </div>

      <!-- VISTA 1: RELACIÓN DE PROGRAMAS (Editable, Buscable, Filtrable) -->
      <div id="cbc-relacion-view" style="display: block;">
        <div class="card" style="padding: 1.25rem; margin-bottom: 1.25rem; background-color: var(--bg-dark-900);">
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem;">
            
            <!-- Buscador y Filtros -->
            <div style="display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; flex-grow: 1;">
              
              <div style="position: relative; width: 250px;">
                <input type="text" id="cbc-search-input" class="input-control" placeholder="Buscar programa o código..." style="padding-left: 2.25rem; background-color: var(--bg-dark-800); font-size: 0.8rem;" value="${searchQuery}">
                <i data-lucide="search" style="width: 14px; height: 14px; position: absolute; left: 10px; top: 12px; color: var(--text-400);"></i>
              </div>

              <!-- Filtro Facultad -->
              <select id="filter-facultad" class="input-control" style="background-color: var(--bg-dark-800); font-size: 0.8rem; width: 160px; padding-top: 0.4rem; padding-bottom: 0.4rem;">
                <option value="todos">Todas las Facultades</option>
                ${facultades.map(f => `<option value="${f}" ${filterFacultad === f ? 'selected' : ''}>${f}</option>`).join("")}
              </select>

              <!-- Filtro Tipo -->
              <select id="filter-tipo" class="input-control" style="background-color: var(--bg-dark-800); font-size: 0.8rem; width: 160px; padding-top: 0.4rem; padding-bottom: 0.4rem;">
                <option value="todos">Todos los Niveles</option>
                <option value="Pregrado" ${filterTipo === 'Pregrado' ? 'selected' : ''}>Pregrado</option>
                <option value="Maestría" ${filterTipo === 'Maestría' ? 'selected' : ''}>Maestría</option>
                <option value="Doctorado" ${filterTipo === 'Doctorado' ? 'selected' : ''}>Doctorado</option>
                <option value="Segunda Especialidad" ${filterTipo === 'Segunda Especialidad' ? 'selected' : ''}>Segunda Especialidad</option>
              </select>

              <!-- Filtro Estado -->
              <select id="filter-estado" class="input-control" style="background-color: var(--bg-dark-800); font-size: 0.8rem; width: 130px; padding-top: 0.4rem; padding-bottom: 0.4rem;">
                <option value="todos">Todos los Estados</option>
                <option value="ACTIVO" ${filterEstado === 'ACTIVO' ? 'selected' : ''}>ACTIVO</option>
                <option value="INACTIVO" ${filterEstado === 'INACTIVO' ? 'selected' : ''}>INACTIVO</option>
              </select>

              <!-- Filtro Modidad -->
              <select id="filter-modalidad" class="input-control" style="background-color: var(--bg-dark-800); font-size: 0.8rem; width: 180px; padding-top: 0.4rem; padding-bottom: 0.4rem;">
                <option value="todos">Todas las Modalidades</option>
                <option value="presencial" ${filterModalidad === 'presencial' ? 'selected' : ''}>presencial</option>
                <option value="semipresencial" ${filterModalidad === 'semipresencial' ? 'selected' : ''}>semipresencial</option>
                <option value="a distancia / no presencial" ${filterModalidad === 'a distancia / no presencial' ? 'selected' : ''}>a distancia / no presencial</option>
              </select>

            </div>

            <!-- Acción Agregar -->
            ${isEditable ? `
              <button class="btn btn-primary" id="btn-add-programa" style="padding: 0.5rem 1rem; font-size: 0.85rem; display: flex; align-items: center; gap: 6px;">
                <i data-lucide="plus"></i>
                <span>Nuevo Programa</span>
              </button>
            ` : ""}

          </div>
        </div>

        <!-- Tabla -->
        <div class="card" style="padding: 0; overflow: hidden; margin-bottom: 1.5rem;">
          <div class="table-container">
            <table class="summary-table" style="margin-bottom: 0;">
              <thead>
                <tr>
                  <th style="width: 6%; text-align: left;">Código</th>
                  <th style="width: 20%; text-align: left;">Programa Académico</th>
                  <th style="width: 9%; text-align: left;">Facultad</th>
                  <th style="width: 9%; text-align: left;">Tipo / Nivel</th>
                  <th style="width: 8%; text-align: center; font-size: 0.82rem; color: var(--text-200);">Estado</th>
                  <th style="width: 10%; text-align: center; font-size: 0.82rem; color: var(--text-200);">Actualización enviada a SUNEDU</th>
                  <th style="width: 9%; text-align: center; font-size: 0.82rem; color: #38bdf8;">Porcentaje de virtualidad</th>
                  <th style="width: 9%; text-align: center;">Fecha de actualización según resolución</th>
                  <th style="width: 11%; text-align: center;">Vigencia del plan de estudios</th>
                  <th style="width: 11%; text-align: center;">Resolución</th>
                  ${isEditable ? '<th style="width: 7%; text-align: center;">Acciones</th>' : ''}
                </tr>
              </thead>
              <tbody id="programas-table-body">
                <!-- Carga dinámica -->
              </tbody>
            </table>
          </div>
        </div>

        <!-- Fila de Paginador y Contador -->
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem; margin-bottom: 2rem;">
          <span id="results-counter" style="font-size: 0.85rem; color: var(--text-300);"></span>
          <div class="paginator" id="programas-paginator" style="display: flex; gap: 4px; align-items: center;">
            <!-- Paginador dinámico -->
          </div>
        </div>

      </div>

      <!-- VISTA 2: ESTADÍSTICAS Y RESUMEN (Lectura, calculada reactivamente) -->
      <div id="cbc-estadisticas-view" style="display: none;">
        <!-- Card grid dibujado dinámicamente -->
      </div>

      <!-- VISTA 3: SEGUIMIENTO DE DECLARACIONES (Lectura, cargada dinámicamente) -->
      <div id="cbc-declaraciones-view" style="display: none;">
        <!-- Aquí se cargará la tabla de seguimiento de declaraciones -->
      </div>

      <!-- Portal del Modal -->
      <div id="cbc-modal-portal"></div>

    </div>
  `;

  const drawDeclaraciones = async () => {
    const decContainer = container.querySelector("#cbc-declaraciones-view");
    if (!decContainer) return;

    decContainer.innerHTML = `
      <div class="loader-container">
        <div class="loader"></div>
        <p>Cargando seguimiento de declaraciones...</p>
      </div>
    `;

    try {
      let res = await fetch("/api/declaraciones").catch(() => null);
      if (!res || !res.ok) {
        res = await fetch("./declaraciones_seed.json?v=" + Date.now()).catch(() => null);
      }
      if (res && res.ok) {
        const json = await res.json();
        if (Array.isArray(json)) {
          declaracionesData = json;
        } else if (json.status === "success" && Array.isArray(json.data)) {
          declaracionesData = json.data;
        } else if (json.data && Array.isArray(json.data)) {
          declaracionesData = json.data;
        }
      }
    } catch (e) {
      console.warn("Error cargando declaraciones del servidor:", e);
    }

    renderDeclaracionesTable();
  };

  const renderDeclaracionesTable = () => {
    const decContainer = container.querySelector("#cbc-declaraciones-view");
    if (!decContainer) return;

    const filtered = declaracionesData.filter(d => {
      const matchSearch = String(d.programa || "").toLowerCase().includes(String(decSearchQuery || "").toLowerCase()) || 
                          String(d.escenario || "").toLowerCase().includes(String(decSearchQuery || "").toLowerCase()) ||
                          String(d.cuo || "").toLowerCase().includes(String(decSearchQuery || "").toLowerCase());
      const matchFacultad = decFilterFacultad === "todos" || d.facultad === decFilterFacultad;
      const matchAnio = decFilterAnio === "todos" || String(d.anio) === String(decFilterAnio);
      return matchSearch && matchFacultad && matchAnio;
    });

    const decFacultades = ["FACEM", "FAING", "FAEDCOH", "FACSA", "FAU", "FADE", "ESPG"];
    const uniqueAños = [...new Set(declaracionesData.map(d => d.anio).filter(Boolean))].sort((a, b) => b - a);

    let contentHtml = "";

    if (decActiveView === "tabla") {
      contentHtml = `
        <div class="card" style="padding: 0; overflow: hidden; margin-bottom: 1.5rem; background-color: var(--bg-dark-900);">
          <div class="table-container">
            <table class="summary-table" style="margin-bottom: 0;">
              <thead>
                <tr>
                  <th style="width: 5%; text-align: left;">N°</th>
                  <th style="width: 10%; text-align: left;">Facultad</th>
                  <th style="width: 30%; text-align: left;">Carrera Profesional / Programa</th>
                  <th style="width: 25%; text-align: left;">Escenario de Declaración</th>
                  <th style="width: 20%; text-align: center;">Estado Actual Consolidado</th>
                  <th style="width: 6%; text-align: center;">Progreso</th>
                  <th style="width: 4%; text-align: center;">Detalle</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.length === 0 ? `
                  <tr>
                    <td colspan="7" style="text-align: center; color: var(--text-400); padding: 2rem;">No se encontraron registros.</td>
                  </tr>
                ` : filtered.map((d, idx) => {
                  let badgeClass = "inactivo";
                  const rawStatus = d.estado_consolidado || d.estadoConsolidado || d.estado || d.observaciones || "CONFORME";
                  const status = String(rawStatus).toLowerCase();
                  if (status.includes("conforme")) {
                    badgeClass = "cumple";
                  } else if (status.includes("observado")) {
                    badgeClass = "alerta";
                  } else if (status.includes("espera") || status.includes("firma") || status.includes("oficio")) {
                    badgeClass = "advertencia";
                  } else if (status.includes("enviada") || status.includes("cargo") || status.includes("envío")) {
                    badgeClass = "proceso";
                  }

                  const rawProg = d.progreso || d.progreso_pct || "100%";
                  const progValue = parseFloat(String(rawProg).replace('%', '')) || 0;
                  const displayStatus = d.estado_consolidado || d.estado || "CONFORME";
                  
                  return `
                    <tr>
                      <td>${d.num || d.nro || (idx + 1)}</td>
                      <td><strong>${d.facultad || 'UPT'}</strong></td>
                      <td>${d.programa || 'Programa General'}</td>
                      <td>${d.escenario || 'General'}</td>
                      <td style="text-align: center;">
                        <span class="badge-status ${badgeClass}" style="display: inline-block; font-size: 0.75rem; font-weight: 600; padding: 0.25rem 0.6rem; border-radius: 4px;">
                          ${displayStatus}
                        </span>
                      </td>
                      <td>
                        <div style="display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 70px;">
                          <span style="font-size: 0.75rem; font-weight: 700;">${rawProg}</span>
                          <div style="width: 100%; height: 6px; background-color: var(--bg-dark-800); border-radius: 3px; overflow: hidden;">
                            <div style="width: ${progValue}%; height: 100%; background-color: ${progValue === 100 ? '#10B981' : '#3B82F6'}; border-radius: 3px;"></div>
                          </div>
                        </div>
                      </td>
                      <td style="text-align: center;">
                        <button class="btn btn-icon view-dec-detail-btn" data-index="${idx}" title="Ver Detalle" style="padding: 4px; background: transparent; border: none; cursor: pointer; color: var(--accent-light);">
                          <i data-lucide="eye" style="width: 18px; height: 18px;"></i>
                        </button>
                      </td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else {
      // Calcular estadísticas de declaraciones en tiempo real
      const totalDec = filtered.length;
      
      const conformesCount = filtered.filter(d => String(d.estado_consolidado || d.estado || '').toLowerCase().includes("conforme")).length;
      const pendientesCount = filtered.filter(d => String(d.estado_consolidado || d.estado || '').toLowerCase() === "pendiente").length;
      const enTramiteCount = totalDec - conformesCount - pendientesCount;

      // Agrupación por Estado Consolidado
      const statesMap = {};
      filtered.forEach(d => {
        const key = d.estado_consolidado || d.estado || 'Otros';
        statesMap[key] = (statesMap[key] || 0) + 1;
      });
      const sortedStates = Object.entries(statesMap).sort((a, b) => b[1] - a[1]);

      // Agrupación por Facultad
      const facsMap = {};
      filtered.forEach(d => {
        const key = d.facultad || 'UPT';
        facsMap[key] = (facsMap[key] || 0) + 1;
      });
      const sortedFacs = Object.entries(facsMap).sort((a, b) => b[1] - a[1]);

      // Agrupación por Escenario
      const escMap = {};
      filtered.forEach(d => {
        const key = d.escenario || 'General';
        escMap[key] = (escMap[key] || 0) + 1;
      });
      const sortedEscs = Object.entries(escMap).sort((a, b) => b[1] - a[1]);

      // Gráfico de barras 3D
      const chartData = [
        { label: "Conformes", value: conformesCount, color: "var(--color-cumple)" },
        { label: "En Trámite", value: enTramiteCount, color: "var(--accent)" },
        { label: "Pendientes", value: pendientesCount, color: "var(--text-500)" }
      ];
      const decChartSvg = generate3DBarChartSVG(chartData, 420, 240);

      contentHtml = `
        <!-- KPI Cards -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1rem; margin-bottom: 1.5rem;">
          <div class="card" style="padding: 1.25rem; display: flex; align-items: center; justify-content: space-between; background-color: var(--bg-dark-900);">
            <div>
              <span style="font-size: 0.75rem; text-transform: uppercase; color: var(--text-400); font-weight: 700;">Total Programas</span>
              <div style="font-size: 1.75rem; font-weight: 800; color: var(--text-100); margin-top: 0.25rem;">${totalDec}</div>
            </div>
            <div style="background-color: rgba(59,130,246,0.1); color: var(--accent-light); padding: 0.5rem; border-radius: 8px;">
              <i data-lucide="folder" style="width: 24px; height: 24px;"></i>
            </div>
          </div>
          <div class="card" style="padding: 1.25rem; display: flex; align-items: center; justify-content: space-between; background-color: var(--bg-dark-900);">
            <div>
              <span style="font-size: 0.75rem; text-transform: uppercase; color: var(--text-400); font-weight: 700;">Conformes</span>
              <div style="font-size: 1.75rem; font-weight: 800; color: var(--color-cumple); margin-top: 0.25rem;">${conformesCount}</div>
            </div>
            <div style="background-color: rgba(16,185,129,0.1); color: var(--color-cumple); padding: 0.5rem; border-radius: 8px;">
              <i data-lucide="check-circle" style="width: 24px; height: 24px;"></i>
            </div>
          </div>
          <div class="card" style="padding: 1.25rem; display: flex; align-items: center; justify-content: space-between; background-color: var(--bg-dark-900);">
            <div>
              <span style="font-size: 0.75rem; text-transform: uppercase; color: var(--text-400); font-weight: 700;">En Trámite</span>
              <div style="font-size: 1.75rem; font-weight: 800; color: var(--accent-light); margin-top: 0.25rem;">${enTramiteCount}</div>
            </div>
            <div style="background-color: rgba(245,158,11,0.1); color: var(--accent-light); padding: 0.5rem; border-radius: 8px;">
              <i data-lucide="clock" style="width: 24px; height: 24px;"></i>
            </div>
          </div>
          <div class="card" style="padding: 1.25rem; display: flex; align-items: center; justify-content: space-between; background-color: var(--bg-dark-900);">
            <div>
              <span style="font-size: 0.75rem; text-transform: uppercase; color: var(--text-400); font-weight: 700;">Pendientes</span>
              <div style="font-size: 1.75rem; font-weight: 800; color: var(--text-300); margin-top: 0.25rem;">${pendientesCount}</div>
            </div>
            <div style="background-color: rgba(239,68,68,0.1); color: var(--text-400); padding: 0.5rem; border-radius: 8px;">
              <i data-lucide="alert-circle" style="width: 24px; height: 24px;"></i>
            </div>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 1.5rem; margin-bottom: 1.5rem;">
          <!-- CARD 1: Gráfico Resumen -->
          <div class="card" style="padding: 1.5rem; background-color: var(--bg-dark-900); display: flex; flex-direction: column; justify-content: space-between;">
            <div>
              <h3 style="font-size: 1.05rem; margin-bottom: 1rem; display: flex; align-items: center; gap: 8px;">
                <i data-lucide="bar-chart-2" style="color: var(--accent-light);"></i>
                <span>Estado de Declaraciones a SUNEDU</span>
              </h3>
            </div>
            <div style="background-color: var(--bg-dark-900); padding: 0.75rem; border-radius: 8px; border: 1px solid var(--border-color); display: flex; justify-content: center; align-items: center; min-height: 200px;">
              ${decChartSvg}
            </div>
          </div>

          <!-- CARD 2: Detalle por Estado Consolidado -->
          <div class="card" style="padding: 1.5rem; background-color: var(--bg-dark-900);">
            <h3 style="font-size: 1.05rem; margin-bottom: 1rem; display: flex; align-items: center; gap: 8px;">
              <i data-lucide="list-checks" style="color: var(--accent-light);"></i>
              <span>Distribución por Estado Consolidado</span>
            </h3>
            <div style="display: flex; flex-direction: column; gap: 0.85rem; max-height: 240px; overflow-y: auto; padding-right: 4px;">
              ${sortedStates.map(([state, count]) => {
                const percentage = totalDec > 0 ? Math.round((count / totalDec) * 100) : 0;
                let colorClass = "var(--text-400)";
                if (String(state || "").toLowerCase().includes("conforme")) colorClass = "var(--color-cumple)";
                else if (String(state || "").toLowerCase().includes("observado")) colorClass = "var(--color-nocumple)";
                else if (String(state || "").toLowerCase() !== "pendiente") colorClass = "var(--accent-light)";
                
                return `
                  <div>
                    <div style="display: flex; justify-content: space-between; font-size: 0.8rem; margin-bottom: 0.25rem;">
                      <span style="color: var(--text-200); font-weight: 500;">${state}</span>
                      <span style="color: ${colorClass}; font-weight: 700;">${count} (${percentage}%)</span>
                    </div>
                    <div style="height: 6px; background-color: var(--bg-dark-800); border-radius: 3px; overflow: hidden;">
                      <div style="width: ${percentage}%; background-color: ${colorClass}; height: 100%; border-radius: 3px;"></div>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 1.5rem;">
          <!-- CARD 3: Distribución por Facultad -->
          <div class="card" style="padding: 1.5rem; background-color: var(--bg-dark-900);">
            <h3 style="font-size: 1.05rem; margin-bottom: 1rem; display: flex; align-items: center; gap: 8px;">
              <i data-lucide="building-2" style="color: var(--accent-light);"></i>
              <span>Declaraciones por Facultad</span>
            </h3>
            <div style="display: flex; flex-direction: column; gap: 0.85rem; max-height: 240px; overflow-y: auto; padding-right: 4px;">
              ${sortedFacs.map(([fac, count]) => {
                const percentage = totalDec > 0 ? Math.round((count / totalDec) * 100) : 0;
                return `
                  <div>
                    <div style="display: flex; justify-content: space-between; font-size: 0.8rem; margin-bottom: 0.25rem;">
                      <span style="color: var(--text-200); font-weight: 600;">${fac}</span>
                      <span style="color: var(--accent-light); font-weight: 700;">${count} (${percentage}%)</span>
                    </div>
                    <div style="height: 6px; background-color: var(--bg-dark-800); border-radius: 3px; overflow: hidden;">
                      <div style="width: ${percentage}%; background-color: var(--accent); height: 100%; border-radius: 3px;"></div>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <!-- CARD 4: Distribución por Escenario -->
          <div class="card" style="padding: 1.5rem; background-color: var(--bg-dark-900);">
            <h3 style="font-size: 1.05rem; margin-bottom: 1rem; display: flex; align-items: center; gap: 8px;">
              <i data-lucide="split" style="color: var(--accent-light);"></i>
              <span>Distribución por Escenario</span>
            </h3>
            <div style="display: flex; flex-direction: column; gap: 0.85rem; max-height: 240px; overflow-y: auto; padding-right: 4px;">
              ${sortedEscs.map(([esc, count]) => {
                const percentage = totalDec > 0 ? Math.round((count / totalDec) * 100) : 0;
                return `
                  <div>
                    <div style="display: flex; justify-content: space-between; font-size: 0.8rem; margin-bottom: 0.25rem;">
                      <span style="color: var(--text-200); font-weight: 500;">${esc}</span>
                      <span style="color: var(--accent-light); font-weight: 700;">${count} (${percentage}%)</span>
                    </div>
                    <div style="height: 6px; background-color: var(--bg-dark-800); border-radius: 3px; overflow: hidden;">
                      <div style="width: ${percentage}%; background-color: var(--accent-light); height: 100%; border-radius: 3px;"></div>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        </div>
      `;
    }

    decContainer.innerHTML = `
      <div class="card" style="padding: 1.25rem; margin-bottom: 1.25rem; background-color: var(--bg-dark-900);">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem; width: 100%;">
          <div style="display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; flex-grow: 1;">
            <div style="position: relative; width: 280px;">
              <input type="text" id="dec-search-input" class="input-control" placeholder="Buscar carrera, escenario o CUO..." style="padding-left: 2.25rem; background-color: var(--bg-dark-800); font-size: 0.8rem;" value="${decSearchQuery}">
              <i data-lucide="search" style="width: 14px; height: 14px; position: absolute; left: 10px; top: 12px; color: var(--text-400);"></i>
            </div>
            
            <select id="dec-filter-facultad" class="input-control" style="background-color: var(--bg-dark-800); font-size: 0.8rem; width: 180px; padding-top: 0.4rem; padding-bottom: 0.4rem;">
              <option value="todos">Todas las Facultades</option>
              ${decFacultades.map(f => `<option value="${f}" ${decFilterFacultad === f ? 'selected' : ''}>${f}</option>`).join("")}
            </select>
          </div>

          <div style="display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap;">
            <!-- Filtro de Año -->
            <select id="dec-filter-anio" class="input-control" style="background-color: var(--bg-dark-800); font-size: 0.8rem; width: 140px; padding-top: 0.4rem; padding-bottom: 0.4rem;">
              <option value="todos">Todos los Años</option>
              ${uniqueAños.map(y => `<option value="${y}" ${String(decFilterAnio) === String(y) ? 'selected' : ''}>${y}</option>`).join("")}
            </select>

            <!-- Botones de vista: Tabla / Dashboard -->
            <div style="display: flex; gap: 0.25rem; background-color: var(--bg-dark-800); padding: 0.25rem; border-radius: 6px; border: 1px solid var(--border-color);">
              <button id="btn-dec-view-tabla" class="btn btn-secondary" style="display: flex; align-items: center; gap: 6px; font-size: 0.75rem; padding: 0.4rem 0.75rem; border-radius: 4px; ${decActiveView === 'tabla' ? 'background-color: var(--accent); color: white; border-color: var(--accent);' : 'background: transparent; border-color: transparent; color: var(--text-300);'}; transition: all 0.2s; cursor: pointer; border: none;">
                <i data-lucide="table" style="width: 14px; height: 14px;"></i>
                <span>Tabla</span>
              </button>
              <button id="btn-dec-view-dashboard" class="btn btn-secondary" style="display: flex; align-items: center; gap: 6px; font-size: 0.75rem; padding: 0.4rem 0.75rem; border-radius: 4px; ${decActiveView === 'dashboard' ? 'background-color: var(--accent); color: white; border-color: var(--accent);' : 'background: transparent; border-color: transparent; color: var(--text-300);'}; transition: all 0.2s; cursor: pointer; border: none;">
                <i data-lucide="bar-chart-3" style="width: 14px; height: 14px;"></i>
                <span>Dashboard</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div id="dec-content-wrapper" style="width: 100%;">
        ${contentHtml}
      </div>
    `;

    if (window.lucide) window.lucide.createIcons();

    const searchInput = decContainer.querySelector("#dec-search-input");
    searchInput.oninput = (e) => {
      decSearchQuery = e.target.value;
      renderDeclaracionesTable();
    };

    decContainer.querySelector("#dec-filter-facultad").onchange = (e) => {
      decFilterFacultad = e.target.value;
      renderDeclaracionesTable();
    };

    decContainer.querySelector("#dec-filter-anio").onchange = (e) => {
      decFilterAnio = e.target.value;
      renderDeclaracionesTable();
    };

    decContainer.querySelector("#btn-dec-view-tabla").onclick = () => {
      decActiveView = "tabla";
      renderDeclaracionesTable();
    };

    decContainer.querySelector("#btn-dec-view-dashboard").onclick = () => {
      decActiveView = "dashboard";
      renderDeclaracionesTable();
    };

    decContainer.querySelectorAll(".view-dec-detail-btn").forEach(btn => {
      btn.onclick = () => {
        const itemIndex = parseInt(btn.getAttribute("data-index"));
        const item = filtered[itemIndex];
        showDeclarationDetailModal(item);
      };
    });
  };

  const showDeclarationDetailModal = (item) => {
    const portal = container.querySelector("#cbc-modal-portal");
    if (!portal) return;

    portal.innerHTML = `
      <div class="modal-overlay" id="dec-detail-modal" style="z-index: 1000;">
        <div class="modal-wrapper" style="max-width: 780px; width: 95%;">
          <div class="modal-header">
            <h3 class="modal-title">Detalle del Trámite de Declaración</h3>
            <button class="modal-close" id="dec-modal-close"><i data-lucide="x"></i></button>
          </div>
          
          <div class="modal-body" style="max-height: 75vh; overflow-y: auto; padding: 1.5rem;">
            
            <div style="border-bottom: 1px solid var(--border-color); padding-bottom: 1rem; margin-bottom: 1.5rem;">
              <h4 style="font-size: 1.2rem; color: var(--accent-light); font-weight: 700;">${item.programa}</h4>
              <div style="font-size: 0.85rem; color: var(--text-300); margin-top: 6px; display: flex; gap: 15px; flex-wrap: wrap;">
                <span><strong>Año:</strong> ${item.anio || 'N/A'}</span>
                <span><strong>Facultad:</strong> ${item.facultad}</span>
                <span><strong>Escenario:</strong> ${item.escenario}</span>
                <span><strong>CUO:</strong> ${item.cuo || 'N/A'}</span>
              </div>
            </div>
            
            <div style="margin-bottom: 1.5rem;">
              <div class="card" style="background-color: var(--bg-dark-800); padding: 1rem; border-left: 4px solid var(--accent-light); display: flex; justify-content: space-between; align-items: center;">
                <div>
                  <div style="font-size: 0.75rem; color: var(--text-400); font-weight: 700; text-transform: uppercase;">Estado Actual Consolidado</div>
                  <div style="font-size: 1.05rem; font-weight: 700; color: var(--text-100); margin-top: 4px;">${item.estado_consolidado}</div>
                </div>
                <div style="text-align: right;">
                  <div style="font-size: 1.4rem; font-weight: 800; color: var(--accent-light);">${item.progreso}</div>
                  <div style="font-size: 0.7rem; color: var(--text-400);">Progreso Ponderado</div>
                </div>
              </div>
            </div>

            <div style="display: flex; flex-direction: column; gap: 1.25rem;">
              
              <!-- Fase 1: Revisión Plan de Estudios -->
              <div class="card" style="padding: 1rem; background-color: var(--bg-dark-800);">
                <div style="display: flex; align-items: center; gap: 8px; border-bottom: 1px solid rgba(255,255,255,0.06); padding-bottom: 0.5rem; margin-bottom: 0.75rem;">
                  <i data-lucide="check-square" style="color: #10B981; width: 18px; height: 18px;"></i>
                  <span style="font-weight: 700; font-size: 0.9rem; color: #10B981;">Fase 1: Revisión de Plan de Estudios</span>
                </div>
                <div class="form-grid-3">
                  <div>
                    <label style="font-size: 0.75rem; color: var(--text-400); display: block;">Estado de Revisión</label>
                    <span style="font-size: 0.85rem; font-weight: 600;">${item.est_revision || 'N/A'}</span>
                  </div>
                  <div>
                    <label style="font-size: 0.75rem; color: var(--text-400); display: block;">Solicitud de Revisión</label>
                    <span style="font-size: 0.85rem; font-weight: 600;">${item.fecha_solicitud || 'N/A'} (${item.doc_solicitud || 'N/A'})</span>
                  </div>
                  <div>
                    <label style="font-size: 0.75rem; color: var(--text-400); display: block;">Opinión del Plan</label>
                    <span style="font-size: 0.85rem; font-weight: 600;">${item.fecha_opinion || 'N/A'} (${item.doc_opinion || 'N/A'})</span>
                  </div>
                </div>
              </div>

              <!-- Fase 1.1: Levantamiento Observaciones (Plan) -->
              <div class="card" style="padding: 1rem; background-color: var(--bg-dark-800);">
                <div style="display: flex; align-items: center; gap: 8px; border-bottom: 1px solid rgba(255,255,255,0.06); padding-bottom: 0.5rem; margin-bottom: 0.75rem;">
                  <i data-lucide="alert-circle" style="color: #F59E0B; width: 18px; height: 18px;"></i>
                  <span style="font-weight: 700; font-size: 0.9rem; color: #F59E0B;">Fase 1.1: Levantamiento de Observaciones (Plan Interno)</span>
                </div>
                <div class="form-grid-3">
                  <div>
                    <label style="font-size: 0.75rem; color: var(--text-400); display: block;">Estado Levantamiento</label>
                    <span style="font-size: 0.85rem; font-weight: 600;">${item.est_levantamiento || 'N/A'}</span>
                  </div>
                  <div>
                    <label style="font-size: 0.75rem; color: var(--text-400); display: block;">Fecha de Levantamiento</label>
                    <span style="font-size: 0.85rem; font-weight: 600;">${item.fecha_levantamiento || 'N/A'}</span>
                  </div>
                  <div>
                    <label style="font-size: 0.75rem; color: var(--text-400); display: block;">Doc. Levantamiento</label>
                    <span style="font-size: 0.85rem; font-weight: 600;">${item.doc_levantamiento || 'N/A'}</span>
                  </div>
                </div>
              </div>

              <!-- Fase 2: Requisitos y Firma del Rector -->
              <div class="card" style="padding: 1rem; background-color: var(--bg-dark-800);">
                <div style="display: flex; align-items: center; gap: 8px; border-bottom: 1px solid rgba(255,255,255,0.06); padding-bottom: 0.5rem; margin-bottom: 0.75rem;">
                  <i data-lucide="edit-3" style="color: #3B82F6; width: 18px; height: 18px;"></i>
                  <span style="font-weight: 700; font-size: 0.9rem; color: #3B82F6;">Fase 2: Requisitos y Firma de Rector</span>
                </div>
                <div class="form-grid-3">
                  <div>
                    <label style="font-size: 0.75rem; color: var(--text-400); display: block;">Estado Requisitos/Firma</label>
                    <span style="font-size: 0.85rem; font-weight: 600;">${item.est_requisitos || 'N/A'}</span>
                  </div>
                  <div>
                    <label style="font-size: 0.75rem; color: var(--text-400); display: block;">Fecha Envío Requisitos</label>
                    <span style="font-size: 0.85rem; font-weight: 600;">${item.fecha_requisitos || 'N/A'}</span>
                  </div>
                  <div>
                    <label style="font-size: 0.75rem; color: var(--text-400); display: block;">Fecha Firma Rector</label>
                    <span style="font-size: 0.85rem; font-weight: 600;">${item.fecha_firma || 'N/A'}</span>
                  </div>
                </div>
              </div>

              <!-- Fase 3: Declaración y Trámite ante SUNEDU -->
              <div class="card" style="padding: 1rem; background-color: var(--bg-dark-800);">
                <div style="display: flex; align-items: center; gap: 8px; border-bottom: 1px solid rgba(255,255,255,0.06); padding-bottom: 0.5rem; margin-bottom: 0.75rem;">
                  <i data-lucide="send" style="color: #8B5CF6; width: 18px; height: 18px;"></i>
                  <span style="font-weight: 700; font-size: 0.9rem; color: #8B5CF6;">Fase 3: Declaración y Trámite ante SUNEDU</span>
                </div>
                <div class="form-grid-3" style="margin-bottom: 0.75rem;">
                  <div>
                    <label style="font-size: 0.75rem; color: var(--text-400); display: block;">Estado de Envío</label>
                    <span style="font-size: 0.85rem; font-weight: 600;">${item.est_envio || 'N/A'}</span>
                  </div>
                  <div>
                    <label style="font-size: 0.75rem; color: var(--text-400); display: block;">Envío a SUNEDU</label>
                    <span style="font-size: 0.85rem; font-weight: 600;">${item.fecha_envio || 'N/A'} (${item.oficio_envio || 'N/A'})</span>
                  </div>
                  <div>
                    <label style="font-size: 0.75rem; color: var(--text-400); display: block;">CUO SUNEDU</label>
                    <span style="font-size: 0.85rem; font-weight: 700; color: var(--accent-light);">${item.cuo || 'N/A'}</span>
                  </div>
                </div>
                <div class="form-grid-3">
                  <div>
                    <label style="font-size: 0.75rem; color: var(--text-400); display: block;">Resultado SUNEDU</label>
                    <span style="font-size: 0.85rem; font-weight: 600;">${item.resultado_respuesta || 'N/A'}</span>
                  </div>
                  <div>
                    <label style="font-size: 0.75rem; color: var(--text-400); display: block;">Fecha de Respuesta</label>
                    <span style="font-size: 0.85rem; font-weight: 600;">${item.fecha_respuesta || 'N/A'}</span>
                  </div>
                  <div>
                    <label style="font-size: 0.75rem; color: var(--text-400); display: block;">Documento Respuesta</label>
                    <span style="font-size: 0.85rem; font-weight: 600;">${item.doc_respuesta || 'N/A'}</span>
                  </div>
                </div>
              </div>

              <!-- Fase 3.1: Levantamiento Observaciones (SUNEDU) -->
              <div class="card" style="padding: 1rem; background-color: var(--bg-dark-800);">
                <div style="display: flex; align-items: center; gap: 8px; border-bottom: 1px solid rgba(255,255,255,0.06); padding-bottom: 0.5rem; margin-bottom: 0.75rem;">
                  <i data-lucide="shield-alert" style="color: #EF4444; width: 18px; height: 18px;"></i>
                  <span style="font-weight: 700; font-size: 0.9rem; color: #EF4444;">Fase 3.1: Levantamiento de Observaciones (SUNEDU)</span>
                </div>
                <div class="form-grid-3">
                  <div>
                    <label style="font-size: 0.75rem; color: var(--text-400); display: block;">Estado de Subsanación</label>
                    <span style="font-size: 0.85rem; font-weight: 600;">${item.est_subsanacion || 'N/A'}</span>
                  </div>
                  <div>
                    <label style="font-size: 0.75rem; color: var(--text-400); display: block;">Fecha de Subsanación</label>
                    <span style="font-size: 0.85rem; font-weight: 600;">${item.fecha_subsanacion || 'N/A'}</span>
                  </div>
                  <div>
                    <label style="font-size: 0.75rem; color: var(--text-400); display: block;">Oficio de Subsanación</label>
                    <span style="font-size: 0.85rem; font-weight: 600;">${item.oficio_subsanacion || 'N/A'}</span>
                  </div>
                </div>
              </div>

            </div>

          </div>
          
          <div class="modal-footer" style="padding: 1rem; border-top: 1px solid var(--border-color); text-align: right;">
            <button class="btn btn-secondary" id="dec-modal-close-btn" style="padding: 0.5rem 1.5rem;">Cerrar</button>
          </div>
        </div>
      </div>
    `;

    if (window.lucide) window.lucide.createIcons();

    const closeModal = () => {
      portal.innerHTML = "";
    };
    portal.querySelector("#dec-modal-close").onclick = closeModal;
    portal.querySelector("#dec-modal-close-btn").onclick = closeModal;
  };

  // Dibujar componentes iniciales
  drawTabs();
  drawRelacion();

  // Escuchar inputs y filtros
  const searchInput = container.querySelector("#cbc-search-input");
  searchInput.oninput = (e) => {
    searchQuery = e.target.value;
    currentPage = 1;
    drawRelacion();
  };

  container.querySelector("#filter-facultad").onchange = (e) => {
    filterFacultad = e.target.value;
    currentPage = 1;
    drawRelacion();
  };

  container.querySelector("#filter-tipo").onchange = (e) => {
    filterTipo = e.target.value;
    currentPage = 1;
    drawRelacion();
  };

  container.querySelector("#filter-estado").onchange = (e) => {
    filterEstado = e.target.value;
    currentPage = 1;
    drawRelacion();
  };

  container.querySelector("#filter-modalidad").onchange = (e) => {
    filterModalidad = e.target.value;
    currentPage = 1;
    drawRelacion();
  };

  // Botón Agregar Programa
  if (isEditable) {
    container.querySelector("#btn-add-programa").onclick = () => openProgramaModal();
  }

  // Función para abrir el modal para Crear / Editar Programa
  const openProgramaModal = (prog = null) => {
    const portal = container.querySelector("#cbc-modal-portal");
    if (!portal) return;

    portal.innerHTML = `
      <div class="modal-overlay" id="programa-form-modal">
        <div class="modal-wrapper" style="max-width: 680px; width: 95%;">
          <div class="modal-header">
            <h3 class="modal-title">${prog ? 'Editar Programa Académico' : 'Agregar Nuevo Programa'}</h3>
            <button class="modal-close" id="prog-modal-close"><i data-lucide="x"></i></button>
          </div>
          
          <form id="programa-editor-form">
            <div class="modal-body" style="max-height: 70vh; overflow-y: auto; padding-right: 8px;">
              
              <div class="form-grid-2">
                <div class="form-group">
                  <label for="p-codigo">Código de Programa</label>
                  <input type="text" id="p-codigo" class="input-control" placeholder="Ej. P1, SE01" required value="${prog ? prog.codigo : ''}">
                </div>
                <div class="form-group">
                  <label for="p-facultad">Facultad</label>
                  <select id="p-facultad" class="input-control" required>
                    <option value="FAEDCOH" ${prog && prog.facultad === 'FAEDCOH' ? 'selected' : ''}>FAEDCOH</option>
                    <option value="FAING" ${prog && prog.facultad === 'FAING' ? 'selected' : ''}>FAING</option>
                    <option value="FADE" ${prog && prog.facultad === 'FADE' ? 'selected' : ''}>FADE</option>
                    <option value="FACSA" ${prog && prog.facultad === 'FACSA' ? 'selected' : ''}>FACSA</option>
                    <option value="FAU" ${prog && prog.facultad === 'FAU' ? 'selected' : ''}>FAU</option>
                    <option value="FACEM" ${prog && prog.facultad === 'FACEM' ? 'selected' : ''}>FACEM</option>
                    <option value="Post Grado" ${prog && prog.facultad === 'Post Grado' ? 'selected' : ''}>Post Grado</option>
                  </select>
                </div>
              </div>

              <div class="form-group">
                <label for="p-nombre">Nombre del Programa Académico</label>
                <input type="text" id="p-nombre" class="input-control" placeholder="Ej. Ingeniería de Sistemas" required value="${prog ? prog.nombre : ''}">
              </div>

              <div class="form-grid-2">
                <div class="form-group">
                  <label for="p-tipo">Tipo / Nivel</label>
                  <select id="p-tipo" class="input-control" required>
                    <option value="Pregrado" ${prog && prog.tipo === 'Pregrado' ? 'selected' : ''}>Pregrado</option>
                    <option value="Maestría" ${prog && prog.tipo === 'Maestría' ? 'selected' : ''}>Maestría</option>
                    <option value="Doctorado" ${prog && prog.tipo === 'Doctorado' ? 'selected' : ''}>Doctorado</option>
                    <option value="Segunda Especialidad" ${prog && prog.tipo === 'Segunda Especialidad' ? 'selected' : ''}>Segunda Especialidad</option>
                  </select>
                </div>
                <div class="form-group">
                  <label for="p-estado">Estado del Programa</label>
                  <select id="p-estado" class="input-control" required>
                    <option value="ACTIVO" ${prog && prog.estado === 'ACTIVO' ? 'selected' : ''}>ACTIVO</option>
                    <option value="INACTIVO" ${prog && prog.estado === 'INACTIVO' ? 'selected' : ''}>INACTIVO</option>
                  </select>
                </div>
              </div>

              <div class="form-grid-2">
                <div class="form-group">
                  <label for="p-enviado">Actualización enviada a SUNEDU (Año)</label>
                  <input type="number" id="p-enviado" class="input-control" placeholder="Ej. 2024" min="2000" max="2100" value="${prog ? (parseInt(prog.enviadoSunedu) || '') : ''}">
                </div>
                <div class="form-group">
                  <label for="p-ano-resolucion">Fecha de actualización según resolución</label>
                  <input type="date" id="p-ano-resolucion" class="input-control" required value="${prog ? formatForDatePicker(prog.anoResolucion) : ''}">
                </div>
              </div>

              <div class="form-grid-2">
                <div class="form-group">
                  <label for="p-modalidad">Modalidad</label>
                  <select id="p-modalidad" class="input-control" required>
                    <option value="presencial" ${prog && (prog.modalidad || '').toLowerCase() === 'presencial' ? 'selected' : ''}>presencial</option>
                    <option value="semipresencial" ${prog && (prog.modalidad || '').toLowerCase() === 'semipresencial' ? 'selected' : ''}>semipresencial</option>
                    <option value="a distancia / no presencial" ${prog && (prog.modalidad || '').toLowerCase() === 'a distancia / no presencial' ? 'selected' : ''}>a distancia / no presencial</option>
                  </select>
                </div>
                <div class="form-group">
                  <label for="p-porcentaje-virtualidad">Porcentaje de Virtualidad (%)</label>
                  <div style="position: relative; display: flex; align-items: center;">
                    <input type="number" id="p-porcentaje-virtualidad" class="input-control" placeholder="Ej. 15, 18.5 o 20 (0 si no tiene)" min="0" max="100" step="0.01" style="padding-right: 2.2rem;" value="${prog && parseVirtualidadPct(prog) !== null ? parseVirtualidadPct(prog) : ''}">
                    <span style="position: absolute; right: 12px; color: var(--text-400); font-weight: 700; font-size: 0.85rem; pointer-events: none;">%</span>
                  </div>
                </div>
              </div>

              <div class="form-group">
                <label for="p-resol-act">Resolución de Última Actualización</label>
                <input type="text" id="p-resol-act" class="input-control" placeholder="RES Nº 285-2022-UPT-CU" value="${prog ? prog.resolucionUltimaActualizacion : ''}">
              </div>

              <div class="form-group">
                <label for="p-resol-link">Enlace de la Resolución (OneDrive o Web)</label>
                <div style="display: flex; gap: 4px;">
                  <input type="url" id="p-resol-link" class="input-control" placeholder="https://..." value="${prog ? (prog.resolucionLink || '') : ''}" style="flex-grow: 1;">
                  <button type="button" class="btn btn-secondary" id="btn-pick-resol-onedrive" style="padding: 0.45rem 0.65rem;" title="Vincular desde OneDrive">
                    <i data-lucide="cloud" style="width: 14px; height: 14px; color: #0078d4;"></i>
                  </button>
                </div>
              </div>

              <div class="form-group">
                <label for="p-obs">Observaciones / Detalles</label>
                <textarea id="p-obs" class="input-control" rows="3" placeholder="Ej. Observaciones adicionales...">${prog ? (prog.observaciones || '') : ''}</textarea>
              </div>

            </div>
            
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" id="prog-modal-cancel">Cancelar</button>
              ${isEditable ? `
                <button type="submit" class="btn btn-primary">Guardar Programa</button>
              ` : ""}
            </div>
          </form>
        </div>
      </div>
    `;

    if (window.lucide) window.lucide.createIcons();

    const formModal = portal.querySelector("#programa-form-modal");
    const closeBtn = portal.querySelector("#prog-modal-close");
    const cancelBtn = portal.querySelector("#prog-modal-cancel");
    const pForm = portal.querySelector("#programa-editor-form");

    if (!isEditable) {
      setTimeout(() => {
        const modalForm = portal.querySelector("#programa-editor-form");
        if (modalForm) {
          Array.from(modalForm.elements).forEach(el => {
            el.disabled = true;
          });
          if (closeBtn) closeBtn.disabled = false;
          if (cancelBtn) cancelBtn.disabled = false;
        }
      }, 0);
    }

    // No tabs required since form is unified in "Datos Generales" only

    const closeModal = () => {
      portal.innerHTML = "";
    };

    closeBtn.onclick = closeModal;
    cancelBtn.onclick = closeModal;

    const btnPickResol = portal.querySelector("#btn-pick-resol-onedrive");
    if (btnPickResol) {
      btnPickResol.onclick = async () => {
        const file = await onedrive.openFilePicker({
          title: "Vincular Documento de Resolución",
          filterType: "any"
        });
        if (file) {
          portal.querySelector("#p-resol-link").value = file.url;
          if (!portal.querySelector("#p-resol-act").value) {
            portal.querySelector("#p-resol-act").value = file.nombre.replace(/\.[^/.]+$/, "");
          }
        }
      };
    }

    pForm.onsubmit = async (e) => {
      e.preventDefault();

      const rawVirtInput = portal.querySelector("#p-porcentaje-virtualidad").value.trim().replace(/%/g, "").replace(",", ".");
      let cleanVirt = "";
      if (rawVirtInput !== "" && !isNaN(parseFloat(rawVirtInput))) {
        const clamped = Math.min(100, Math.max(0, parseFloat(rawVirtInput)));
        cleanVirt = String(Math.round(clamped * 100) / 100);
      }

      const pData = {
        facultad: portal.querySelector("#p-facultad").value,
        codigo: portal.querySelector("#p-codigo").value,
        nombre: portal.querySelector("#p-nombre").value,
        tipo: portal.querySelector("#p-tipo").value,
        estado: portal.querySelector("#p-estado").value,
        enviadoSunedu: portal.querySelector("#p-enviado").value,
        anoResolucion: portal.querySelector("#p-ano-resolucion").value,
        modalidad: portal.querySelector("#p-modalidad").value,
        porcentajeVirtualidad: cleanVirt,
        resolucionUltimaActualizacion: portal.querySelector("#p-resol-act").value,
        resolucionLink: portal.querySelector("#p-resol-link").value,
        observaciones: portal.querySelector("#p-obs").value
      };

      if (prog) {
        pData.id = prog.id;
      }

      await db.savePrograma(pData);
      
      // Recargar programas
      programas = await db.getProgramas();
      closeModal();
      
      if (activeTab === "relacion") {
        drawRelacion();
      } else {
        drawEstadisticas();
      }
    };
  };

  // Registrar sincronización automática multi-navegador en tiempo real
  const handleDbSyncUpdate = async () => {
    console.log("[PLAN SYNC] Recibido evento de base de datos actualizada. Redibujando vistas...");
    programas = await db.getProgramas();
    if (activeTab === "relacion") {
      drawRelacion();
    } else {
      drawEstadisticas();
    }
  };
  
  window.addEventListener("sigeca_db_updated", handleDbSyncUpdate);
  
  if (window._cleanupPlanSync) {
    window.removeEventListener("sigeca_db_updated", window._cleanupPlanSync);
  }
  window._cleanupPlanSync = handleDbSyncUpdate;
}
