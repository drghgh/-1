const fs = require('fs');
const crypto = require('crypto');
const path = require('path');

// إعدادات فك التشفير
const ENCRYPTION_KEY = 'Faresas3gxgxg4583'; // نفس المفتاح المستخدم في التشفير
const ALGORITHM = 'aes-256-cbc';

console.log('🔓 بدء عملية فك تشفير app.asar...\n');

function decryptFile(inputPath, outputPath, key) {
    try {
        console.log(`📁 قراءة الملف المشفر: ${inputPath}`);
        
        // قراءة الملف المشفر
        const encryptedData = fs.readFileSync(inputPath);
        
        // استخراج IV (أول 16 بايت)
        const iv = encryptedData.slice(0, 16);
        const encrypted = encryptedData.slice(16);
        
        console.log('🔑 فك التشفير...');
        
        // إنشاء مفتاح من الـ key
        const hash = crypto.createHash('sha256');
        hash.update(key);
        const keyBytes = hash.digest();
        
        // فك التشفير
        const decipher = crypto.createDecipheriv(ALGORITHM, keyBytes, iv);
        const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
        
        // كتابة الملف المفكوك
        fs.writeFileSync(outputPath, decrypted);
        
        console.log(`✅ تم فك التشفير بنجاح: ${outputPath}`);
        return true;
    } catch (error) {
        console.error('❌ خطأ في فك التشفير:', error.message);
        return false;
    }
}

// الحصول على مسار الملف من المعاملات أو استخدام المسار الافتراضي
const inputFile = process.argv[2] || path.join(__dirname, 'dist', 'win-unpacked', 'resources', 'app.asar');
const outputFile = process.argv[3] || inputFile + '.decrypted';

// التحقق من وجود الملف
if (!fs.existsSync(inputFile)) {
    console.error(`❌ الملف غير موجود: ${inputFile}`);
    console.log('\n💡 الاستخدام:');
    console.log('   node decrypt-asar.js [مسار الملف المشفر] [مسار الملف المفكوك]');
    console.log('\n📝 مثال:');
    console.log('   node decrypt-asar.js dist/win-unpacked/resources/app.asar app.asar.decrypted');
    process.exit(1);
}

// فك التشفير
if (decryptFile(inputFile, outputFile, ENCRYPTION_KEY)) {
    console.log('\n🎉 تمت عملية فك التشفير بنجاح!');
    console.log(`📁 الملف المفكوك: ${outputFile}`);
    
    // خيار لاستبدال الملف الأصلي
    const readline = require('readline');
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });
    
    rl.question('\n❓ هل تريد استبدال الملف الأصلي بالملف المفكوك؟ (y/n): ', (answer) => {
        if (answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes') {
            try {
                fs.unlinkSync(inputFile);
                fs.renameSync(outputFile, inputFile);
                console.log('✅ تم استبدال الملف الأصلي بالملف المفكوك');
            } catch (error) {
                console.error('❌ خطأ في استبدال الملف:', error.message);
            }
        } else {
            console.log('📁 تم الاحتفاظ بالملفين منفصلين');
        }
        rl.close();
    });
} else {
    console.error('\n❌ فشلت عملية فك التشفير');
    process.exit(1);
}
