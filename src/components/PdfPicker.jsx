import { FileText, X } from 'lucide-react';
import FileDrop from './FileDrop.jsx';
import PasswordPrompt from './PasswordPrompt.jsx';
import { ErrorBox, Spinner } from './ToolShell.jsx';
import { formatBytes } from '../lib/files.js';

/**
 * Seletor de um único PDF ligado ao hook usePdfFile.
 * Mostra o arquivo escolhido com opção de trocar.
 */
export default function PdfPicker({ loader, hint }) {
  const { pdf, loading, error, needPassword, openFile, submitPassword, cancelPassword, reset } = loader;
  return (
    <>
      {!pdf && !loading && <FileDrop onFiles={(f) => openFile(f[0])} hint={hint} />}
      {loading && <Spinner label="Abrindo PDF..." />}
      {pdf && (
        <div className="file-chip">
          <FileText size={20} />
          <div>
            <strong>{pdf.name}</strong>
            <span>
              {pdf.numPages} {pdf.numPages === 1 ? 'página' : 'páginas'} · {formatBytes(pdf.bytes.length)}
              {pdf.password ? ' · protegido' : ''}
            </span>
          </div>
          <button className="icon-btn" onClick={reset} title="Trocar arquivo" aria-label="Trocar arquivo">
            <X size={18} />
          </button>
        </div>
      )}
      <ErrorBox>{error}</ErrorBox>
      {needPassword && (
        <PasswordPrompt
          fileName={needPassword.file.name}
          wrong={needPassword.wrong}
          onSubmit={submitPassword}
          onCancel={cancelPassword}
        />
      )}
    </>
  );
}
