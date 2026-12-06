import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';

/**
 * Área para arrastar ou escolher arquivos.
 * accept: string do input (ex.: "application/pdf")
 */
export default function FileDrop({ accept = 'application/pdf,.pdf', multiple = false, onFiles, label, hint, compact = false }) {
  const inputRef = useRef(null);
  const [over, setOver] = useState(false);

  const handle = (list) => {
    const files = Array.from(list || []);
    if (files.length) onFiles(multiple ? files : [files[0]]);
  };

  return (
    <div
      className={`dropzone${over ? ' over' : ''}${compact ? ' compact' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        handle(e.dataTransfer.files);
      }}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        onChange={(e) => {
          handle(e.target.files);
          e.target.value = '';
        }}
      />
      <Upload size={compact ? 20 : 36} />
      <strong>{label || (multiple ? 'Selecionar arquivos' : 'Selecionar arquivo PDF')}</strong>
      {!compact && <span>{hint || 'ou arraste e solte aqui'}</span>}
    </div>
  );
}
