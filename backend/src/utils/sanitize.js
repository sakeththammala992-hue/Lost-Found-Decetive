/**
 * Strips sensitive fields (privateDetails, secureStorageNote, embedding) from Item documents
 * unless the viewer is the reporter themselves or an administrator.
 */
export function sanitizeItem(itemDoc, viewerUser = null) {
  if (!itemDoc) return null;
  const obj = typeof itemDoc.toObject === 'function' ? itemDoc.toObject() : { ...itemDoc };
  delete obj.embedding;

  const reporterId = obj.reportedBy?._id ? String(obj.reportedBy._id) : String(obj.reportedBy || '');
  const viewerId = viewerUser?._id ? String(viewerUser._id) : '';
  const isOwnerOrAdmin = Boolean(viewerUser && (viewerUser.role === 'admin' || viewerId === reporterId));

  if (!isOwnerOrAdmin) {
    obj.privateDetailsRedacted = Boolean(obj.privateDetails);
    delete obj.privateDetails;
    obj.secureStorageRedacted = Boolean(obj.secureStorageNote);
    delete obj.secureStorageNote;
  }

  return obj;
}
