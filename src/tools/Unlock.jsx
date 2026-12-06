import { useState } from 'react';
import { LockOpen } from 'lucide-react';
import ToolShell, { ErrorBox, SuccessBox } from '../components/ToolShell.jsx';
import PdfPicker from '../components/PdfPicker.jsx';
import { usePdfFile } from '../lib/usePdfFile.js';
import { loadPdfLib, savePdf } from '../lib/pdfdoc.js';
import { baseName, downloadPdf } from '../lib/files.js';

export default function Unlock({ tool }) {
  const loader = usePdfFile();
  const { pdf } = loader;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const save = async () => {
    setSaving(true);
    setError('');
    setDone('');
    try {
      const doc = await loadPdfLib(pdf.bytes, pdf.password);
      downloadPdf(await savePdf(doc), `${baseName(pdf.name)}-sem-senha.pdf`);
      setDone('Pronto! O novo arquivo abre sem senha e sem restrições.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ToolShell tool={tool}>
      <div className="alert info">Use apenas em arquivos seus ou que você tem autorização para desbloquear. Você precisa saber a senha.</div>
      <PdfPicker loader={loader} hint="O PDF será aberto com a senha que você informar" />
      {pdf && (
        <div className="panel">
          {pdf.password ? (
            <p>Senha aceita. Clique abaixo para gerar uma cópia sem proteção.</p>
          ) : (
            <p>
              Este PDF abre sem senha. Se ele tiver restrições de impressão ou cópia, a cópia gerada também ficará sem
              elas.
            </p>
          )}
          <ErrorBox>{error}</ErrorBox>
          <SuccessBox>{done}</SuccessBox>
          <div className="row">
            <button className="btn primary big" onClick={save} disabled={saving}>
              <LockOpen size={18} /> {saving ? 'Removendo...' : 'Remover senha e baixar'}
            </button>
          </div>
        </div>
      )}
    </ToolShell>
  );
}
