// دالة فك التشفير
function decryptCode(inputFile, outputFile, key) {
    // قراءة الملف المشفر
    const data = fs.readFileSync(inputFile, 'utf8');
    
    // استخراج IV والنص المشفر
    const iv = Buffer.from(data.slice(0, 32), 'hex');
    const encrypted = data.slice(32);
    
    // إنشاء مفتاح
    const hash = crypto.createHash('sha256');
    hash.update(key);
    const keyBytes = hash.digest();
    
    // فك التشفير
    const decipher = crypto.createDecipheriv('aes-256-cbc', keyBytes, iv);
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    // كتابة الكود في ملف
    fs.writeFileSync(outputFile, decrypted);
}