import { useState } from 'react';
import { Lock } from 'lucide-react';
import ToolShell, { ErrorBox, SuccessBox } from '../components/ToolShell.jsx';
import PdfPicker from '../components/PdfPicker.jsx';
import { usePdfFile } from '../lib/usePdfFile.js';
import { loadPdfLib, savePdf } from '../lib/pdfdoc.js';
import { baseName, downloadPdf } from '../lib/files.js';

const PERMS = [
  ['printing', 'Imprimir'],
  ['copying', 'Copiar texto e imagens'],
  ['modifying', 'Modificar o conteúdo'],
  ['annotating', 'Adicionar comentários'],
  ['fillingForms', 'Preencher formulários'],
  ['documentAssembly', 'Inserir, girar ou excluir páginas'],
];

function randomPassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...bytes)).replace(/[^a-zA-Z0-9]/g, '').slice(0, 20);
}

export default function Protect({ tool }) {
  const loader = usePdfFile();
  const { pdf } = loader;
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [restrict, setRestrict] = useState(false);
  const [owner, setOwner] = useState('');
  const [perms, setPerms] = useState(Object.fromEntries(PERMS.map(([k]) => [k, true])));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const save = async () => {
    setError('');
    setDone('');
    if (pw.length < 4) return setError('Use uma senha com pelo menos 4 caracteres.');
    if (pw !== pw2) return setError('As senhas não coincidem.');
    if (restrict && owner && owner === pw) return setError('A senha de permissões deve ser diferente da senha de abertura.');
    setSaving(true);
    try {
      const doc = await loadPdfLib(pdf.bytes, pdf.password);
      doc.encrypt({
        userPassword: pw,
        ownerPassword: restrict ? owner || randomPassword() : pw,
        permissions: restrict
          ? { ...perms, printing: perms.printing ? 'highResolution' : false, contentAccessibility: true }
          : undefined,
      });
      downloadPdf(await savePdf(doc), `${baseName(pdf.name)}-protegido.pdf`);
      setDone('PDF protegido gerado. Guarde a senha: sem ela não será possível abrir o arquivo.');
    } catch (err) {
      setError(`Não foi possível proteger o PDF: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ToolShell tool={tool}>
      <PdfPicker loader={loader} />
      {pdf && (
        <div className="panel">
          <div className="form-grid">
            <div className="field">
              <label>Senha para abrir</label>
              <input className="input" type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" autoFocus />
            </div>
            <div className="field">
              <label>Repita a senha</label>
              <input className="input" type={show ? 'text' : 'password'} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
            </div>
          </div>
          <label className="check">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Mostrar senha
          </label>
          <label className="check">
            <input type="checkbox" checked={restrict} onChange={(e) => setRestrict(e.target.checked)} /> Restringir o que pode ser feito com o documento
          </label>
          {restrict && (
            <div className="stack" style={{ paddingLeft: 24 }}>
              <span className="muted small">Permitir a quem abrir com a senha:</span>
              {PERMS.map(([k, label]) => (
                <label key={k} className="check">
                  <input type="checkbox" checked={perms[k]} onChange={(e) => setPerms((p) => ({ ...p, [k]: e.target.checked }))} /> {label}
                </label>
              ))}
              <div className="field" style={{ maxWidth: 360 }}>
                <label>Senha de permissões (opcional)</label>
                <input className="input" type={show ? 'text' : 'password'} value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="Gerada automaticamente se vazia" autoComplete="new-password" />
                <span className="muted small">Quem tiver esta senha pode alterar as restrições. Os leitores de PDF respeitam as restrições, mas elas não impedem programas que as ignoram.</span>
              </div>
            </div>
          )}
          <p className="muted small">Criptografia AES-256. Funciona no Adobe Reader, navegadores e leitores atuais.</p>
          <ErrorBox>{error}</ErrorBox>
          <SuccessBox>{done}</SuccessBox>
          <div className="row">
            <button className="btn primary big" onClick={save} disabled={saving}>
              <Lock size={18} /> {saving ? 'Protegendo...' : 'Proteger e baixar'}
            </button>
          </div>
        </div>
      )}
    </ToolShell>
  );
}
