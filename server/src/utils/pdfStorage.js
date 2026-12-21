// Load the existing Cloudinary SDK only for storage operations. Link-only
// papers and the public catalog do not need an upload client.
async function uploader() {
  const sdk = await import("cloudinary");
  return (sdk.v2 || sdk.default.v2).uploader;
}

export async function uploadToCloudinary(file, options = {}) {
  const client = await uploader();
  return new Promise((resolve,reject) => {
    const stream = client.upload_stream(
      {folder:"unseen-class/pdfs",resource_type:"image",...options},
      (error,result) => error ? reject(error) : resolve(result)
    );
    stream.on("error",reject);
    stream.end(file.buffer);
  });
}

export async function removeFromCloudinary(assetId, options = {}) {
  const client = await uploader();
  return client.destroy(assetId,{resource_type:"image",...options});
}
