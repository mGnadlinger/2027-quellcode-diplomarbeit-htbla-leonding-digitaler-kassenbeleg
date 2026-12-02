export interface FileUpload {
  // null for an already-saved image loaded from the backend (no new file was picked for it)
  file: File | null;
  previewUrl: string;
  // base64 of the saved image, reused on save when the user didn't replace it with a new file
  existingBase64?: string;
}
