import PasswordPrompt from './PasswordPrompt.jsx';

export default function MultiPdfPrompt({ prompt }) {
  if (!prompt) return null;
  return (
    <PasswordPrompt
      fileName={prompt.file.name}
      wrong={prompt.wrong}
      onSubmit={(p) => prompt.resolve(p)}
      onCancel={() => prompt.resolve(null)}
    />
  );
}
