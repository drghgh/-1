// ===============================================
// 🔒 Plate POS - Preload Script
// جسر آمن بين العملية الرئيسية والمتصفح
// ===============================================

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // وظائف النظام
  getSystemInfo: () => ipcRenderer.invoke('get-system-info'),
  
  // وظائف الملفات
  selectFile: () => ipcRenderer.invoke('select-file'),
  saveFile: (data) => ipcRenderer.invoke('save-file', data),
  
  // وظائف قاعدة البيانات
  saveData: (key, data) => ipcRenderer.invoke('save-data', key, data),
  loadData: (key) => ipcRenderer.invoke('load-data', key),
  
  // وظائف الطباعة المحسنة
  print: (content) => ipcRenderer.invoke('print', content),
  printReceipt: (receiptHtml) => ipcRenderer.invoke('print-receipt', receiptHtml),
  printSilent: (content) => ipcRenderer.invoke('print-silent', content),
  getPrinters: () => ipcRenderer.invoke('get-printers'),
  printToPrinter: (content, printerName) => ipcRenderer.invoke('print-to-printer', content, printerName),
  
  // وظائف النوافذ
  minimize: () => ipcRenderer.invoke('minimize'),
  maximize: () => ipcRenderer.invoke('maximize'),
  close: () => ipcRenderer.invoke('close'),
  openPrintWindow: (html) => ipcRenderer.invoke('open-print-window', html),
  
  // وظائف الكاميرا
  getCameras: () => ipcRenderer.invoke('get-cameras'),
  startCamera: (deviceId) => ipcRenderer.invoke('start-camera', deviceId),
  stopCamera: (deviceId) => ipcRenderer.invoke('stop-camera', deviceId),
  
  // وظائف الشبكة
  checkConnection: () => ipcRenderer.invoke('check-connection'),
  
  // وظائف التحديث
  checkForUpdates: () => ipcRenderer.invoke('check-updates'),
  downloadUpdate: () => ipcRenderer.invoke('download-update'),
  
  // وظائف الأمان
  encrypt: (data) => ipcRenderer.invoke('encrypt', data),
  decrypt: (data) => ipcRenderer.invoke('decrypt', data),
  
  // وظائف التصدير
  exportData: (data, format) => ipcRenderer.invoke('export-data', data, format),
  
  // وظائف النسخ الاحتياطي
  backup: () => ipcRenderer.invoke('backup'),
  restore: (backupPath) => ipcRenderer.invoke('restore', backupPath),
  
  // وظائف الإشعارات
  showNotification: (title, body) => ipcRenderer.invoke('show-notification', title, body),
  
  // وظائف المتجر
  openStore: () => ipcRenderer.invoke('open-store'),
  
  // وظائف التطبيق
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  restartApp: () => ipcRenderer.invoke('restart-app'),
  
  // مستمعي الأحداث
  onUpdateAvailable: (callback) => ipcRenderer.on('update-available', callback),
  onUpdateDownloaded: (callback) => ipcRenderer.on('update-downloaded', callback),
  onCameraFrame: (callback) => ipcRenderer.on('camera-frame', callback),
  onPrintComplete: (callback) => ipcRenderer.on('print-complete', callback),
  onPrintError: (callback) => ipcRenderer.on('print-error', callback),
  
  // إزالة المستمعين
  removeAllListeners: (channel) => ipcRenderer.removeAllListeners(channel)
});

// API للنظام
const systemAPI = {
  // معلومات النظام
  platform: process.platform,
  arch: process.arch,
  version: process.version,
  
  // متغيرات البيئة الآمنة
  env: {
    NODE_ENV: process.env.NODE_ENV || 'production',
    USERPROFILE: process.env.USERPROFILE,
    APPDATA: process.env.APPDATA,
    TEMP: process.env.TEMP
  }
    // معلومات النظام
    platform: process.platform,
    arch: process.arch,
    version: process.version,
    
    // متغيرات البيئة الآمنة
    env: {
        NODE_ENV: process.env.NODE_ENV || 'production',
        USERPROFILE: process.env.USERPROFILE,
        APPDATA: process.env.APPDATA,
        TEMP: process.env.TEMP
    }
};

// API للأمان
const securityAPI = {
    // تشفير بسيط للبيانات الحساسة
    encrypt: (text, key = 'plate-pos-2024') => {
        let result = '';
        for (let i = 0; i < text.length; i++) {
            const charCode = text.charCodeAt(i) ^ key.charCodeAt(i % key.length);
            result += String.fromCharCode(charCode);
        }
        return btoa(result);
    },
    
    // فك التشفير
    decrypt: (encryptedText, key = 'plate-pos-2024') => {
        try {
            const text = atob(encryptedText);
            let result = '';
            for (let i = 0; i < text.length; i++) {
                const charCode = text.charCodeAt(i) ^ key.charCodeAt(i % key.length);
                result += String.fromCharCode(charCode);
            }
            return result;
        } catch (error) {
            return null;
        }
    },
    
    // توليد معرف فريد
    generateId: () => {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    },
    
    // hash بسيط للكلمات
    simpleHash: (str) => {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32-bit integer
        }
        return Math.abs(hash).toString(36);
    }
};

// API للتخزين المحلي المحسن
const storageAPI = {
    // حفظ البيانات مع التشفير
    setSecure: (key, value) => {
        try {
            const encrypted = securityAPI.encrypt(JSON.stringify(value));
            localStorage.setItem(`secure_${key}`, encrypted);
            return true;
        } catch (error) {
            console.error('Error saving secure data:', error);
            return false;
        }
    },
    
    // استرجاع البيانات المشفرة
    getSecure: (key) => {
        try {
            const encrypted = localStorage.getItem(`secure_${key}`);
            if (!encrypted) return null;
            
            const decrypted = securityAPI.decrypt(encrypted);
            return decrypted ? JSON.parse(decrypted) : null;
        } catch (error) {
            console.error('Error loading secure data:', error);
            return null;
        }
    },
    
    // حذف البيانات المشفرة
    removeSecure: (key) => {
        localStorage.removeItem(`secure_${key}`);
    },
    
    // مسح جميع البيانات المشفرة
    clearSecure: () => {
        const keys = Object.keys(localStorage);
        keys.forEach(key => {
            if (key.startsWith('secure_')) {
                localStorage.removeItem(key);
            }
        });
    }
};

// API للطباعة المحسنة
const printAPI = {
    // طباعة محتوى HTML
    printHTML: (htmlContent, options = {}) => {
        const printWindow = window.open('', '_blank');
        if (!printWindow) return false;
        
        const defaultOptions = {
            title: 'Plate POS - طباعة',
            width: '80mm',
            fontSize: '12px',
            fontFamily: 'Cairo, Arial, sans-serif',
            direction: 'rtl'
        };
        
        const finalOptions = { ...defaultOptions, ...options };
        
        printWindow.document.write(`
            <!DOCTYPE html>
            <html dir="${finalOptions.direction}">
            <head>
                <meta charset="utf-8">
                <title>${finalOptions.title}</title>
                <style>
                    @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@300;400;600;700&display=swap');
                    
                    * {
                        margin: 0;
                        padding: 0;
                        box-sizing: border-box;
                    }
                    
                    body {
                        font-family: ${finalOptions.fontFamily};
                        font-size: ${finalOptions.fontSize};
                        direction: ${finalOptions.direction};
                        background: white;
                        color: black;
                        width: ${finalOptions.width};
                        margin: 0 auto;
                        padding: 5mm;
                    }
                    
                    @media print {
                        body {
                            margin: 0 !important;
                            padding: 2mm !important;
                            background: white !important;
                            color: black !important;
                        }
                        * {
                            color: black !important;
                            background: white !important;
                        }
                    }
                </style>
            </head>
            <body>
                ${htmlContent}
                <script>
                    window.onload = function() {
                        window.print();
                        setTimeout(() => window.close(), 1000);
                    }
                </script>
            </body>
            </html>
        `);
        
        printWindow.document.close();
        return true;
    },
    
    // اختبار الطباعة
    testPrint: () => {
        const testContent = `
            <div style="text-align: center; border-bottom: 2px solid black; padding-bottom: 10px; margin-bottom: 10px;">
                <h2>Plate POS</h2>
                <p>اختبار الطباعة الحرارية</p>
                <p>${new Date().toLocaleString('ar-EG')}</p>
            </div>
            <div style="margin: 10px 0; padding: 5px 0; border-bottom: 1px dashed black;">
                ✅ عرض الطباعة: 80mm
            </div>
            <div style="margin: 10px 0; padding: 5px 0; border-bottom: 1px dashed black;">
                ✅ لون الطباعة: أسود
            </div>
            <div style="margin: 10px 0; padding: 5px 0; border-bottom: 1px dashed black;">
                ✅ الخط: Cairo Arabic
            </div>
            <div style="text-align: center; margin-top: 20px; border-top: 2px solid black; padding-top: 10px;">
                <strong>اختبار ناجح! 🖨️✅</strong>
            </div>
        `;
        
        return printAPI.printHTML(testContent, {
            title: 'اختبار الطباعة - Plate POS'
        });
    }
};

// API للكاميرا والوسائط
const mediaAPI = {
    // الحصول على قائمة الكاميرات
    getCameras: async () => {
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            return devices.filter(device => device.kind === 'videoinput');
        } catch (error) {
            console.error('Error getting cameras:', error);
            return [];
        }
    },
    
    // فتح كاميرا
    openCamera: async (deviceId = null) => {
        try {
            const constraints = {
                video: deviceId ? { deviceId: { exact: deviceId } } : true,
                audio: false
            };
            
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            return stream;
        } catch (error) {
            console.error('Error opening camera:', error);
            return null;
        }
    },
    
    // إغلاق كاميرا
    closeCamera: (stream) => {
        if (stream && stream.getTracks) {
            stream.getTracks().forEach(track => track.stop());
        }
    }
};

// تصدير APIs للنافذة
contextBridge.exposeInMainWorld('electronAPI', electronAPI);
contextBridge.exposeInMainWorld('systemAPI', systemAPI);
contextBridge.exposeInMainWorld('securityAPI', securityAPI);
contextBridge.exposeInMainWorld('storageAPI', storageAPI);
contextBridge.exposeInMainWorld('printAPI', printAPI);
contextBridge.exposeInMainWorld('mediaAPI', mediaAPI);

// إضافة معلومات أن التطبيق يعمل في Electron
contextBridge.exposeInMainWorld('isElectron', true);

// API خاص بـ Plate POS
contextBridge.exposeInMainWorld('PlateElectron', {
    version: '2.0.0',
    platform: 'desktop',
    
    // وظائف خاصة بالتطبيق
    showAbout: () => {
        electronAPI.showMessageBox({
            type: 'info',
            title: 'حول البرنامج',
            message: 'Plate POS v2.0.0',
            detail: 'نظام نقاط البيع المتقدم\n\nالمطور: AS3G\nالهاتف: 01556773660\n\nجميع الحقوق محفوظة © 2024'
        });
    },
    
    // إنشاء نسخة احتياطية
    createBackup: async () => {
        const result = await electronAPI.showSaveDialog({
            title: 'حفظ نسخة احتياطية',
            defaultPath: `PlatePos_Backup_${new Date().toISOString().split('T')[0]}.json`,
            filters: [{ name: 'ملفات JSON', extensions: ['json'] }]
        });
        
        if (!result.canceled && result.filePath) {
            // جمع جميع البيانات
            const backupData = {
                version: '2.0.0',
                timestamp: new Date().toISOString(),
                data: {
                    products: JSON.parse(localStorage.getItem('products') || '[]'),
                    customers: JSON.parse(localStorage.getItem('customers') || '[]'),
                    sales: JSON.parse(localStorage.getItem('sales') || '[]'),
                    settings: JSON.parse(localStorage.getItem('settings') || '{}'),
                    users: JSON.parse(localStorage.getItem('users') || '[]')
                }
            };
            
            const writeResult = await electronAPI.writeFile(
                result.filePath, 
                JSON.stringify(backupData, null, 2)
            );
            
            if (writeResult.success) {
                electronAPI.showMessageBox({
                    type: 'info',
                    title: 'نجح الحفظ',
                    message: 'تم إنشاء النسخة الاحتياطية بنجاح!'
                });
            } else {
                electronAPI.showMessageBox({
                    type: 'error',
                    title: 'فشل الحفظ',
                    message: 'حدث خطأ أثناء حفظ النسخة الاحتياطية:\n' + writeResult.error
                });
            }
        }
    },
    
    // استعادة نسخة احتياطية
    restoreBackup: async () => {
        const result = await electronAPI.showOpenDialog({
            title: 'استعادة نسخة احتياطية',
            filters: [{ name: 'ملفات JSON', extensions: ['json'] }],
            properties: ['openFile']
        });
        
        if (!result.canceled && result.filePaths.length > 0) {
            const confirmResult = await electronAPI.showMessageBox({
                type: 'warning',
                buttons: ['استعادة', 'إلغاء'],
                defaultId: 1,
                title: 'تأكيد الاستعادة',
                message: 'هل تريد استعادة النسخة الاحتياطية؟',
                detail: 'سيتم استبدال جميع البيانات الحالية.'
            });
            
            if (confirmResult.response === 0) {
                const readResult = await electronAPI.readFile(result.filePaths[0]);
                
                if (readResult.success) {
                    try {
                        const backupData = JSON.parse(readResult.data);
                        
                        // استعادة البيانات
                        if (backupData.data) {
                            Object.keys(backupData.data).forEach(key => {
                                localStorage.setItem(key, JSON.stringify(backupData.data[key]));
                            });
                            
                            electronAPI.showMessageBox({
                                type: 'info',
                                title: 'نجحت الاستعادة',
                                message: 'تم استعادة النسخة الاحتياطية بنجاح!\nسيتم إعادة تحميل التطبيق.'
                            });
                            
                            // إعادة تحميل الصفحة
                            setTimeout(() => {
                                window.location.reload();
                            }, 2000);
                        }
                    } catch (error) {
                        electronAPI.showMessageBox({
                            type: 'error',
                            title: 'خطأ في الملف',
                            message: 'الملف المحدد غير صالح أو تالف.'
                        });
                    }
                } else {
                    electronAPI.showMessageBox({
                        type: 'error',
                        title: 'فشل القراءة',
                        message: 'حدث خطأ أثناء قراءة الملف:\n' + readResult.error
                    });
                }
            }
        }
    }
});


console.log('🔒 Preload script loaded successfully - Plate POS Desktop');
