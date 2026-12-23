export const config = {
  bucket: process.env['FILES_BUCKET'] ?? 'files-dev',
  maxSize: Number(process.env['FILES_MAX_SIZE'] ?? 1000),
};
