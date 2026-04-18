const { BlobServiceClient } = require('@azure/storage-blob');

const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING;

let blobServiceClient;
if (connectionString) {
  blobServiceClient = BlobServiceClient.fromConnectionString(connectionString);
}

/**
 * Upload a buffer to Azure Blob Storage
 * @param {string} containerName - The container name
 * @param {string} blobName - The blob name (path within container)
 * @param {Buffer} buffer - The file buffer
 * @param {string} contentType - The MIME type of the file
 * @returns {string} The public URL of the uploaded blob
 */
const uploadToBlob = async (containerName, blobName, buffer, contentType) => {
  if (!blobServiceClient) {
    throw new Error('Azure Storage connection string is not configured');
  }

  const containerClient = blobServiceClient.getContainerClient(containerName);
  await containerClient.createIfNotExists({ access: 'blob' });

  const blockBlobClient = containerClient.getBlockBlobClient(blobName);
  await blockBlobClient.uploadData(buffer, {
    blobHTTPHeaders: { blobContentType: contentType }
  });

  return blockBlobClient.url;
};

/**
 * Delete a blob from Azure Blob Storage
 * @param {string} containerName - The container name
 * @param {string} blobName - The blob name (path within container)
 */
const deleteBlob = async (containerName, blobName) => {
  if (!blobServiceClient) return;

  const containerClient = blobServiceClient.getContainerClient(containerName);
  const blockBlobClient = containerClient.getBlockBlobClient(blobName);
  await blockBlobClient.deleteIfExists();
};

module.exports = { uploadToBlob, deleteBlob };
