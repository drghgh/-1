const crypto = require('crypto');
const fs = require('fs');

// دالة التشفير
function encryptCode(inputFile, outputFile, key) {
    // قراءة محتوى الملف
    const code = fs.readFileSync(inputFile, 'utf8');
    
    // إنشاء متجه التهيئة عشوائياً
    const iv = crypto.randomBytes(16);
    
    // إنشاء مفتاح من الـ key باستخدام SHA-256
    const hash = crypto.createHash('sha256');
    hash.update(key);
    const keyBytes = hash.digest();

    // إنشاء cipher
    const cipher = crypto.createCipheriv('aes-256-cbc', keyBytes, iv);
    
    // تشفير الكود
    let encrypted = cipher.update(code, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    // كتابة الـ IV والكود المشفر في الملف
    const output = iv.toString('hex') + encrypted;
    fs.writeFileSync(outputFile, output);
}

// استخدام الدالة
const inputFile = 'script.js';  // مسار الملف الأصلي
const outputFile = 'script.encrypted.js'; // مسار الملف المشفر
const password = 'Faresas3gxgxg4583'; // مفتاح التشفير - قم بتغييره

try {
    encryptCode(inputFile, outputFile, password);
    console.log('✅ تم تشفير الملف بنجاح!');
} catch (err) {
    console.error('❌ حدث خطأ:', err);
}