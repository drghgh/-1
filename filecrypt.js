// filecrypt.js
// Usage:
//   node filecrypt.js encrypt  inputFile  outputFile  password
//   node filecrypt.js decrypt  inputFile  outputFile  password

const fs = require('fs');
const crypto = require('crypto');
const { pipeline } = require('stream');
const { promisify } = require('util');
const pipe = promisify(pipeline);

const SALT_LEN = 16;       // bytes
const IV_LEN = 12;         // bytes for GCM
const TAG_LEN = 16;        // authentication tag length
const KEY_LEN = 32;        // AES-256

function deriveKey(password, salt) {
  // scryptSync is safe and reasonably fast; adjust N/r/p by platform if needed
  return crypto.scryptSync(password, salt, KEY_LEN);
}

async function encryptFile(inputPath, outputPath, password) {
  const salt = crypto.randomBytes(SALT_LEN);
  const iv = crypto.randomBytes(IV_LEN);
  const key = deriveKey(password, salt);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

  // create streams
  const input = fs.createReadStream(inputPath);
  const output = fs.createWriteStream(outputPath, { flags: 'w' });

  // write header: salt + iv
  output.write(salt);
  output.write(iv);

  try {
    await pipe(input, cipher, output);
    // After piping finishes, get authTag and append it
    const authTag = cipher.getAuthTag(); // 16 bytes
    fs.appendFileSync(outputPath, authTag);
    console.log('Encrypted →', outputPath);
  } catch (err) {
    // remove partial file on error
    try { fs.unlinkSync(outputPath); } catch (_) {}
    throw err;
  }
}

async function decryptFile(inputPath, outputPath, password) {
  const stat = fs.statSync(inputPath);
  const totalSize = stat.size;
  if (totalSize < SALT_LEN + IV_LEN + TAG_LEN) {
    throw new Error('File too small or not a valid encrypted file.');
  }

  // read header (salt + iv)
  const headerBuffer = Buffer.alloc(SALT_LEN + IV_LEN);
  const fd = fs.openSync(inputPath, 'r');
  fs.readSync(fd, headerBuffer, 0, headerBuffer.length, 0);
  const salt = headerBuffer.slice(0, SALT_LEN);
  const iv = headerBuffer.slice(SALT_LEN, SALT_LEN + IV_LEN);

  // read auth tag from file end
  const authTag = Buffer.alloc(TAG_LEN);
  fs.readSync(fd, authTag, 0, TAG_LEN, totalSize - TAG_LEN);
  fs.closeSync(fd);

  const key = deriveKey(password, salt);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);

  // Encrypted payload region is from offset (SALT+IV) to (totalSize - TAG_LEN - 1)
  const encStart = SALT_LEN + IV_LEN;
  const encEnd = totalSize - TAG_LEN - 1; // createReadStream end param is inclusive

  const input = fs.createReadStream(inputPath, { start: encStart, end: encEnd });
  const output = fs.createWriteStream(outputPath, { flags: 'w' });

  try {
    await pipe(input, decipher, output);
    console.log('Decrypted →', outputPath);
  } catch (err) {
    // On auth failure or corruption you'll get an error here
    try { fs.unlinkSync(outputPath); } catch (_) {}
    throw err;
  }
}

async function main() {
  const [,, cmd, input, output, password] = process.argv;
  if (!cmd || !input || !output || !password) {
    console.log('Usage: node filecrypt.js <encrypt|decrypt> <input> <output> <password>');
    process.exit(1);
  }

  try {
    if (cmd === 'encrypt') {
      await encryptFile(input, output, password);
    } else if (cmd === 'decrypt') {
      await decryptFile(input, output, password);
    } else {
      throw new Error('Unknown command: ' + cmd);
    }
  } catch (err) {
    console.error('Error:', err.message || err);
    process.exit(2);
  }
}

if (require.main === module) main();
