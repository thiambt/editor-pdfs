import { useEffect, useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import {
  PDFTextField,
  PDFCheckBox,
  PDFRadioGroup,
  PDFDropdown,
  PDFOptionList,
  StandardFonts,
} from '@cantoo/pdf-lib';
import ToolShell, { ErrorBox, Spinner } from '../components/ToolShell.jsx';
import PdfPicker from '../components/PdfPicker.jsx';
import PdfPreview from '../components/PdfPreview.jsx';
import { usePdfFile } from '../lib/usePdfFile.js';
import { loadPdfLib, savePdf } from '../lib/pdfdoc.js';
import { baseName, downloadPdf } from '../lib/files.js';
import { navigate } from '../router.js';

function describeField(f) {
  const name = f.getName();
  const base = { name, label: name.split('.').pop().replace(/[_]+/g, ' '), readOnly: f.isReadOnly() };
  if (f instanceof PDFTextField) return { ...base, kind: 'text', value: f.getText() || '', multiline: f.isMultiline(), maxLength: f.getMaxLength() };
  if (f instanceof PDFCheckBox) return { ...base, kind: 'checkbox', value: f.isChecked() };
  if (f instanceof PDFRadioGroup) return { ...base, kind: 'radio', options: f.getOptions(), value: f.getSelected() || '' };
  if (f instanceof PDFDropdown) return { ...base, kind: 'dropdown', options: f.getOptions(), value: f.getSelected()[0] || '', editable: f.isEditable() };
  if (f instanceof PDFOptionList) return { ...base, kind: 'list', options: f.getOptions(), value: f.getSelected(), multi: f.isMultiselect() };
  return null;
}

/** Aplica os valores digitados ao formulário do documento. */
function applyValues(doc, fields, values) {
  const form = doc.getForm();
  const problems = [];
  for (const meta of fields) {
    if (meta.readOnly || !(meta.name in values)) continue;
    const v = values[meta.name];
    try {
      if (meta.kind === 'text') form.getTextField(meta.name).setText(v || undefined);
      else if (meta.kind === 'checkbox') (v ? form.getCheckBox(meta.name).check() : form.getCheckBox(meta.name).uncheck());
      else if (meta.kind === 'radio') (v ? form.getRadioGroup(meta.name).select(v) : form.getRadioGroup(meta.name).clear());
      else if (meta.kind === 'dropdown') (v ? form.getDropdown(meta.name).select(v) : form.getDropdown(meta.name).clear());
      else if (meta.kind === 'list') {
        const list = form.getOptionList(meta.name);
        if (v.length) list.select(v);
        else list.clear();
      }
    } catch (err) {
      problems.push(`${meta.label}: ${err.message}`);
    }
  }
  return problems;
}

async function buildFilled(pdf, fields, values, flatten) {
  const doc = await loadPdfLib(pdf.bytes, pdf.password);
  const problems = applyValues(doc, fields, values);
  const form = doc.getForm();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  form.updateFieldAppearances(font);
  if (flatten) form.flatten();
  return { bytes: await savePdf(doc), problems };
}

export default function FillForm({ tool }) {
  const loader = usePdfFile();
  const { pdf } = loader;
  const [fields, setFields] = useState(null);
  const [values, setValues] = useState({});
  const [flatten, setFlatten] = useState(false);
  const [previewBytes, setPreviewBytes] = useState(null);
  const [previewPage, setPreviewPage] = useState(1);
  const [problems, setProblems] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [hasXfa, setHasXfa] = useState(false);
  const timer = useRef(null);

  useEffect(() => {
    setFields(null);
    setValues({});
    setPreviewBytes(null);
    setPreviewPage(1);
    if (!pdf) return;
    (async () => {
      try {
        const doc = await loadPdfLib(pdf.bytes, pdf.password);
        const form = doc.getForm();
        setHasXfa(form.hasXFA());
        const list = form.getFields().map(describeField).filter(Boolean);
        setFields(list);
        setValues(Object.fromEntries(list.map((f) => [f.name, f.value])));
        setPreviewBytes(pdf.bytes);
      } catch (err) {
        setError(err.message);
        setFields([]);
      }
    })();
  }, [pdf]);

  // Atualiza a pré-visualização pouco depois de cada alteração.
  useEffect(() => {
    if (!pdf || !fields?.length) return undefined;
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        const r = await buildFilled(pdf, fields, values, false);
        setPreviewBytes(r.bytes);
        setProblems(r.problems);
      } catch (err) {
        setProblems([err.message]);
      }
    }, 600);
    return () => clearTimeout(timer.current);
  }, [values, pdf, fields]);

  const set = (name, v) => setValues((s) => ({ ...s, [name]: v }));

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const r = await buildFilled(pdf, fields, values, flatten);
      if (r.problems.length) setProblems(r.problems);
      downloadPdf(r.bytes, `${baseName(pdf.name)}-preenchido.pdf`);
    } catch (err) {
      setError(`Não foi possível gerar o PDF: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const editable = useMemo(() => (fields || []).filter((f) => !f.readOnly), [fields]);

  return (
    <ToolShell tool={tool} wide={Boolean(fields?.length)}>
      <PdfPicker loader={loader} />
      <ErrorBox>{error}</ErrorBox>
      {pdf && fields === null && <Spinner label="Procurando campos..." />}
      {pdf && fields && !fields.length && (
        <div className="alert info">
          Este PDF não tem campos de formulário preenchíveis
          {hasXfa ? ' (ele usa o formato XFA, que não é suportado)' : ''}. Você pode escrever sobre ele com o{' '}
          <a href="#/editar" onClick={(e) => { e.preventDefault(); navigate('editar'); }}>Editor de PDF</a>.
        </div>
      )}
      {pdf && fields?.length > 0 && (
        <div className="two-cols">
          <div className="panel">
            <h3>
              {editable.length} {editable.length === 1 ? 'campo' : 'campos'}
            </h3>
            {hasXfa && <div className="alert info small">Este PDF também contém um formulário XFA; ele será removido e apenas os campos comuns serão mantidos.</div>}
            <div className="form-fields">
              {fields.map((f) => (
                <div className="field" key={f.name}>
                  {f.kind !== 'checkbox' && (
                    <label>
                      {f.label}
                      {f.readOnly && <span className="muted"> (somente leitura)</span>}
                    </label>
                  )}
                  {f.kind === 'text' &&
                    (f.multiline ? (
                      <textarea className="input" rows={3} value={values[f.name]} disabled={f.readOnly} maxLength={f.maxLength} onChange={(e) => set(f.name, e.target.value)} />
                    ) : (
                      <input className="input" value={values[f.name]} disabled={f.readOnly} maxLength={f.maxLength} onChange={(e) => set(f.name, e.target.value)} />
                    ))}
                  {f.kind === 'checkbox' && (
                    <label className="check">
                      <input type="checkbox" checked={values[f.name]} disabled={f.readOnly} onChange={(e) => set(f.name, e.target.checked)} />
                      {f.label}
                    </label>
                  )}
                  {(f.kind === 'radio' || f.kind === 'dropdown') && (
                    <select className="input" value={values[f.name]} disabled={f.readOnly} onChange={(e) => set(f.name, e.target.value)}>
                      <option value="">— nenhum —</option>
                      {f.options.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  )}
                  {f.kind === 'list' && (
                    <select
                      className="input"
                      multiple={f.multi}
                      value={f.multi ? values[f.name] : values[f.name][0] || ''}
                      disabled={f.readOnly}
                      onChange={(e) => set(f.name, Array.from(e.target.selectedOptions).map((o) => o.value))}
                    >
                      {f.options.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  )}
                  {f.label !== f.name && <span className="form-field-name">{f.name}</span>}
                </div>
              ))}
            </div>
            {problems.length > 0 && (
              <div className="alert error small">
                Alguns valores não puderam ser aplicados:
                <ul>{problems.map((p) => <li key={p}>{p}</li>)}</ul>
              </div>
            )}
            <label className="check">
              <input type="checkbox" checked={flatten} onChange={(e) => setFlatten(e.target.checked)} />
              Tornar os campos fixos (não editáveis) no PDF final
            </label>
            <button className="btn primary big" onClick={save} disabled={saving}>
              <Download size={18} /> {saving ? 'Gerando...' : 'Baixar PDF preenchido'}
            </button>
          </div>
          <div className="panel" style={{ position: 'sticky', top: 'calc(var(--header-h) + 16px)' }}>
            <PdfPreview bytes={previewBytes} page={previewPage} onPageChange={setPreviewPage} total={pdf.numPages} />
          </div>
        </div>
      )}
    </ToolShell>
  );
}
