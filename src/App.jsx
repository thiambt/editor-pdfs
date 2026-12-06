import { lazy, Suspense } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useRoute, navigate } from './router.js';
import { CATEGORIES, TOOLS, toolById } from './tools/registry.js';
import { Spinner } from './components/ToolShell.jsx';

const views = {
  editar: lazy(() => import('./tools/editor/Editor.jsx')),
  assinar: lazy(() => import('./tools/editor/Editor.jsx')),
  preencher: lazy(() => import('./tools/FillForm.jsx')),
  organizar: lazy(() => import('./tools/Organize.jsx')),
  juntar: lazy(() => import('./tools/Merge.jsx')),
  dividir: lazy(() => import('./tools/Split.jsx')),
  'imagens-para-pdf': lazy(() => import('./tools/ImagesToPdf.jsx')),
  'pdf-para-imagens': lazy(() => import('./tools/PdfToImages.jsx')),
  'marca-dagua': lazy(() => import('./tools/Watermark.jsx')),
  numerar: lazy(() => import('./tools/PageNumbers.jsx')),
  proteger: lazy(() => import('./tools/Protect.jsx')),
  desbloquear: lazy(() => import('./tools/Unlock.jsx')),
};

function Header() {
  return (
    <header className="site-header">
      <a className="brand" href="#/" onClick={(e) => { e.preventDefault(); navigate(''); }}>
        <span className="brand-mark">PDF</span>
        <span>EditorPDF</span>
      </a>
      <span className="privacy-pill">
        <ShieldCheck size={16} /> Seus arquivos não saem do seu computador
      </span>
    </header>
  );
}

function Home() {
  return (
    <main className="home">
      <section className="hero">
        <h1>Todas as ferramentas de PDF em um só lugar</h1>
        <p>
          Edite, assine, organize, converta e proteja seus PDFs. Gratuito e privado: todo o
          processamento acontece aqui no seu navegador, sem enviar nada para servidores.
        </p>
      </section>
      {CATEGORIES.map((cat) => (
        <section key={cat.id} className="tool-section">
          <h2>{cat.title}</h2>
          <div className="tool-grid">
            {TOOLS.filter((t) => t.category === cat.id).map((t) => {
              const Icon = t.icon;
              return (
                <a
                  key={t.id}
                  className="tool-card"
                  href={`#/${t.id}`}
                  style={{ '--accent': t.color }}
                >
                  <span className="tool-icon" style={{ background: t.color }}>
                    <Icon size={24} />
                  </span>
                  <h3>{t.title}</h3>
                  <p>{t.description}</p>
                </a>
              );
            })}
          </div>
        </section>
      ))}
    </main>
  );
}

export default function App() {
  const route = useRoute();
  const id = route.split('/')[0];
  const tool = toolById[id];
  const View = tool && views[id];

  return (
    <div className="app">
      <Header />
      {View ? (
        <Suspense fallback={<Spinner label="Carregando ferramenta..." />}>
          <View key={id} tool={tool} />
        </Suspense>
      ) : (
        <Home />
      )}
      {!View && (
        <footer className="site-footer">
          EditorPDF · processamento 100% local com pdf.js e pdf-lib
        </footer>
      )}
    </div>
  );
}
