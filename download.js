/** Download a PNG produced by the host application, then release the object URL. */
export function downloadArchitecturePng({ blob, filename }) {
  // A canvas in a same-origin frame returns a Blob from another realm.
  if (!(blob?.size > 0) || blob.type !== 'image/png' || typeof blob.arrayBuffer !== 'function') {
    throw new TypeError('Expected a non-empty PNG blob');
  }
  if (typeof filename !== 'string' || !/^[^/\\\x00-\x1f]+\.png$/i.test(filename)) {
    throw new TypeError('Expected a PNG filename without a path');
  }

  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  try {
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
