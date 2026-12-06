import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const bucketName = process.env.SUPABASE_STORAGE_BUCKET || 'fitquest';

if (!url || !key) {
  console.error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY belum diset.');
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const options = {
  public: true,
  fileSizeLimit: 8 * 1024 * 1024,
  allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/heic'],
};

const { data: existing, error: getError } = await supabase.storage.getBucket(bucketName);

if (existing && !getError) {
  const { error } = await supabase.storage.updateBucket(bucketName, options);
  if (error) {
    console.error(`Gagal memperbarui bucket: ${error.message}`);
    process.exit(1);
  }
  console.log(`Bucket "${bucketName}" diperbarui (public, 8MB, MIME allowlist).`);
} else {
  const { error } = await supabase.storage.createBucket(bucketName, options);
  if (error) {
    console.error(`Gagal membuat bucket: ${error.message}`);
    process.exit(1);
  }
  console.log(`Bucket "${bucketName}" dibuat (public, 8MB, MIME allowlist).`);
}
