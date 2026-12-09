import { useState, useEffect, lazy, Suspense } from 'react';
import api from '../api';
import { useNavigate } from 'react-router-dom';
import EventForm from '../components/EventForm';
import QRModal from '../components/QRModal';
const ChartsSection = lazy(() => import('../components/ChartsSection'));
const DetailCharts = lazy(() => import('../components/DetailCharts'));
import ProspectDetailModal from '../components/ProspectDetailModal';
import DuocMascot from '../components/DuocMascot';
import { formatDateCL } from '../utils';

export default function AdminDashboard() {
  const [prospectos, setProspectos] = useState([]);
  const [eventos, setEventos] = useState([]);
  const [duplicados, setDuplicados] = useState([]);
  const [filtros, setFiltros] = useState({ periodo: '', desde: '', hasta: '', evento_id: '', tipo: '', mes: '', dia: '' });
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [showQR, setShowQR] = useState(false);
  const [qrEvento, setQrEvento] = useState(null);
  const [vista, setVista] = useState('actividades');
  const [actividadSeleccionada, setActividadSeleccionada] = useState(null);
  const [selectedProspect, setSelectedProspect] = useState(null);
  const [captadores, setCaptadores] = useState([]);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignEvento, setAssignEvento] = useState(null);
  const [selectedCaptadorId, setSelectedCaptadorId] = useState('');
  const [assignedCaptadores, setAssignedCaptadores] = useState({});
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteEvento, setDeleteEvento] = useState(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const navigate = useNavigate();

  const filteredEventos = eventos.filter((e) => {
    if (filtros.tipo && e.tipo !== filtros.tipo) return false;
    if (filtros.evento_id && e.id !== filtros.evento_id) return false;
    return true;
  });

  useEffect(() => {
    const token = sessionStorage.getItem('token');
    if (!token) { navigate('/admin/login'); return; }
    cargarDatos();
  }, []);

  const cargarDatos = async (f = filtros) => {
    try {
      const params = new URLSearchParams();
      Object.entries(f).forEach(([k, v]) => { if (v) params.append(k, v); });
      const [prosRes, evRes, dupRes, capRes] = await Promise.all([
        api.get(`/prospectos?${params.toString()}`),
        api.get('/eventos'),
        api.get('/prospectos/duplicados'),
        api.get('/auth/usuarios')
      ]);
      setProspectos(prosRes.data.data || prosRes.data);
      setEventos(evRes.data);
      setDuplicados(dupRes.data);
      setCaptadores(capRes.data.filter((u) => u.rol === 'CAPTADOR' || u.rol === 'Anfitrion'));
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) navigate('/admin/login');
    }
  };

  const verProspectos = (evento) => {
    const newFiltros = { ...filtros, evento_id: evento.id };
    setFiltros(newFiltros);
    setActividadSeleccionada(evento);
    setVista('detalle');
    cargarDatos(newFiltros);
  };

  const volverActividades = () => {
    const newFiltros = { ...filtros, evento_id: '' };
    setFiltros(newFiltros);
    setActividadSeleccionada(null);
    setVista('actividades');
    cargarDatos(newFiltros);
  };

  const abrirAsignar = async (evento) => {
    setAssignEvento(evento);
    setShowAssignModal(true);
    setSelectedCaptadorId('');
    try {
      const res = await api.get(`/eventos/${evento.id}/captadores`);
      setAssignedCaptadores((prev) => ({ ...prev, [evento.id]: res.data }));
    } catch (err) {
      setAssignedCaptadores((prev) => ({ ...prev, [evento.id]: [] }));
    }
  };

  const asignarCaptador = async () => {
    if (!selectedCaptadorId || !assignEvento) return;
    try {
      await api.post(`/eventos/${assignEvento.id}/asignar`, { usuario_id: selectedCaptadorId });
      const res = await api.get(`/eventos/${assignEvento.id}/captadores`);
      setAssignedCaptadores((prev) => ({ ...prev, [assignEvento.id]: res.data }));
      setSelectedCaptadorId('');
      cargarDatos();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al asignar captador');
    }
  };

  const desasignarCaptador = async (eventoId, userId) => {
    try {
      await api.delete(`/eventos/${eventoId}/asignar/${userId}`);
      const res = await api.get(`/eventos/${eventoId}/captadores`);
      setAssignedCaptadores((prev) => ({ ...prev, [eventoId]: res.data }));
      cargarDatos();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al desasignar captador');
    }
  };

  const abrirEliminar = (evento) => {
    setDeleteEvento(evento);
    setDeleteConfirmText('');
    setShowDeleteModal(true);
  };

  const eliminarEvento = async () => {
    if (!deleteEvento || deleteConfirmText !== deleteEvento.nombre) return;
    try {
      await api.delete(`/eventos/${deleteEvento.id}`);
      setShowDeleteModal(false);
      setDeleteEvento(null);
      setDeleteConfirmText('');
      cargarDatos();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al eliminar actividad');
    }
  };

  const exportarCSV = async () => {
    const params = new URLSearchParams();
    Object.entries(filtros).forEach(([k, v]) => { if (v) params.append(k, v); });
    const res = await api.get(`/prospectos/export?${params.toString()}`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'prospectos.csv';
    a.click();
  };

  const totalInscritos = prospectos.length;
  const totalDuplicados = vista === 'detalle' && actividadSeleccionada
    ? duplicados.filter((d) => d.actividades.some((a) => a.nombre === actividadSeleccionada.nombre)).length
    : duplicados.length;
  const totalExperiencias = filteredEventos.length;

  return (
    <div className="admin-page">
      {/* Header superior */}
      <header className="admin-header">
        <div className="admin-header-title">
          <h1>Resultados de actividades</h1>
          <p>Consulta las actividades y accede a sus prospectos.</p>
        </div>
        <div className="admin-header-actions">
          <button type="button" className="btn-outline" onClick={exportarCSV}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Exportar CSV
          </button>
          <button
            type="button"
            className="btn-outline"
            onClick={() => { sessionStorage.removeItem('token'); navigate('/admin/login'); }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            Cerrar sesión
          </button>
        </div>
      </header>

      <div className="admin-layout">
        {/* Sidebar de Filtros */}
        <aside className="admin-sidebar">
          <div className="admin-filter-card">
            <div className="admin-filter-header">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
              </svg>
              <h3>Filtros</h3>
            </div>

            <div className="form-group">
              <label>Periodo de captación</label>
              <select className="form-control" value={filtros.periodo} onChange={(e) => setFiltros({ ...filtros, periodo: e.target.value })}>
                <option value="">Todos</option>
                {[2026, 2027, 2028, 2029, 2030].map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Desde</label>
              <input className="form-control" type="date" value={filtros.desde} onChange={(e) => setFiltros({ ...filtros, desde: e.target.value })} />
            </div>

            <div className="form-group">
              <label>Hasta</label>
              <input className="form-control" type="date" value={filtros.hasta} onChange={(e) => setFiltros({ ...filtros, hasta: e.target.value })} />
            </div>

            <div className="form-group">
              <label>Actividad</label>
              <select className="form-control" value={filtros.evento_id} onChange={(e) => setFiltros({ ...filtros, evento_id: e.target.value })}>
                <option value="">Todas</option>
                {eventos.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label>Tipo</label>
              <select className="form-control" value={filtros.tipo} onChange={(e) => setFiltros({ ...filtros, tipo: e.target.value })}>
                <option value="">Todos</option>
                <option value="Japan">Japan</option>
                <option value="Cafeína">Cafeína</option>
                <option value="Sobremesa">Sobremesa</option>
                <option value="Asesoría vocacional">Asesoría vocacional</option>
                <option value="Ventana vocacional">Ventana vocacional</option>
              </select>
            </div>

            <div className="form-row-compact">
              <div className="form-group">
                <label>Mes</label>
                <select className="form-control" value={filtros.mes} onChange={(e) => setFiltros({ ...filtros, mes: e.target.value })}>
                  <option value="">Todos</option>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Día</label>
                <input className="form-control" type="number" min="1" max="31" placeholder="1-31" value={filtros.dia} onChange={(e) => setFiltros({ ...filtros, dia: e.target.value })} />
              </div>
            </div>

            <div className="admin-filter-actions">
              <button type="button" className="primary" onClick={() => cargarDatos(filtros)} style={{ width: '100%' }}>
                Aplicar filtros
              </button>
              <button
                type="button"
                className="btn-outline"
                onClick={() => {
                  const empty = { periodo: '', desde: '', hasta: '', evento_id: '', tipo: '', mes: '', dia: '' };
                  setFiltros(empty);
                  cargarDatos(empty);
                }}
                style={{ width: '100%' }}
              >
                Limpiar filtros
              </button>
            </div>

            <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
              <DuocMascot size={75} floating={false} />
            </div>
          </div>
        </aside>

        {/* Contenido Principal */}
        <main className="admin-main">
          {/* Modales */}
          {showEventForm && (
            <div className="admin-modal-overlay" onClick={() => { setShowEventForm(false); setEditingEvent(null); }}>
              <div onClick={(e) => e.stopPropagation()}>
                <EventForm
                  evento={editingEvent}
                  onSave={() => { setShowEventForm(false); setEditingEvent(null); cargarDatos(); }}
                  onCancel={() => { setShowEventForm(false); setEditingEvent(null); }}
                />
              </div>
            </div>
          )}

          {showQR && <QRModal evento={qrEvento} onClose={() => { setShowQR(false); setQrEvento(null); }} />}

          {showAssignModal && assignEvento && (
            <div className="admin-modal-overlay" onClick={() => { setShowAssignModal(false); setAssignEvento(null); }}>
              <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
                <h3>Asignar captador a: {assignEvento.nombre}</h3>

                <div style={{ marginBottom: '1rem' }}>
                  <p className="modal-subtitle">Captadores asignados:</p>
                  {(assignedCaptadores[assignEvento.id] || []).length === 0 ? (
                    <p className="modal-empty">Ninguno asignado</p>
                  ) : (
                    <div className="chip-list">
                      {(assignedCaptadores[assignEvento.id] || []).map((c) => (
                        <span key={c.id} className="chip">
                          {c.nombre_completo}
                          <button type="button" onClick={() => desasignarCaptador(assignEvento.id, c.id)} aria-label={`Desasignar ${c.nombre_completo}`}>✕</button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="form-group">
                  <label>Seleccionar captador</label>
                  <select className="form-control" value={selectedCaptadorId} onChange={(e) => setSelectedCaptadorId(e.target.value)}>
                    <option value="">Seleccione un captador</option>
                    {captadores
                      .filter((c) => !(assignedCaptadores[assignEvento.id] || []).some((a) => a.id === c.id))
                      .map((c) => (
                        <option key={c.id} value={c.id}>{c.nombre_completo} ({c.correo})</option>
                      ))}
                  </select>
                </div>

                <div className="modal-footer">
                  <button type="button" className="btn-outline" onClick={() => { setShowAssignModal(false); setAssignEvento(null); }}>Cerrar</button>
                  <button type="button" className="primary" onClick={asignarCaptador} disabled={!selectedCaptadorId}>Asignar</button>
                </div>
              </div>
            </div>
          )}

          {showDeleteModal && deleteEvento && (
            <div className="admin-modal-overlay" onClick={() => { setShowDeleteModal(false); setDeleteEvento(null); setDeleteConfirmText(''); }}>
              <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
                <h3 style={{ color: '#d50032' }}>Eliminar actividad</h3>
                <p className="modal-text">
                  Esta acción eliminará la actividad <strong>{deleteEvento.nombre}</strong> y todos los prospectos asociados. Esta acción es irreversible.
                </p>
                <p className="modal-text">Para confirmar, escribe el nombre de la actividad:</p>
                <input
                  type="text"
                  className="form-control"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder={deleteEvento.nombre}
                />
                <div className="modal-footer">
                  <button type="button" className="btn-outline" onClick={() => { setShowDeleteModal(false); setDeleteEvento(null); setDeleteConfirmText(''); }}>Cancelar</button>
                  <button
                    type="button"
                    className="btn-danger"
                    onClick={eliminarEvento}
                    disabled={deleteConfirmText !== deleteEvento.nombre}
                  >
                    Eliminar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* KPIs */}
          <div className="admin-kpi-grid">
            <div className="admin-kpi-card">
              <div className="kpi-content">
                <p className="kpi-label">Total {vista === 'detalle' ? 'en la actividad' : 'inscritos global'}</p>
                <p className="kpi-value">{totalInscritos}</p>
                <p className="kpi-sub">En todas las actividades</p>
              </div>
              <div className="kpi-icon kpi-icon-blue">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
            </div>

            <div className="admin-kpi-card">
              <div className="kpi-content">
                <p className="kpi-label">Total duplicados</p>
                <p className="kpi-value">{totalDuplicados}</p>
                <p className="kpi-sub">Registros repetidos</p>
              </div>
              <div className="kpi-icon kpi-icon-amber">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
              </div>
            </div>

            <div className="admin-kpi-card">
              <div className="kpi-content">
                <p className="kpi-label">Experiencias</p>
                <p className="kpi-value">{totalExperiencias}</p>
                <p className="kpi-sub">Experiencias registradas</p>
              </div>
              <div className="kpi-icon kpi-icon-green">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              </div>
            </div>
          </div>

          {/* Barra de pestañas + Botón Nueva Actividad */}
          <div className="admin-toolbar">
            <div className="admin-tabs">
              <button
                type="button"
                className={`admin-tab ${vista === 'actividades' ? 'active' : ''}`}
                onClick={() => { setVista('actividades'); setActividadSeleccionada(null); }}
              >
                Actividades
              </button>
              <button
                type="button"
                className={`admin-tab ${vista === 'duplicados' ? 'active' : ''}`}
                onClick={() => setVista('duplicados')}
              >
                Duplicados <span className="tab-badge">{duplicados.length}</span>
              </button>
            </div>

            <button type="button" className="primary" onClick={() => { setEditingEvent(null); setShowEventForm(true); }}>
              + Nueva actividad
            </button>
          </div>

          {/* Vista: Actividades */}
          {vista === 'actividades' && (
            <>
              <div className="admin-table-card">
                <div className="admin-table-header">
                  <h3>Actividades filtradas</h3>
                  <span className="table-count">{filteredEventos.length} resultados</span>
                </div>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th scope="col">Nombre</th>
                        <th scope="col">Tipo</th>
                        <th scope="col">Fecha inicio</th>
                        <th scope="col">Inscritos</th>
                        <th scope="col">Duplicados</th>
                        <th scope="col">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEventos.map((e) => (
                        <tr key={e.id}>
                          <td className="td-bold">{e.nombre}</td>
                          <td><span className="type-badge">{e.tipo}</span></td>
                          <td>{formatDateCL(e.fecha_inicio)}</td>
                          <td className="td-num">{prospectos.filter((p) => p.evento_id === e.id).length}</td>
                          <td className="td-num">
                            {prospectos.filter((p) => p.evento_id === e.id && duplicados.some((d) => d.rut === p.rut)).length}
                          </td>
                          <td>
                            <div className="table-actions">
                              <button className="btn-table-primary" onClick={() => verProspectos(e)}>Ver prospectos</button>
                              <button className="btn-table" onClick={() => { setEditingEvent(e); setShowEventForm(true); }}>Editar</button>
                              <button className="btn-table" onClick={() => { setQrEvento(e); setShowQR(true); }}>QR</button>
                              <button className="btn-table" onClick={() => abrirAsignar(e)}>Asignar</button>
                              <button className="btn-table-danger" onClick={() => abrirEliminar(e)}>Eliminar</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {filteredEventos.length === 0 && <p className="table-empty">No hay actividades registradas.</p>}
                </div>
              </div>

              <div className="admin-charts-wrap">
                <Suspense fallback={<p className="msg info">Cargando gráficos...</p>}>
                  <ChartsSection prospectos={prospectos} />
                </Suspense>
              </div>
            </>
          )}

          {/* Vista: Duplicados */}
          {vista === 'duplicados' && (
            <div className="admin-table-card">
              <div className="admin-table-header">
                <h3>Prospectos duplicados en actividades</h3>
                <span className="table-count">{duplicados.length} registros</span>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th scope="col">RUT</th>
                      <th scope="col">Nombre</th>
                      <th scope="col">Actividades</th>
                      <th scope="col">Primera captura</th>
                    </tr>
                  </thead>
                  <tbody>
                    {duplicados.map((d) => (
                      <tr key={d.rut}>
                        <td className="td-bold">{d.rut}</td>
                        <td>{d.nombre}</td>
                        <td>{d.actividades.map((a) => a.nombre).join(', ')}</td>
                        <td>{formatDateCL(d.primera_captura)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {duplicados.length === 0 && <p className="table-empty">No hay prospectos duplicados.</p>}
              </div>
            </div>
          )}

          {/* Vista: Detalle de Actividad */}
          {vista === 'detalle' && actividadSeleccionada && (
            <>
              <div className="admin-table-card">
                <div className="admin-table-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    <button className="btn-outline" onClick={volverActividades} style={{ height: '34px', padding: '0 12px' }}>
                      ← Volver
                    </button>
                    <h3>Inscritos en: {actividadSeleccionada.nombre}</h3>
                  </div>
                  <button className="primary" onClick={exportarCSV} style={{ height: '36px', padding: '0 16px' }}>
                    Exportar CSV
                  </button>
                </div>

                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th scope="col">RUT</th>
                        <th scope="col">Nombre</th>
                        <th scope="col">Apellido</th>
                        <th scope="col">Correo</th>
                        <th scope="col">Teléfono</th>
                        <th scope="col">Detalle</th>
                      </tr>
                    </thead>
                    <tbody>
                      {prospectos.map((p) => (
                        <tr key={p.id}>
                          <td className="td-bold">{p.rut}</td>
                          <td>{p.nombre_completo}</td>
                          <td>{p.apellidos || '-'}</td>
                          <td>{p.correo || '-'}</td>
                          <td>{p.telefono || '-'}</td>
                          <td>
                            <button className="btn-table-primary" onClick={() => setSelectedProspect(p)}>Ver</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {prospectos.length === 0 && <p className="table-empty">No hay prospectos en esta actividad.</p>}
                </div>
              </div>

              <div className="admin-charts-wrap">
                <Suspense fallback={<p className="msg info">Cargando gráficos...</p>}>
                  <DetailCharts prospectos={prospectos} />
                </Suspense>
              </div>
            </>
          )}
        </main>
      </div>

      <ProspectDetailModal prospecto={selectedProspect} onClose={() => setSelectedProspect(null)} />
    </div>
  );
}