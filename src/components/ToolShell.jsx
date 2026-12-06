import { ArrowLeft } from 'lucide-react';
import { navigate } from '../router.js';

/** Moldura padrão de uma ferramenta: título, descrição e conteúdo. */
export default function ToolShell({ tool, children, actions, wide = false }) {
  const Icon = tool.icon;
  return (
    <div className={`tool-page${wide ? ' wide' : ''}`}>
      <div className="tool-head">
        <button className="btn ghost small" onClick={() => navigate('')}>
          <ArrowLeft size={16} /> Ferramentas
        </button>
        <div className="tool-title">
          <span className="tool-icon" style={{ background: tool.color }}>
            <Icon size={22} />
          </span>
          <div>
            <h1>{tool.title}</h1>
            <p>{tool.description}</p>
          </div>
        </div>
        {actions && <div className="tool-actions">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function ErrorBox({ children }) {
  if (!children) return null;
  return <div className="alert error">{children}</div>;
}

export function SuccessBox({ children }) {
  if (!children) return null;
  return <div className="alert success">{children}</div>;
}

export function Spinner({ label }) {
  return (
    <div className="spinner-wrap">
      <span className="spinner" />
      {label && <span>{label}</span>}
    </div>
  );
}
