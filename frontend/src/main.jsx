import React, {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import './styles.css';
import './motion.css';
import './experience.css';
import './terraform.css';
import './observability.css';

const api = async path => {
  const response = await fetch(`/api${path}`);
  if (!response.ok) throw new Error('API unavailable');
  return response.json();
};

const formatDate = value => value ? new Date(value).toLocaleString([], {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'}) : '—';

function App() {
  const [screen, setScreen] = useState('landing');
  const [tab, setTab] = useState('overview');
  const [data, setData] = useState({overview: null, deployments: [], experiments: [], infrastructure: null});
  const [message, setMessage] = useState('');

  const load = async () => {
    try {
      const [overview, deployments, experiments, infrastructure] = await Promise.all([api('/overview'), api('/deployments'), api('/experiments'), api('/infrastructure')]);
      setData({overview, deployments, experiments, infrastructure});
      setMessage('');
    } catch {
      setMessage('Control plane unavailable. Check Docker Compose service health.');
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, []);

  if (screen === 'landing') return <Landing enter={() => setScreen('dashboard')}/>;
  return <Dashboard data={data} tab={tab} setTab={setTab} message={message} setMessage={setMessage} refresh={load} back={() => setScreen('landing')}/>;
}

function Mark() {
  return <span className="nova-mark" aria-hidden="true"><i/><i/><i/></span>;
}

function NovaWorld({scene}) {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    let frame = 0;
    let pointer = {x: 0, y: 0};
    const particles = Array.from({length: 76}, (_, index) => ({
      angle: (Math.PI * 2 * index) / 76,
      radius: 110 + (index % 9) * 25,
      speed: 0.00035 + (index % 5) * 0.00008,
      size: index % 8 === 0 ? 2.5 : 1,
      offset: index * 0.48,
    }));
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * ratio;
      canvas.height = window.innerHeight * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    const move = event => { pointer = {x: event.clientX / window.innerWidth - .5, y: event.clientY / window.innerHeight - .5}; };
    const draw = time => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const centerX = width * .72 + pointer.x * 32;
      const centerY = height * .49 + pointer.y * 24;
      context.clearRect(0, 0, width, height);
      const palettes = [
        ['rgba(236, 108, 84, .17)', 'rgba(144, 58, 53, .08)'],
        ['rgba(104, 151, 218, .16)', 'rgba(52, 78, 128, .08)'],
        ['rgba(89, 194, 157, .16)', 'rgba(33, 101, 77, .08)'],
      ];
      const [hot, warm] = palettes[scene % palettes.length];
      const glow = context.createRadialGradient(centerX, centerY, 2, centerX, centerY, Math.min(width, height) * .42);
      glow.addColorStop(0, hot);
      glow.addColorStop(.33, warm);
      glow.addColorStop(1, 'rgba(12, 12, 13, 0)');
      context.fillStyle = glow;
      context.fillRect(0, 0, width, height);
      context.save();
      context.translate(centerX, centerY);
      context.rotate(time * .00007);
      for (let ring = 1; ring <= 4; ring += 1) {
        context.strokeStyle = `rgba(231, 119, 96, ${.16 - ring * .024})`;
        context.lineWidth = 1;
        context.beginPath();
        context.ellipse(0, 0, ring * 85, ring * 28, ring * .34, 0, Math.PI * 2);
        context.stroke();
      }
      particles.forEach(particle => {
        const angle = particle.angle + time * particle.speed;
        const x = Math.cos(angle) * particle.radius;
        const y = Math.sin(angle) * particle.radius * .44 + Math.sin(time * .001 + particle.offset) * 16;
        context.fillStyle = particle.size > 2 ? '#ffc2b1' : 'rgba(238, 126, 102, .78)';
        context.beginPath();
        context.arc(x, y, particle.size, 0, Math.PI * 2);
        context.fill();
      });
      context.restore();
      frame = requestAnimationFrame(draw);
    };
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', move, {passive: true});
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', resize); window.removeEventListener('pointermove', move); };
  }, [scene]);
  return <canvas className="nova-world" ref={canvasRef} aria-hidden="true"/>;
}

function Landing({enter}) {
  const [progress, setProgress] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [scene, setScene] = useState(0);
  useEffect(() => {
    const started = performance.now();
    let frame = 0;
    const tick = now => {
      const value = Math.min(100, Math.round((now - started) / 7));
      setProgress(value);
      if (value < 100) frame = requestAnimationFrame(tick);
      else window.setTimeout(() => setLoaded(true), 240);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    const chapters = [...document.querySelectorAll('[data-nova-scene]')];
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) setScene(Number(entry.target.dataset.novaScene));
    }), {threshold: .45});
    chapters.forEach(chapter => observer.observe(chapter));
    return () => observer.disconnect();
  }, []);
  const scrollToStory = () => document.getElementById('story')?.scrollIntoView({behavior: 'smooth'});
  return <main className="landing">
    {!loaded && <div className="nova-loader"><div><Mark/><p>INITIALIZING NOVA</p><span><i style={{width: `${progress}%`}}/></span><small>{String(progress).padStart(3, '0')} / 100</small></div></div>}
    <div className="landing-noise"/>
    <NovaWorld scene={scene}/>
    <nav className="landing-nav">
      <a className="landing-brand" href="#top"><Mark/>NOVA</a>
      <div className="landing-links"><a href="#story">Platform</a><a href="#proof">Proof</a><button onClick={enter}>Command center</button></div>
    </nav>
    <section className="landing-hero" id="top" data-nova-scene="0">
      <div className="hero-copy">
        <p className="kicker"><span/>AUTONOMOUS RELIABILITY PLATFORM</p>
        <h1>When systems<br/>break, <em>NOVA</em><br/>responds.</h1>
        <p className="hero-text">Observe the signal. Contain the blast radius. Recover with evidence. NOVA turns calm operational intent into verified action.</p>
        <div className="hero-buttons"><button className="enter-button" onClick={enter}>Enter command center <b>↗</b></button><button className="watch-button" onClick={scrollToStory}><i>↓</i> Explore the system</button></div>
      </div>
      <div className="motion-stage" aria-label="Animated network visualization">
        <div className="stage-halo halo-a"/><div className="stage-halo halo-b"/><div className="stage-orbit orbit-a"/><div className="stage-orbit orbit-b"/>
        <div className="stage-grid"/><div className="signal-beam beam-one"/><div className="signal-beam beam-two"/>
        <div className="stage-core"><Mark/><strong>NOVA</strong><small>CONTROL PLANE</small></div>
        <div className="float-card card-health"><i/><span>API</span><b>HEALTHY</b></div>
        <div className="float-card card-watch"><i/><span>WATCHDOG</span><b>ARMED</b></div>
        <div className="float-card card-recovery"><i/><span>RECOVERY</span><b>VERIFIED</b></div>
        <span className="coordinate coord-a">18.5204° N</span><span className="coordinate coord-b">73.8567° E</span>
      </div>
      <button className="scroll-cue" onClick={scrollToStory}><span>SCROLL TO EXPLORE</span><i/></button>
    </section>
    <section className="landing-stats" id="proof" data-nova-scene="1"><div><span>01</span><strong>Observe</strong><p>Live health, metrics, incident and deployment evidence.</p></div><div><span>02</span><strong>Recover</strong><p>Policy-limited automation against an isolated target.</p></div><div><span>03</span><strong>Verify</strong><p>Health-gated releases and measurable recovery outcomes.</p></div></section>
    <section className="story-section" id="story" data-nova-scene="1"><div className="story-number">/ 01</div><div><p className="kicker"><span/>A QUIETER WAY TO OPERATE</p><h2>Reliability is<br/>not a feeling.<br/><em>It is evidence.</em></h2></div><p className="story-copy">NOVA is a portfolio-ready DevOps and SRE platform designed around the full recovery loop: detect a failure, make a bounded decision, take safe action, and preserve the proof.</p></section>
    <section className="flow-section" data-nova-scene="2"><div className="flow-line"/>{[['01','Signal','Prometheus metrics and FastAPI telemetry reveal operational drift.'],['02','Decision','Watchdog policies apply thresholds, allowlists, and cooldowns.'],['03','Recovery','Only the isolated demo target can be restarted automatically.'],['04','Evidence','Incidents, experiments, and deployment records remain auditable.']].map(([num,title,body]) => <article key={num}><span>{num}</span><h3>{title}</h3><p>{body}</p></article>)}</section>
    <section className="landing-cta" data-nova-scene="0"><p className="kicker"><span/>READY WHEN IT MATTERS</p><h2>Watch a failure<br/><em>become a recovery.</em></h2><button className="enter-button" onClick={enter}>Open NOVA <b>↗</b></button></section>
    <footer className="landing-footer"><a className="landing-brand" href="#top"><Mark/>NOVA</a><span>LOCAL DEVOPS LAB · {new Date().getFullYear()}</span><a href="https://github.com/Palak1702/NOVA-DEVOPS" target="_blank" rel="noreferrer">GitHub ↗</a></footer>
  </main>;
}

function Dashboard({data, tab, setTab, message, setMessage, refresh, back}) {
  const {overview, deployments, experiments, infrastructure} = data;
  const metrics = overview?.metrics;
  const services = overview?.services || [];
  const incidents = overview?.incidents || [];
  const nav = [['overview', 'Overview'], ['deployments', 'Releases'], ['incidents', 'Incidents'], ['observability', 'Observability'], ['infrastructure', 'Terraform'], ['chaos', 'ChaosLab']];
  return <main className="dashboard">
    <aside><button className="dash-brand" onClick={back}><Mark/>NOVA</button><p>PRODUCTION LAB</p>{nav.map(([id,label]) => <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>)}<div className="operator"><b>PG</b><span>Palak Gupta<small>Platform operator</small></span></div></aside>
    <section className="dash-canvas"><header><div><span>NOVA / </span><b>{nav.find(item => item[0] === tab)?.[1]}</b></div><button onClick={refresh}>Refresh ↻</button></header>{message && <div className="dash-notice">{message}<button onClick={() => setMessage('')}>×</button></div>}
      {tab === 'overview' && <Overview services={services} metrics={metrics} incidents={incidents} deployments={deployments} setTab={setTab}/>}
      {tab === 'deployments' && <Records title="Release history" kicker="VERSIONED DELIVERY" records={deployments} kind="deployment"/>}
      {tab === 'incidents' && <Records title="Incident timeline" kicker="RECOVERY AUDIT" records={incidents} kind="incident"/>}
      {tab === 'observability' && <Observability/>}
      {tab === 'infrastructure' && <Infrastructure infrastructure={infrastructure}/>}
      {tab === 'chaos' && <Chaos experiments={experiments} notify={setMessage}/>}
    </section>
  </main>;
}

function Overview({services, metrics, incidents, deployments, setTab}) {
  const cards = [[`${metrics?.requests ?? '—'}`, 'Requests observed', 'Last five minutes'], [`${metrics?.error_rate ?? '—'}%`, 'HTTP error rate', 'Live middleware sample'], [`${incidents.filter(item => item.status === 'open').length}`, 'Active incidents', 'Unresolved recovery events'], [`${services.length}`, 'Services monitored', 'Policy scope']];
  return <><section className="dash-hero"><p className="kicker"><span/>SYSTEMS NOMINAL</p><h1>Operate with<br/><em>certainty.</em></h1><p>Signals, policy-limited recovery, and versioned releases in one calm control plane.</p><button onClick={() => setTab('chaos')}>Open ChaosLab ↗</button></section><section className="metric-grid">{cards.map(([value,label,detail]) => <article key={label}><span>{label}</span><strong>{value}</strong><small>{detail}</small></article>)}</section><section className="dash-grid"><article className="dash-panel"><h2>Service fabric</h2>{services.length ? services.map(service => <div className="service" key={service.name}><i/><span><b>{service.name}</b><small>{service.status === 'healthy' ? 'Control plane ready' : 'Recovery target monitored'}</small></span><em>{service.status}</em></div>) : <p>Loading live service health…</p>}</article><article className="dash-panel pulse-panel"><h2>Operational pulse</h2><strong>{metrics?.request_rate ?? '—'}<small> requests / second</small></strong><div className="bars">{[30,53,44,70,53,87,63,78,48,81,58,69,43,78,57,71].map((height,index) => <i key={index} style={{height: `${height}%`, animationDelay: `${index * 60}ms`}}/>)}</div><p>Streaming FastAPI request telemetry</p></article></section><section className="dash-panel event-panel"><div><h2>Recovery evidence</h2><button onClick={() => setTab('incidents')}>View all</button></div>{incidents.length ? incidents.slice(0, 4).map(incident => <div className="event" key={incident.id}><span>{incident.service}<small>{incident.failure_type.replace('_', ' ')}</small></span><em>{incident.status}</em><time>{formatDate(incident.detected_at)}</time></div>) : <p>No recovery events recorded.</p>}</section>{deployments[0] && <div className="latest-release"><span>LATEST RELEASE</span><b>{deployments[0].version}</b><em>{deployments[0].status}</em><time>{formatDate(deployments[0].completed_at)}</time></div>}</>;
}

function Records({title, kicker, records, kind}) {
  return <section className="records"><p className="kicker"><span/>{kicker}</p><h1>{title}</h1><p className="records-copy">Persisted operational evidence from NOVA’s local Compose control plane.</p><div className="record-list">{records.length ? records.map(record => <article key={record.id}><div><b>{kind === 'deployment' ? record.version : record.service}</b><small>{kind === 'deployment' ? 'Health-gated local API release' : record.failure_type.replace('_', ' ')}</small></div><em className={record.status === 'failed' ? 'danger' : ''}>{record.status}</em><time>{formatDate(kind === 'deployment' ? record.completed_at : record.detected_at)}</time></article>) : <p>No records yet.</p>}</div></section>;
}

function Infrastructure({infrastructure}) {
  if (!infrastructure) return <section className="records"><p className="kicker"><span/>INFRASTRUCTURE AS CODE</p><h1>Terraform</h1><p className="records-copy">Loading Terraform configuration…</p></section>;
  return <section className="infrastructure-page"><p className="kicker"><span/>INFRASTRUCTURE AS CODE</p><h1>Terraform<br/><em>baseline.</em></h1><p className="records-copy">NOVA’s checked-in infrastructure plan is visible here without granting the dashboard cloud credentials or permission to create resources.</p><div className="terraform-hero"><div><span className="tf-badge">TF</span><strong>{infrastructure.provisioner}</strong><small>{infrastructure.provider} · {infrastructure.region}</small></div><em>{infrastructure.status.replace('_', ' ')}</em></div><section className="infra-grid"><article><span>CONFIGURATION</span><code>{infrastructure.configuration_path}</code><p>{infrastructure.note}</p></article><article><span>SAFE LOCAL FLOW</span>{infrastructure.safe_commands.map(command => <code key={command}><b>$</b> {command}</code>)}<p>Review the generated plan before any manual apply.</p></article></section><section className="resource-list"><div><span>DECLARED RESOURCES</span><small>Read-only configuration summary</small></div>{infrastructure.resources.map(resource => <article key={resource.type}><i>◈</i><code>{resource.type}.{resource.name}</code><p>{resource.detail}</p></article>)}</section></section>;
}

function Observability() {
  return <section className="observability-page"><p className="kicker"><span/>PROMETHEUS + GRAFANA</p><h1>Live<br/><em>observability.</em></h1><p className="records-copy">NOVA API metrics are scraped by Prometheus every 10 seconds and visualized below by the provisioned Grafana dashboard.</p><div className="grafana-toolbar"><span><i/> Grafana embedded view</span><a href="http://localhost:3001/d/nova-overview/nova-overview" target="_blank" rel="noreferrer">Open full screen ↗</a></div><div className="grafana-frame"><iframe title="NOVA Grafana dashboard" src="http://localhost:3001/d/nova-overview/nova-overview?orgId=1&kiosk"/></div><p className="grafana-note">If Grafana asks for credentials, use <code>admin</code> and the <code>GRAFANA_ADMIN_PASSWORD</code> from your local <code>.env</code>. It is intentionally not exposed outside your computer.</p></section>;
}

function Chaos({experiments, notify}) {
  return <section className="chaos-page"><p className="kicker"><span/>ISOLATED EXPERIMENTS</p><h1>ChaosLab</h1><div className="chaos-feature"><div><span>SAFE TARGET ONLY</span><h2>Container<br/><em>crash recovery.</em></h2><p>Stop only the isolated demo container, wait for watchdog policy, then verify its health before recording the outcome.</p><button onClick={() => notify('Run `sudo make chaos` in your terminal to begin the bounded experiment.')}>Show run command ↗</button></div><ol><li><b>01</b><span><strong>Fault injection</strong>Stops the allowlisted demo container.</span></li><li><b>02</b><span><strong>Policy recovery</strong>Watchdog applies threshold and cooldown.</span></li><li><b>03</b><span><strong>Verification</strong>ChaosLab confirms service health.</span></li></ol></div><div className="record-list">{experiments.length ? experiments.map(experiment => <article key={experiment.id}><div><b>{experiment.failure_type.replace('_', ' ')}</b><small>{experiment.target}</small></div><em>{experiment.status}</em><time>{formatDate(experiment.started_at)}</time></article>) : <p>No experiments recorded yet.</p>}</div></section>;
}

createRoot(document.getElementById('root')).render(<App/>);
