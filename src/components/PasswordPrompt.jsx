import { useState } from 'react';
import Modal from './Modal.jsx';

export default function PasswordPrompt({ fileName, wrong, onSubmit, onCancel }) {
  const [value, setValue] = useState('');
  const submit = (e) => {
    e.preventDefault();
    onSubmit(value);
  };
  return (
    <Modal
      title="PDF protegido por senha"
      onClose={onCancel}
      footer={
        <>
          <button className="btn ghost" onClick={onCancel}>Cancelar</button>
          <button className="btn primary" onClick={submit}>Abrir</button>
        </>
      }
    >
      <form onSubmit={submit} className="stack">
        <p>
          O arquivo <strong>{fileName}</strong> está protegido. Digite a senha para abri-lo.
        </p>
        <input
          className="input"
          type="password"
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Senha do PDF"
        />
        {wrong && <p className="error-text">Senha incorreta. Tente novamente.</p>}
      </form>
    </Modal>
  );
}
