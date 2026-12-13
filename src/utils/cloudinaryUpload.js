/**
 * Cloudinary Signed Multipart Upload Utilities
 * Builds exact FormData payloads from server-signed parameters without mutating
 * timestamps, public_id, folder, or boolean/integer flags (e.g. overwrite="1").
 */

export function dataUriToBlob(dataUri) {
  if (typeof dataUri !== 'string') {
    throw new Error('Expected base64 data URI string.');
  }
  const commaIdx = dataUri.indexOf(',');
  if (commaIdx === -1) {
    throw new Error('Invalid base64 data URI format.');
  }
  const header = dataUri.slice(0, commaIdx);
  const base64 = dataUri.slice(commaIdx + 1);
  const mimeMatch = header.match(/^data:([^;]+);base64$/i);
  const mimeType = mimeMatch ? mimeMatch[1].toLowerCase() : 'application/octet-stream';

  const binaryStr = atob(base64);
  const len = binaryStr.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export function blobToDataUri(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function resolveMimeTypeFromDataUri(dataUri) {
  if (typeof dataUri !== 'string') return '';
  const match = dataUri.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,/i);
  return match ? match[1].toLowerCase() : '';
}

/**
 * Produces exact multipart field entries from a server signature payload.
 * Guarantees every backend-signed parameter is forwarded byte-for-byte unchanged.
 */
export function buildCloudinaryMultipartEntries(signedPayload, filePayload) {
  if (!signedPayload?.uploadUrl || !signedPayload?.apiKey || !signedPayload?.signature) {
    throw new Error('Incomplete Cloudinary signature payload from server.');
  }
  if (!signedPayload.params || !signedPayload.params.timestamp) {
    throw new Error('Missing signed parameters or timestamp in server signature response.');
  }

  const entries = [
    ['file', filePayload],
    ['api_key', String(signedPayload.apiKey)],
    ['signature', String(signedPayload.signature)],
  ];

  // Forward every server-signed parameter untouched (preserving overwrite="1", timestamp, folder, public_id)
  for (const [key, value] of Object.entries(signedPayload.params)) {
    if (value === undefined || value === null || value === '') continue;
    entries.push([key, String(value)]);
  }

  return entries;
}

export function buildCloudinaryMultipartFormData(signedPayload, filePayload) {
  const formData = new FormData();
  for (const [key, value] of buildCloudinaryMultipartEntries(signedPayload, filePayload)) {
    formData.append(key, value);
  }
  return formData;
}

export async function postSignedMultipartToCloudinary(signedPayload, filePayload, fetchImpl = fetch) {
  const formData = buildCloudinaryMultipartFormData(signedPayload, filePayload);

  const response = await fetchImpl(signedPayload.uploadUrl, {
    method: 'POST',
    body: formData,
  });

  const contentType = response.headers?.get?.('content-type') || '';
  const result = contentType.includes('application/json')
    ? await response.json()
    : await response.text().then((txt) => {
        try {
          return JSON.parse(txt);
        } catch {
          return { error: { message: txt || 'Cloudinary upload failed.' } };
        }
      });

  if (!response.ok || result?.error) {
    const cldMsg = result?.error?.message || result?.message || `HTTP ${response.status}`;
    const err = new Error(`Media upload failed: ${cldMsg}`);
    err.status = response.status;
    err.cloudinaryError = result?.error || result;
    throw err;
  }

  return result;
}

/**
 * Executes the authenticated CMS media signed multipart upload workflow:
 * 1) Request signed upload params from authenticated backend
 * 2) POST multipart FormData directly to Cloudinary with exact signed params
 * 3) Register uploaded asset metadata with backend CMS DB
 */
export async function uploadMediaWithSignature(payload, apiClient, fetchImpl = fetch) {
  const {
    file = null,
    fileData = '',
    originalName = 'upload.webp',
    mimeType: explicitMimeType = '',
    altText = '',
    uploadType = 'media_library',
  } = payload || {};

  const inferredMime =
    explicitMimeType ||
    (file?.type ? file.type.toLowerCase() : '') ||
    resolveMimeTypeFromDataUri(fileData) ||
    'image/webp';

  const fileBlob = file instanceof Blob ? file : dataUriToBlob(fileData);
  const fileSize = fileBlob.size || null;

  let signed;
  try {
    signed = await apiClient.getMediaUploadSignature({
      uploadType,
      originalName,
      mimeType: inferredMime,
      fileSize,
    });
  } catch (err) {
    // Only fall back to local server storage if Cloudinary is explicitly unconfigured (e.g. offline dev)
    if (err.code === 'CLOUDINARY_NOT_CONFIGURED') {
      const fallbackDataUri = fileData || (await blobToDataUri(fileBlob));
      return apiClient.uploadMediaLegacy({
        fileData: fallbackDataUri,
        originalName,
        altText,
        uploadType,
      });
    }
    throw err;
  }

  const cldRes = await postSignedMultipartToCloudinary(signed, fileBlob, fetchImpl);

  return apiClient.completeMediaUpload({
    secureUrl: cldRes.secure_url,
    publicId: cldRes.public_id,
    assetFolder: cldRes.asset_folder || signed.folder,
    bytes: cldRes.bytes || fileSize || 0,
    format: cldRes.format || '',
    mimeType: inferredMime,
    originalName,
    altText,
    uploadType: signed.uploadType || uploadType,
  });
}

/**
 * Executes authenticated Portfolio asset (Resume PDF / Intro Video) signed multipart upload.
 */
export async function uploadPortfolioWithSignature(uploadType, payload, apiClient, fetchImpl = fetch) {
  const {
    file = null,
    base64Data = '',
    fileName = 'asset',
    mimeType = '',
    title = '',
    posterUrl = '',
  } = payload || {};

  const resolvedMime =
    (mimeType || file?.type || (uploadType === 'portfolio_resume' ? 'application/pdf' : 'video/mp4')).toLowerCase();

  const fileBlob =
    file instanceof Blob
      ? file
      : dataUriToBlob(`data:${resolvedMime};base64,${base64Data}`);
  const fileSize = fileBlob.size || null;

  let signed;
  try {
    signed = await apiClient.getPortfolioUploadSignature({
      uploadType,
      originalName: fileName,
      mimeType: resolvedMime,
      fileSize,
    });
  } catch (err) {
    if (err.code === 'CLOUDINARY_NOT_CONFIGURED') {
      const rawBase64 =
        base64Data ||
        (await blobToDataUri(fileBlob)).split(',')[1];
      if (uploadType === 'portfolio_resume') {
        return apiClient.uploadPortfolioResumeLegacy({ fileName, mimeType: resolvedMime, base64Data: rawBase64 });
      }
      return apiClient.uploadPortfolioVideoLegacy({ fileName, mimeType: resolvedMime, base64Data: rawBase64, title, posterUrl });
    }
    throw err;
  }

  const cldRes = await postSignedMultipartToCloudinary(signed, fileBlob, fetchImpl);

  return apiClient.completePortfolioUpload({
    uploadType: signed.uploadType || uploadType,
    secureUrl: cldRes.secure_url,
    publicId: cldRes.public_id,
    assetFolder: cldRes.asset_folder || signed.folder,
    bytes: cldRes.bytes || fileSize || 0,
    fileName,
    mimeType: resolvedMime,
    title,
    posterUrl,
  });
}
