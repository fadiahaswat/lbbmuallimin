import React, { useEffect, useState } from 'react';
import { fetchPrivateAttachment, isPrivateAttachmentRef, fetchPublicSchoolLogo, isPublicLogoRef } from '../services/sheetService.js';

// The reference is not a URL. Fetch with the existing authenticated POST channel,
// create a temporary local object URL and revoke it when the view is closed.
export function useAttachmentUrl(ref) {
  const [resolved, setResolved] = useState({ref:null,url:''});
  useEffect(() => {
    if (!isPrivateAttachmentRef(ref) && !isPublicLogoRef(ref)) return;
    let live = true, objectUrl;
    (isPublicLogoRef(ref) ? fetchPublicSchoolLogo(ref) : fetchPrivateAttachment(ref)).then(blob => {
      if (!live) return;
      if (blob) objectUrl = URL.createObjectURL(blob);
      setResolved({ref,url:objectUrl || ''});
    });
    return () => { live = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [ref]);
  return (isPrivateAttachmentRef(ref) || isPublicLogoRef(ref)) ? (resolved.ref === ref ? resolved.url : '') : ref;
}
export function AttachmentImage({src, ...props}) {
  const url = useAttachmentUrl(src);
  if (isPublicLogoRef(src) && !url) return <span role="img" aria-label={props.alt || 'Logo sekolah'} title={props.alt || 'Logo sekolah'} className={(props.className || '') + ' inline-flex items-center justify-center text-[10px] text-slate-400 font-bold'}>{String(props.alt || 'Logo').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase()}</span>;
  return <img {...props} src={url || undefined} />;
}
export function AttachmentFrame({src, ...props}) {
  const url = useAttachmentUrl(src);
  return url ? <iframe {...props} src={url} /> : <p className="text-sm text-slate-500">Memuat atau lampiran tidak tersedia.</p>;
}
export function AttachmentLink({href, children, ...props}) {
  const url = useAttachmentUrl(href);
  return <a {...props} href={url || undefined} aria-disabled={!url} rel="noopener noreferrer">{children}</a>;
}
