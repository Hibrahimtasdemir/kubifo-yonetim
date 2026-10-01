import "server-only";

export const PROJECT_DOCUMENT_BUCKET = "project-documents";
export const PROJECT_DOCUMENT_MAX_BYTES = 25 * 1024 * 1024;

const DOCUMENT_TYPES = {
  "application/pdf": {
    extension: "pdf",
  },
  "application/msword": {
    extension: "doc",
  },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    {
      extension: "docx",
    },
  "image/jpeg": {
    extension: "jpg",
  },
  "image/png": {
    extension: "png",
  },
} as const;

type ProjectDocumentContentType =
  keyof typeof DOCUMENT_TYPES;

export type ValidatedProjectDocument = {
  bytes: Uint8Array;
  contentType: ProjectDocumentContentType;
  extension: string;
  originalFileName: string;
};

function sanitizeFileName(
  fileName: string,
  extension: string,
) {
  const sanitized = fileName
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[\\/:*?"<>|]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);

  return sanitized || `dokument.${extension}`;
}

function hasPdfSignature(bytes: Uint8Array) {
  const prefix = new TextDecoder("ascii").decode(
    bytes.slice(0, 1024),
  );

  return prefix.includes("%PDF-");
}

function hasJpegSignature(bytes: Uint8Array) {
  return (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  );
}

function hasPngSignature(bytes: Uint8Array) {
  const signature = [
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
  ];

  return (
    bytes.length >= signature.length &&
    signature.every(
      (value, index) => bytes[index] === value,
    )
  );
}

function hasDocSignature(bytes: Uint8Array) {
  const signature = [
    0xd0,
    0xcf,
    0x11,
    0xe0,
    0xa1,
    0xb1,
    0x1a,
    0xe1,
  ];

  return (
    bytes.length >= signature.length &&
    signature.every(
      (value, index) => bytes[index] === value,
    )
  );
}

function hasDocxSignature(bytes: Uint8Array) {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

function signatureMatches(
  contentType: ProjectDocumentContentType,
  bytes: Uint8Array,
) {
  if (contentType === "application/pdf") {
    return hasPdfSignature(bytes);
  }

  if (contentType === "image/jpeg") {
    return hasJpegSignature(bytes);
  }

  if (contentType === "image/png") {
    return hasPngSignature(bytes);
  }

  if (contentType === "application/msword") {
    return hasDocSignature(bytes);
  }

  return hasDocxSignature(bytes);
}

export async function validateProjectDocument(
  file: File,
): Promise<ValidatedProjectDocument | null> {
  if (
    file.size <= 0 ||
    file.size > PROJECT_DOCUMENT_MAX_BYTES
  ) {
    return null;
  }

  const contentType = file.type
    .trim()
    .toLowerCase() as ProjectDocumentContentType;

  const documentType = DOCUMENT_TYPES[contentType];

  if (!documentType) {
    return null;
  }

  const bytes = new Uint8Array(await file.arrayBuffer());

  if (
    bytes.byteLength !== file.size ||
    !signatureMatches(contentType, bytes)
  ) {
    return null;
  }

  return {
    bytes,
    contentType,
    extension: documentType.extension,
    originalFileName: sanitizeFileName(
      file.name,
      documentType.extension,
    ),
  };
}