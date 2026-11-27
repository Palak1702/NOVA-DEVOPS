import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import './styles.css';

const api = async (path, options = {}) => {
  const response = await fetch(`/api${path}`, {headers: {'Content-Type': 'application/json'}, ...options});
  if (!response.ok) throw new Error(await response.text());
  return response.json();
};
const formatDate = value => value ? new Date(value).toLocaleString() : '—';
const formatDuration = ms => ms == null ? 'Pending' : `${(ms / 1000).toFixed(1)}s`;

function App() {
  const [overview, setOverview] = useState(null), [deployments, setDeployments] = useState([]), [experiments, setExperiments] = useState([]), [activeTab, setActiveTab] = useState('overview'), [selectedIncident, setSelectedIncident] = useState(null), [message, setMessage] = useState('');
  const load = async () => { try { const [nextOverview, nextDeployments, nextExperiments] = await Promise.all([api('/overview'), api('/deployments'), api('/experiments')]); setOverview(nextOverview); setDeployments(nextDeployments); setExperiments(nextExperiments); } catch { setMessage('API unavailable. Check Docker Compose service health.'); } };
  useEffect(() => { load(); const id = setInterval(load, 10000); return () => clearInterval(id); }, []);
  const experiment = async failure_type => { try { await api('/experiments', {method: 'POST', body: JSON.stringify({failure_type})}); setMessage('Experiment recorded for the isolated demo target.'); load(); } catch (error) { setMessage(error.message); } };
  const metrics = overview?.metrics, incidents = overview?.incidents || [];
  return <main>
    <header><div><p className="eyebrow">RELIABILITY OPERATIONS</p><h1>NOVA</h1></div><span className="live">● LIVE</span></header>
    <nav aria-label="Dashboard sections">{[['overview', 'Overview'], ['deployments', 'Deployments'], ['incidents', 'Incidents'], ['chaos', 'ChaosLab']].map(([id, label]) => <button className={activeTab === id ? 'nav-active' : 'nav'} key={id} onClick={() => setActiveTab(id)}>{label}</button>)}</nav>
    {message && <p className="notice">{message}<button onClick={() => setMessage('')}>×</button></p>}
    {activeTab === 'overview' && <><section className="stats"><Card label="Platform uptime" value={overview ? `${overview.uptime_seconds}s` : '—'} hint="current API process"/><Card label="Active incidents" value={overview?.active_incidents ?? '—'} hint="unresolved events"/><Card label="Requests / 5 min" value={metrics?.requests ?? '—'} hint={`${metrics?.request_rate ?? 0} req/s`}/><Card label="HTTP error rate" value={metrics ? `${metrics.error_rate}%` : '—'} hint="real API observations"/></section><section className="grid"><Panel title="Service health"><table><tbody>{overview?.services.map(service => <tr key={service.name}><td>{service.name}</td><td><span className="badge">{service.status}</span></td></tr>) || <tr><td>Loading telemetry…</td></tr>}</tbody></table></Panel><Panel title="Operational signal"><div className="signal"><strong>{metrics ? `${metrics.request_rate} req/s` : '—'}</strong><span>Request rate in the last five minutes</span><div className="bar"><i style={{width: `${Math.min((metrics?.requests || 0) * 8, 100)}%`}}/></div><small>Collected by the FastAPI metrics middleware · refreshes every 10 seconds</small></div></Panel></section><Panel title="Latest recovery events"><IncidentTable incidents={incidents.slice(0, 5)} onSelect={setSelectedIncident}/></Panel></>}
    {activeTab === 'deployments' && <Panel title="Deployment history"><p className="subtle">Versioned delivery records persisted by NOVA. CI should create one record after health verification.</p><table><thead><tr><th>Version</th><th>Status</th><th>Completed</th></tr></thead><tbody>{deployments.length ? deployments.map(deployment => <tr key={deployment.id}><td><code>{deployment.version}</code></td><td><Status status={deployment.status}/></td><td>{formatDate(deployment.completed_at)}</td></tr>) : <tr><td colSpan="3">No deployments recorded.</td></tr>}</tbody></table></Panel>}
    {activeTab === 'incidents' && <Panel title="Incident management"><p className="subtle">Select an incident to view its detection and recovery audit trail.</p><IncidentTable incidents={incidents} onSelect={setSelectedIncident}/></Panel>}
    {activeTab === 'chaos' && <section className="grid"><Panel title="ChaosLab — isolated demo target"><p>Every action is allowlisted and recorded. Production targets are never accepted.</p><div className="actions"><button onClick={() => experiment('stop_demo')}>Stop demo container</button><button onClick={() => experiment('cpu_stress')}>CPU stress</button><button onClick={() => experiment('network_latency')}>Network latency</button></div></Panel><Panel title="Experiment queue"><table><tbody>{experiments.length ? experiments.map(experiment => <tr key={experiment.id}><td>{experiment.failure_type}<small>{experiment.target}</small></td><td><Status status={experiment.status}/></td></tr>) : <tr><td>No experiments run.</td></tr>}</tbody></table></Panel></section>}
    {selectedIncident && <IncidentDrawer incident={selectedIncident} close={() => setSelectedIncident(null)}/>}<footer>Metrics: <a href="/metrics">Prometheus</a> · <a href="http://localhost:3001" target="_blank" rel="noreferrer">Grafana</a></footer>
  </main>;
}
const Card = ({label, value, hint}) => <article className="card"><span>{label}</span><strong>{value}</strong><small>{hint}</small></article>;
const Panel = ({title, children}) => <article className="panel"><h2>{title}</h2>{children}</article>;
const Status = ({status}) => <span className={`badge ${status === 'failed' ? 'badge-danger' : status === 'queued' ? 'badge-warn' : ''}`}>{status}</span>;
const IncidentTable = ({incidents, onSelect}) => <table><thead><tr><th>Service</th><th>Status</th><th>Detected</th></tr></thead><tbody>{incidents.length ? incidents.map(incident => <tr className="clickable" key={incident.id} onClick={() => onSelect(incident)}><td>{incident.service}<small>{incident.failure_type}</small></td><td><Status status={incident.status}/></td><td>{formatDate(incident.detected_at)}</td></tr>) : <tr><td colSpan="3">No incidents recorded.</td></tr>}</tbody></table>;
const IncidentDrawer = ({incident, close}) => <div className="modal-backdrop" onClick={close}><article className="modal" onClick={event => event.stopPropagation()}><button className="close" onClick={close}>×</button><p className="eyebrow">RECOVERY AUDIT</p><h2>{incident.service} · {incident.failure_type}</h2><Status status={incident.status}/><dl><dt>Detected</dt><dd>{formatDate(incident.detected_at)}</dd><dt>Recovery completed</dt><dd>{formatDate(incident.recovered_at)}</dd><dt>Recovery duration</dt><dd>{formatDuration(incident.recovery_duration_ms)}</dd><dt>Recovery attempts</dt><dd>{incident.attempts}</dd><dt>Detail</dt><dd>{incident.detail || 'No additional audit detail supplied.'}</dd></dl></article></div>;
createRoot(document.getElementById('root')).render(<App/>);
