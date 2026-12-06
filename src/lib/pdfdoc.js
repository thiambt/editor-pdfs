import { PDFDocument, PDFName, PDFDict, PDFRawStream, PDFStream } from '@cantoo/pdf-lib';

/**
 * Depois de descriptografar, o pdf-lib mantém o dicionário /Encrypt antigo e
 * as tabelas XRef antigas como objetos soltos. Ao salvar, esses objetos fazem
 * o arquivo parecer criptografado de novo, então removemos todos.
 */
function stripStaleEncryption(doc) {
  const { context } = doc;
  const XRef = PDFName.of('XRef');
  const Standard = PDFName.of('Standard');
  const toDelete = [];
  for (const [ref, obj] of context.enumerateIndirectObjects()) {
    const dict = obj instanceof PDFDict ? obj : obj instanceof PDFRawStream || obj instanceof PDFStream ? obj.dict : null;
    if (!dict) continue;
    const type = dict.get(PDFName.of('Type'));
    const filter = dict.get(PDFName.of('Filter'));
    const isXref = type === XRef;
    const isEncryptDict = obj instanceof PDFDict && filter === Standard && dict.has(PDFName.of('O')) && dict.has(PDFName.of('U'));
    if (isXref || isEncryptDict) toDelete.push(ref);
  }
  toDelete.forEach((ref) => context.delete(ref));
  delete context.trailerInfo.Encrypt;
}

/**
 * Abre um PDF com o pdf-lib para edição. A senha é sempre passada (vazia se
 * não houver) para que arquivos só com restrições também sejam abertos.
 */
export async function loadPdfLib(bytes, password = '') {
  let doc;
  try {
    doc = await PDFDocument.load(bytes, { password: password || '', updateMetadata: false });
  } catch (err) {
    throw new Error(`Não foi possível abrir o PDF para edição: ${err.message}`);
  }
  if (doc.context.isDecrypted) stripStaleEncryption(doc);
  return doc;
}

export async function savePdf(doc) {
  doc.setProducer('EditorPDF');
  doc.setModificationDate(new Date());
  return doc.save();
}
