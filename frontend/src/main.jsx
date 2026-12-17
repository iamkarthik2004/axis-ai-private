import React, { useState, useEffect, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import Workspace from './Workspace';
import Auth from './pages/Auth';
import { clearAuthSession, getAuthUser, isAuthenticated, saveAuthSession, verifyAuthSession } from './auth';

const tools = ['Workflow', 'Document', 'Spreadsheet', 'Dashboard', 'Presentation', 'Compare', 'Knowledge', 'OCR'];
const descriptions = [
  'Coordinate multiple office tasks from one instruction.',
  'Draft and summarize documents.',
  'Understand numbers and identify unusual values.',
  'Turn structured data into visual insights.',
  'Build editable slide decks.',
  'Review changes between document versions.',
  'Find answers in your uploaded sources.',
  'Extract text from scanned images.',
];
const labels = {
  Overview: 'Dashboard',
  Workflow: 'Agentic Workflow',
  Knowledge: 'Knowledge Hub',
  Input: 'Input Studio',
  Document: 'Document Studio',
  Spreadsheet: 'Spreadsheet AI',
  Dashboard: 'Dashboard Builder',
  Presentation: 'Presentation AI',
  Compare: 'Document Compare',
  OCR: 'OCR Studio',
  Voice: 'Voice Assistant',
  History: 'Task History',
  Insights: 'AI Insights',
  Settings: 'Settings',
};
const titleFor = (x) => labels[x] || x;

function safeAppTarget(raw) {
  if (!raw || typeof raw !== 'string') return '/app';
  if (raw.startsWith('/app') && !raw.startsWith('//')) return raw;
  return '/app';
}

function Brand({ onNavigate }) {
  return (
    <a
      className="brand"
      href="/"
      onClick={(e) => {
        if (onNavigate) {
          e.preventDefault();
          onNavigate('/');
        }
      }}
    >
      <span>✳</span> AXIS<span className="small"> AI</span>
    </a>
  );
}

function Landing({ onNavigate }) {
  useEffect(() => {
    const obs = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) e.target.classList.add('visible');
        }),
      { threshold: 0.15 }
    );
    document.querySelectorAll('.reveal').forEach((e) => obs.observe(e));
    return () => obs.disconnect();
  }, []);

  const go = (path) => (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <>
      <nav>
        <Brand onNavigate={onNavigate} />
        <div>
          <a href="#product">Product</a>
          <a href="#features">Capabilities</a>
          <a href="#about">About</a>
          <a href="/app/workflow" onClick={go('/app/workflow')}>Agentic Workflow</a>
          <a href="/app/knowledge" onClick={go('/app/knowledge')}>Knowledge Hub</a>
        </div>
        <a className="button" href="/auth" onClick={go('/auth')}>Try AXIS ↗</a>
      </nav>
      <section className="hero">
        <div className="eyebrow">01 / THE INTELLIGENT WORKSPACE</div>
        <h1>Work, in<br /><em>motion.</em></h1>
        <p>From a single instruction to an entire office workflow.<br />Documents, data and presentations — working together.</p>
        <a className="button dark" href="/auth" onClick={go('/auth')}>Enter workspace ↗</a>
        <div className="orbit" aria-hidden="true">
          {Array.from({ length: 19 }, (_, i) => (
            <i key={i} style={{ '--i': i }} />
          ))}
        </div>
        <span className="scroll">SCROLL TO EXPLORE ↓</span>
      </section>
      <section id="product" className="story">
        <div className="sticky">
          <div className="eyebrow">02 / ONE INSTRUCTION</div>
          <h2>Less switching.<br />More doing.</h2>
          <div className="pipeline">
            {['Your instruction', 'Workflow planner', 'Specialized agents', 'Review & export'].map((x, i) => (
              <div key={x}>
                <small>0{i + 1}</small>
                {x}
                <span>↘</span>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section id="features" className="features">
        <div className="eyebrow">03 / CAPABILITIES</div>
        <h2 className="reveal">One workspace.<br />Many possibilities.</h2>
        {tools.map((x, i) => (
          <a className="feature reveal" href={'/app?tool=' + x} onClick={go('/app?tool=' + x)} key={x}>
            <small>0{i + 1}</small>
            <h3>{titleFor(x)}</h3>
            <p>{descriptions[i]}</p>
            <span>↗</span>
          </a>
        ))}
      </section>
      <section id="about" className="closing">
        <div className="eyebrow">04 / BUILT FOR THE WAY YOU WORK</div>
        <h2>Make room for<br />better work.</h2>
        <a className="button" href="/auth" onClick={go('/auth')}>Try AXIS AI ↗</a>
        <p>Research project · SJCET Palai · 2026–27</p>
      </section>
    </>
  );
}

function App() {
  const [route, setRoute] = useState(() => window.location.pathname + window.location.search);
  const [user, setUser] = useState(() => (isAuthenticated() ? getAuthUser() : null));

  const navigate = useCallback((to, { replace = false } = {}) => {
    if (replace) {
      window.history.replaceState({}, '', to);
    } else {
      window.history.pushState({}, '', to);
    }
    setRoute(window.location.pathname + window.location.search);
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!isAuthenticated()) return;
    let active = true;
    verifyAuthSession().then((verifiedUser) => {
      if (!active) return;
      setUser(verifiedUser);
      if (!verifiedUser && window.location.pathname.startsWith('/app')) {
        const intended = window.location.pathname + window.location.search;
        navigate(`/auth?next=${encodeURIComponent(intended)}`, { replace: true });
      }
    });
    return () => {
      active = false;
    };
  }, [navigate]);

  const pathname = window.location.pathname;
  const searchParams = new URLSearchParams(window.location.search);
  const authed = Boolean(user && isAuthenticated());
  const isCallbackPath = pathname === '/auth/callback';
  const isAuthPath = pathname === '/auth' || pathname === '/login' || pathname === '/signup';
  const isAppPath = pathname === '/app' || pathname.startsWith('/app/');

  useEffect(() => {
    if (!isCallbackPath) return;
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const token = hashParams.get('token');
    const nextTarget = safeAppTarget(hashParams.get('next'));
    window.history.replaceState({}, '', '/auth/callback');

    if (!token) {
      navigate('/auth?error=' + encodeURIComponent('Google sign-in did not return a session token.'), { replace: true });
      return;
    }

    let active = true;
    fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (resp) => {
        const data = await resp.json();
        if (!resp.ok || !data?.user) {
          throw new Error(data?.detail || 'Could not verify Google sign-in session.');
        }
        return data.user;
      })
      .then((verifiedUser) => {
        if (!active) return;
        saveAuthSession(token, verifiedUser);
        setUser(verifiedUser);
        navigate(nextTarget, { replace: true });
      })
      .catch((err) => {
        if (!active) return;
        clearAuthSession();
        navigate('/auth?error=' + encodeURIComponent(err.message || 'Google sign-in failed.'), { replace: true });
      });

    return () => {
      active = false;
    };
  }, [isCallbackPath, navigate]);

  useEffect(() => {
    if (isCallbackPath) return;
    if (isAppPath && !authed) {
      const intended = pathname + window.location.search;
      const target =
        intended && intended !== '/app'
          ? `/auth?next=${encodeURIComponent(intended)}`
          : '/auth';
      navigate(target, { replace: true });
    } else if (isAuthPath && authed) {
      const nextTarget = safeAppTarget(searchParams.get('next'));
      navigate(nextTarget, { replace: true });
    }
  }, [isCallbackPath, isAppPath, isAuthPath, authed, pathname, route, navigate]);

  const handleAuthSuccess = (authenticatedUser) => {
    setUser(authenticatedUser);
    const nextTarget = safeAppTarget(new URLSearchParams(window.location.search).get('next'));
    navigate(nextTarget, { replace: true });
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Stateless client logout still clears local session
    }
    clearAuthSession();
    setUser(null);
    navigate('/auth', { replace: true });
  };

  if (isCallbackPath) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          fontFamily: 'Arial, Helvetica, sans-serif',
          background: '#ffffff',
          color: '#171827',
        }}
      >
        <p style={{ fontSize: 15 }}>Completing Google sign-in…</p>
      </div>
    );
  }

  if (isAppPath && authed) {
    return <Workspace user={user} onLogout={handleLogout} onGoHome={() => navigate('/')} />;
  }

  if (isAuthPath || (isAppPath && !authed)) {
    const initialMode = pathname === '/login' ? 'login' : 'signup';
    return (
      <Auth
        initialMode={initialMode}
        onAuthSuccess={handleAuthSuccess}
        onBackHome={() => navigate('/')}
      />
    );
  }

  return <Landing onNavigate={navigate} />;
}

createRoot(document.getElementById('root')).render(<App />);
