/**
 * Lightweight zero-dependency multipart/form-data parser for Node HTTP buffers.
 */
export function parseMultipart(bodyBuffer, contentType) {
  const fields = {};
  const files = [];

  if (!contentType || !contentType.includes('multipart/form-data')) {
    return { fields, files };
  }

  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!boundaryMatch) {
    return { fields, files };
  }

  const boundary = boundaryMatch[1] || boundaryMatch[2];
  const boundaryBytes = Buffer.from(`--${boundary}`);
  const headerSep = Buffer.from('\r\n\r\n');

  let pos = bodyBuffer.indexOf(boundaryBytes);
  while (pos !== -1) {
    const start = pos + boundaryBytes.length;
    if (bodyBuffer.slice(start, start + 2).toString() === '--') {
      break; // Closing boundary
    }

    const nextPos = bodyBuffer.indexOf(boundaryBytes, start);
    if (nextPos === -1) break;

    let part = bodyBuffer.slice(start, nextPos);
    if (part.slice(0, 2).toString() === '\r\n') {
      part = part.slice(2);
    }
    if (part.slice(-2).toString() === '\r\n') {
      part = part.slice(0, -2);
    }

    const sepIdx = part.indexOf(headerSep);
    if (sepIdx !== -1) {
      const rawHeaders = part.slice(0, sepIdx).toString('utf8');
      const content = part.slice(sepIdx + 4);

      const dispMatch = rawHeaders.match(/Content-Disposition:\s*form-data;\s*([^\r\n]+)/i);
      if (dispMatch) {
        const disp = dispMatch[1];
        const nameMatch = disp.match(/name="([^"]+)"/i);
        const filenameMatch = disp.match(/filename="([^"]*)"/i);
        const typeMatch = rawHeaders.match(/Content-Type:\s*([^\r\n]+)/i);

        const fieldName = nameMatch ? nameMatch[1] : '';
        if (filenameMatch) {
          files.push({
            fieldName,
            fileName: filenameMatch[1] || 'upload.bin',
            mimeType: typeMatch ? typeMatch[1].trim() : 'application/octet-stream',
            buffer: content,
          });
        } else if (fieldName) {
          fields[fieldName] = content.toString('utf8');
        }
      }
    }

    pos = nextPos;
  }

  return { fields, files };
}
