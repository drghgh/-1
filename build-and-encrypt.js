const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// إعدادات التشفير
const ENCRYPTION_KEY = 'Faresas3gxgxg4583'; // يمكنك تغيير هذا المفتاح
const ALGORITHM = 'aes-256-cbc';

console.log('🚀 بدء عملية البناء والتشفير...\n');

// 1. بناء التطبيق
console.log('📦 جاري بناء التطبيق...');
try {
    execSync('npm run dist', { stdio: 'inherit' });
    console.log('✅ تم بناء التطبيق بنجاح!\n');
} catch (error) {
    console.error('❌ فشل في بناء التطبيق:', error.message);
    process.exit(1);
}

// 2. البحث عن ملف app.asar
console.log('🔍 البحث عن ملف app.asar...');
const distDir = path.join(__dirname, 'dist');
let appAsarPath = null;

function findAppAsar(dir) {
    const items = fs.readdirSync(dir);
    for (const item of items) {
        const fullPath = path.join(dir, item);
        const stat = fs.statSync(fullPath);
        
        if (stat.isDirectory()) {
            const found = findAppAsar(fullPath);
            if (found) return found;
        } else if (item === 'app.asar') {
            return fullPath;
        }
    }
    return null;
}

appAsarPath = findAppAsar(distDir);

if (!appAsarPath) {
    console.error('❌ لم يتم العثور على ملف app.asar');
    process.exit(1);
}

console.log(`📁 تم العثور على ملف app.asar في: ${appAsarPath}`);

// 3. تشفير ملف app.asar
console.log('🔐 جاري تشفير ملف app.asar...');

function encryptFile(inputPath, outputPath, key) {
    try {
        // قراءة الملف
        const data = fs.readFileSync(inputPath);
        
        // إنشاء متجه التهيئة
        const iv = crypto.randomBytes(16);
        
        // إنشاء مفتاح من الـ key
        const hash = crypto.createHash('sha256');
        hash.update(key);
        const keyBytes = hash.digest();
        
        // تشفير البيانات
        const cipher = crypto.createCipher(ALGORITHM, keyBytes);
        let encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
        
        // دمج IV مع البيانات المشفرة
        const result = Buffer.concat([iv, encrypted]);
        
        // كتابة الملف المشفر
        fs.writeFileSync(outputPath, result);
        
        return true;
    } catch (error) {
        console.error('خطأ في التشفير:', error.message);
        return false;
    }
}

// إنشاء نسخة احتياطية من الملف الأصلي
const backupPath = appAsarPath + '.backup';
fs.copyFileSync(appAsarPath, backupPath);
console.log(`💾 تم إنشاء نسخة احتياطية: ${backupPath}`);

// تشفير الملف
const encryptedPath = appAsarPath + '.encrypted';
if (encryptFile(appAsarPath, encryptedPath, ENCRYPTION_KEY)) {
    // استبدال الملف الأصلي بالمشفر
    fs.unlinkSync(appAsarPath);
    fs.renameSync(encryptedPath, appAsarPath);
    
    console.log('✅ تم تشفير ملف app.asar بنجاح!');
    console.log(`🔑 مفتاح التشفير: ${ENCRYPTION_KEY}`);
    console.log(`📁 الملف المشفر: ${appAsarPath}`);
    console.log(`💾 النسخة الاحتياطية: ${backupPath}`);
} else {
    console.error('❌ فشل في تشفير الملف');
    process.exit(1);
}

// 4. إنشاء ملف فك التشفير
console.log('\n📝 إنشاء ملف فك التشفير...');
const decryptScript = `
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');

const ENCRYPTION_KEY = '${ENCRYPTION_KEY}';
const ALGORITHM = 'aes-256-cbc';

function decryptFile(inputPath, outputPath, key) {
    try {
        // قراءة الملف المشفر
        const encryptedData = fs.readFileSync(inputPath);
        
        // استخراج IV (أول 16 بايت)
        const iv = encryptedData.slice(0, 16);
        const encrypted = encryptedData.slice(16);
        
        // إنشاء مفتاح من الـ key
        const hash = crypto.createHash('sha256');
        hash.update(key);
        const keyBytes = hash.digest();
        
        // فك التشفير
        const decipher = crypto.createDecipher(ALGORITHM, keyBytes);
        const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
        
        // كتابة الملف المفكوك
        fs.writeFileSync(outputPath, decrypted);
        
        return true;
    } catch (error) {
        console.error('خطأ في فك التشفير:', error.message);
        return false;
    }
}

// استخدام الدالة
const appAsarPath = path.join(__dirname, 'app.asar');
const decryptedPath = path.join(__dirname, 'app.asar.decrypted');

if (decryptFile(appAsarPath, decryptedPath, ENCRYPTION_KEY)) {
    console.log('تم فك تشفير الملف بنجاح!');
    // استبدال الملف المشفر بالمفكوك
    fs.unlinkSync(appAsarPath);
    fs.renameSync(decryptedPath, appAsarPath);
} else {
    console.error('فشل في فك التشفير');
}
`;

const decryptScriptPath = path.join(path.dirname(appAsarPath), 'decrypt-app.js');
fs.writeFileSync(decryptScriptPath, decryptScript);
console.log(`📄 تم إنشاء ملف فك التشفير: ${decryptScriptPath}`);

console.log('\n🎉 تمت العملية بنجاح!');
console.log('\n📋 ملخص العملية:');
console.log(`   ✅ تم بناء التطبيق`);
console.log(`   ✅ تم تشفير ملف app.asar`);
console.log(`   ✅ تم إنشاء نسخة احتياطية`);
console.log(`   ✅ تم إنشاء ملف فك التشفير`);
console.log(`\n🔐 مفتاح التشفير: ${ENCRYPTION_KEY}`);
console.log(`\n⚠️  احتفظ بمفتاح التشفير في مكان آمن!`);
