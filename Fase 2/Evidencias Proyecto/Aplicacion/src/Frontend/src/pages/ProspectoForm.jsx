import { useState, useEffect, lazy, Suspense } from 'react';
import api from '../api';
import { addPending, syncPending, getPending } from '../offline';
import ConsentModal from '../components/ConsentModal';
import DuocMascot from '../components/DuocMascot';
const Scanner = lazy(() => import('../components/Scanner'));
import { escuelas, carrerasPorEscuela, sedes } from '../data/duoc';
import { regiones, comunasPorRegion } from '../data/chile';
import { parseCedula, toISODate, formatRut, formatFecha } from '../utils';

export default function ProspectoForm() {
  const [rut, setRut] = useState('');
  const [nombres, setNombres] = useState('');
  const [apellido, setApellido] = useState('');
  const [genero, setGenero] = useState('');
  const [anioCurso, setAnioCurso] = useState('');
  const [email, setEmail] = useState('');
  const [telefono, setTelefono] = useState('');
  const [fecha, setFecha] = useState('');
  const [region, setRegion] = useState('');
  const [comuna, setComuna] = useState('');
  const [identificacion, setIdentificacion] = useState('');
  const [escuela, setEscuela] = useState('');
  const [carrera, setCarrera] = useState('');
  const [sede, setSede] = useState('');
  const [autorizaEmail, setAutorizaEmail] = useState(false);
  const [autorizaTelefono, setAutorizaTelefono] = useState(false);
  const [consentimiento, setConsentimiento] = useState(false);
  const [locked, setLocked] = useState(false);
  const [msg, setMsg] = useState('');
  const [msgType, setMsgType] = useState('info');
  const [pendingCount, setPendingCount] = useState(getPending().length);
  const [showScanner, setShowScanner] = useState(false);
  const [showConsent, setShowConsent] = useState(false);
  const [loading, setLoading] = useState(false);

  const params = new URLSearchParams(window.location.search);
  const eventoIdFromUrl = params.get('evento_id');

  const [comunas, setComunas] = useState([]);

  useEffect(() => {
    const handler = () => syncPending(api).then(() => setPendingCount(getPending().length));
    window.addEventListener('online', handler);
    if (navigator.onLine) handler();
    return () => window.removeEventListener('online', handler);
  }, []);

  useEffect(() => {
    if (!region) { setComunas([]); return; }
    setComunas(comunasPorRegion[region] || []);
  }, [region]);

  const handleScan = (text) => {
    const parsed = parseCedula(text);
    if (parsed.rut) setRut(formatRut(parsed.rut));
    if (parsed.nombres) setNombres(parsed.nombres);
    if (parsed.apellido) setApellido(parsed.apellido);
    if (parsed.fecha) {
      const iso = parsed.fecha;
      if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
        const [y, m, d] = iso.split('-');
        setFecha(formatFecha(`${d}${m}${y}`));
      } else {
        setFecha(formatFecha(parsed.fecha));
      }
    }
    setLocked(true);
    setMsg('Datos escaneados. Revisa y guarda.');
    setMsgType('info');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!consentimiento) {
      setMsg('Debes aceptar el consentimiento informado.');
      setMsgType('error');
      return;
    }
    const data = {
      rut,
      nombre_completo: nombres,
      apellidos: apellido,
      genero: genero || null,
      correo: email || null,
      telefono: telefono || null,
      fecha_nacimiento: toISODate(fecha),
      anio_curso: anioCurso || null,
      region: region || null,
      comuna: comuna || null,
      identificacion: identificacion || null,
      escuela: escuela || null,
      carrera_interes: carrera || null,
      sede_preferencia: sede || null,
      evento_id: eventoIdFromUrl || null
    };
    if (!navigator.onLine) {
      addPending(data);
      setPendingCount(getPending().length);
      setMsg('Guardado offline. Se sincronizará al recuperar conexión.');
      setMsgType('info');
      resetForm();
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/prospectos', data);
      setMsg(res.data.mensaje);
      setMsgType('success');
      resetForm();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Error al guardar');
      setMsgType('error');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setRut(''); setNombres(''); setApellido(''); setGenero(''); setAnioCurso('');
    setEmail(''); setTelefono(''); setFecha(''); setRegion(''); setComuna('');
    setIdentificacion(''); setEscuela(''); setCarrera(''); setSede('');
    setAutorizaEmail(false); setAutorizaTelefono(false); setConsentimiento(false);
    setLocked(false);
  };

  return (
    <div className="prospecto-wrapper">
      {/* Banner Superior: Escáner */}
      <div className="banner-escaneo">
        <div className="banner-left">
          <div className="scanner-icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 7V5a2 2 0 0 1 2-2h2" /><path d="M17 3h2a2 2 0 0 1 2 2v2" />
              <path d="M21 17v2a2 2 0 0 1-2 2h-2" /><path d="M7 21H5a2 2 0 0 1-2-2v-2" />
              <rect x="7" y="7" width="10" height="10" rx="1" />
            </svg>
          </div>
          <div>
            <h3>Completa más rápido con tu cédula</h3>
            <p>Escanea para autocompletar tus datos personales.</p>
          </div>
        </div>
        <button
          type="button"
          className="btn-scan"
          onClick={() => setShowScanner(true)}
          aria-label="Escanear cédula de identidad"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 7V5a2 2 0 0 1 2-2h2" /><path d="M17 3h2a2 2 0 0 1 2 2v2" />
            <path d="M21 17v2a2 2 0 0 1-2 2h-2" /><path d="M7 21H5a2 2 0 0 1-2-2v-2" />
            <line x1="7" y1="12" x2="17" y2="12" />
          </svg>
          Escanear cédula
        </button>
      </div>

      {showScanner && (
        <Suspense fallback={<p className="msg info">Cargando escáner...</p>}>
          <Scanner onScan={handleScan} onClose={() => setShowScanner(false)} />
        </Suspense>
      )}

      <form onSubmit={handleSubmit} className="prospecto-form">
        {/* Sección 01: Datos personales */}
        <section className="card section-card">
          <div className="section-header">
            <h2><span className="section-num">01</span> Datos personales</h2>
            <p>Ingresa la información tal como aparece en la cédula.</p>
          </div>

          <div className="form-row">
            <div className="form-group col-md-6">
              <label htmlFor="rut">RUT *</label>
              <input id="rut" name="rut" className="form-control" placeholder="12.345.678-9" value={rut} onChange={(e) => setRut(formatRut(e.target.value))} required disabled={locked} autoComplete="off" />
            </div>
            <div className="form-group col-md-6">
              <label htmlFor="nombres">Nombres *</label>
              <input id="nombres" className="form-control" placeholder="Ingresa los nombres" value={nombres} onChange={(e) => setNombres(e.target.value)} required disabled={locked} />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group col-md-6">
              <label htmlFor="apellido">Primer apellido *</label>
              <input id="apellido" className="form-control" placeholder="Ingresa el primer apellido" value={apellido} onChange={(e) => setApellido(e.target.value)} required disabled={locked} />
            </div>
            <div className="form-group col-md-6">
              <label htmlFor="genero">Género</label>
              <select id="genero" className="form-control" value={genero} onChange={(e) => setGenero(e.target.value)}>
                <option value="">Selecciona el género</option>
                <option value="masculino">Masculino</option>
                <option value="femenino">Femenino</option>
                <option value="otro">Otro</option>
                <option value="prefiero_no_decir">Prefiero no decir</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group col-md-6">
              <label htmlFor="anioCurso">Año en curso</label>
              <select id="anioCurso" className="form-control" value={anioCurso} onChange={(e) => setAnioCurso(e.target.value)}>
                <option value="">Selecciona el año</option>
                <option value="1">1° Medio</option>
                <option value="2">2° Medio</option>
                <option value="3">3° Medio</option>
                <option value="4">4° Medio</option>
                <option value="5">1° y 2° Medio (2x1)</option>
                <option value="6">3° y 4° Medio (2x1)</option>
                <option value="7">Egresado</option>
              </select>
            </div>
            <div className="form-group col-md-6">
              <label htmlFor="fecha">Fecha de nacimiento</label>
              <input id="fecha" className="form-control" placeholder="DD-MM-AAAA" value={fecha} onChange={(e) => setFecha(formatFecha(e.target.value))} disabled={locked} />
            </div>
          </div>
        </section>

        {/* Sección 02: Ubicación */}
        <section className="card section-card">
          <div className="section-header">
            <h2><span className="section-num">02</span> Ubicación</h2>
          </div>

          <div className="form-row">
            <div className="form-group col-md-6">
              <label htmlFor="region">Región</label>
              <select id="region" className="form-control" value={region} onChange={(e) => { setRegion(e.target.value); setComuna(''); }}>
                <option value="">Selecciona la región</option>
                {regiones.map((r) => (
                  <option key={r.codigo} value={r.nombre}>{r.nombre}</option>
                ))}
              </select>
            </div>
            <div className="form-group col-md-6">
              <label htmlFor="comuna">Comuna</label>
              <select id="comuna" className="form-control" value={comuna} onChange={(e) => setComuna(e.target.value)} disabled={!region}>
                <option value="">Selecciona la comuna</option>
                {comunas.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              {!region && <span className="sub-label">Selecciona una región para habilitar las comunas.</span>}
            </div>
          </div>
        </section>

        {/* Sección 03: Interés académico */}
        <section className="card section-card">
          <div className="section-header">
            <h2><span className="section-num">03</span> Interés académico</h2>
            <p>Conoce tus motivaciones y preferencias de estudio.</p>
          </div>

          <div className="form-row">
            <div className="form-group col-md-12">
              <label htmlFor="identificacion">De las siguientes afirmaciones, ¿con cuál te sientes más identificado?</label>
              <select id="identificacion" className="form-control" value={identificacion} onChange={(e) => setIdentificacion(e.target.value)}>
                <option value="">Selecciona una afirmación</option>
                <option value="1">Estudiar es una inversión para aumentar mis ingresos y progresar en la vida, tanto yo como mi familia.</option>
                <option value="2">Estudiar es seguir mi vocación para encontrar mi lugar en el mundo laboral. Los ingresos que recibiré no son lo central.</option>
                <option value="3">Estudiar es una nueva oportunidad de retomar esa carrera que dejé pendiente, postergué, o de darme la posibilidad de comenzar otra nueva carrera.</option>
                <option value="4">Estudiar es muy importante, sin embargo, no sé si tendré los ingresos suficientes para financiar mi carrera.</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group col-md-6">
              <label htmlFor="escuela">Escuela de preferencia</label>
              <select id="escuela" className="form-control" value={escuela} onChange={(e) => { setEscuela(e.target.value); setCarrera(''); }}>
                <option value="">Selecciona una escuela</option>
                {escuelas.map((e) => (
                  <option key={e} value={e}>{e}</option>
                ))}
              </select>
            </div>
            <div className="form-group col-md-6">
              <label htmlFor="carrera">Carrera de tu interés</label>
              <select id="carrera" className="form-control" value={carrera} onChange={(e) => setCarrera(e.target.value)} disabled={!escuela}>
                <option value="">Selecciona una carrera</option>
                {(carrerasPorEscuela[escuela] || []).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              {!escuela && <span className="sub-label">Primero selecciona una escuela.</span>}
            </div>
          </div>

          <div className="form-row">
            <div className="form-group col-md-12">
              <label htmlFor="sede">Sede de preferencia</label>
              <select id="sede" className="form-control" value={sede} onChange={(e) => setSede(e.target.value)}>
                <option value="">Selecciona una sede</option>
                {sedes.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Sección 04: Contacto */}
        <section className="card section-card">
          <div className="section-header">
            <h2><span className="section-num">04</span> Contacto</h2>
            <p>Indica los datos y los canales autorizados de contacto.</p>
          </div>

          <div className="form-row">
            <div className="form-group col-md-6">
              <label htmlFor="email">Email *</label>
              <input id="email" name="email" type="email" className="form-control" placeholder="nombre@ejemplo.cl" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </div>
            <div className="form-group col-md-6">
              <label htmlFor="telefono">Teléfono *</label>
              <input id="telefono" name="telefono" type="tel" className="form-control" placeholder="+56 9 1234 5678" value={telefono} onChange={(e) => setTelefono(e.target.value)} required autoComplete="tel" />
            </div>
          </div>

          <div className="checkbox-row">
            <label className="checkbox-item" htmlFor="autEmail">
              <input type="checkbox" id="autEmail" checked={autorizaEmail} onChange={(e) => setAutorizaEmail(e.target.checked)} />
              <span>Autorizo a contactarme por email</span>
            </label>
            <label className="checkbox-item" htmlFor="autTel">
              <input type="checkbox" id="autTel" checked={autorizaTelefono} onChange={(e) => setAutorizaTelefono(e.target.checked)} />
              <span>Autorizo a contactarme por teléfono</span>
            </label>
          </div>
        </section>

        {/* Sección 05: Consentimiento */}
        <section className="card section-card">
          <div className="section-header">
            <h2><span className="section-num">05</span> Consentimiento</h2>
          </div>

          <label className="checkbox-item consent-item" htmlFor="consentimiento">
            <input type="checkbox" id="consentimiento" checked={consentimiento} onChange={(e) => setConsentimiento(e.target.checked)} required />
            <span>
              Acepto que los datos e información que comparta se mantendrán bajo reserva conforme a lo estipulado en la Ley N°19.628, resguardando la confidencialidad, siendo utilizados por Duoc UC solo para efectos de gestión interna, análisis de información y mantener contacto.
            </span>
          </label>

          <button type="button" className="consent-link-btn" onClick={() => setShowConsent(true)}>
            Ver consentimiento informado
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
              <polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" />
            </svg>
          </button>

          {showConsent && <ConsentModal onClose={() => setShowConsent(false)} />}
        </section>

        {/* Mensajes de estado */}
        {msg && <p className={`msg ${msgType}`} role="status" aria-live="polite">{msg}</p>}
        {pendingCount > 0 && <p className="msg info">Pendientes de sincronizar: {pendingCount}</p>}

        {/* Footer oscuro de envío */}
        <div className="form-footer">
          <div className="confidential-msg">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span>Los datos se tratarán de forma confidencial.</span>
          </div>
          <button type="submit" className="primary" disabled={loading}>
            {loading ? 'Enviando...' : 'Enviar formulario'}
            {!loading && (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
              </svg>
            )}
          </button>
        </div>
      </form>

      <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
        <DuocMascot size={70} />
      </div>
    </div>
  );
}