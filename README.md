# WebSocket Server للـ SensorStream2

سيرفر WebSocket بسيط وسريع لنقل بيانات الحساسات في الوقت الفعلي.

## 🚀 التشغيل السريع

### 1. تثبيت المكتبات
```bash
npm install
```

### 2. تشغيل السيرفر
```bash
npm start
```

سترى رسالة:
```
🚀 WebSocket Server running on port 8080
⏰ Heartbeat interval: 30000ms
🌐 Ready to accept connections...
```

---

## 📡 كيف يعمل؟

### نظام الغرف (Room System)

كل `deviceCode` له غرفة خاصة:

```
Room "40LY-RJHJ-KNF3"
├── Publisher (SensorSender) ──> يرسل البيانات
└── Subscribers (SensorReceiver) ──> يستقبلون البيانات
```

### تدفق البيانات

```
SensorSender                Server                  SensorReceiver
     │                         │                           │
     │ 1. register            │                           │
     │ {role: "publisher"}    │                           │
     ├────────────────────────>│                           │
     │                         │                           │
     │                         │ 2. register               │
     │                         │ {role: "subscriber"}      │
     │                         │<──────────────────────────┤
     │                         │                           │
     │ 3. sensor_data         │                           │
     │ {acc: 9.8, gyro: 0.5}  │                           │
     ├────────────────────────>│ 4. forward data          │
     │                         ├──────────────────────────>│
     │                         │                           │
```

---

## 📝 API الرسائل

### 1. التسجيل في غرفة
**من المرسل (SensorSender):**
```json
{
  "type": "register",
  "deviceCode": "40LY-RJHJ-KNF3",
  "role": "publisher"
}
```

**من المستقبل (SensorReceiver):**
```json
{
  "type": "register",
  "deviceCode": "40LY-RJHJ-KNF3",
  "role": "subscriber"
}
```

**الرد:**
```json
{
  "type": "registered",
  "deviceCode": "40LY-RJHJ-KNF3",
  "role": "publisher",
  "timestamp": 1672531200000
}
```

---

### 2. إرسال بيانات الحساسات
**من المرسل (SensorSender):**
```json
{
  "type": "sensor_data",
  "deviceCode": "40LY-RJHJ-KNF3",
  "timestamp": 1672531200000,
  "data": {
    "accelerometer": {
      "x": 0.1,
      "y": 9.8,
      "z": 0.2
    },
    "gyroscope": {
      "x": 0.5,
      "y": 0.3,
      "z": 0.1
    },
    "battery": 85
  }
}
```

**السيرفر يعيد إرسالها تلقائياً لكل المشتركين في نفس الغرفة.**

---

### 3. Ping/Pong
**من التطبيق:**
```json
{
  "type": "ping"
}
```

**الرد:**
```json
{
  "type": "pong",
  "timestamp": 1672531200000
}
```

---

## ⚙️ الإعدادات (.env)

```env
PORT=8080                    # منفذ السيرفر
MAX_CONNECTIONS=100          # الحد الأقصى للاتصالات
HEARTBEAT_INTERVAL=30000     # فترة فحص الاتصال (ميلي ثانية)
LOG_LEVEL=info              # مستوى التسجيل
```

---

## 🧪 اختبار السيرفر

### باستخدام Chrome Extension

1. ثبت: [Simple WebSocket Client](https://chrome.google.com/webstore)
2. افتح Extension
3. اتصل بـ: `ws://localhost:8080`
4. أرسل رسالة:
```json
{
  "type": "register",
  "deviceCode": "TEST-123",
  "role": "publisher"
}
```
5. يجب أن ترى رد: `{"type": "registered", ...}`

---

## 🌐 النشر على Railway.app

### 1. إنشاء حساب
1. اذهب إلى [railway.app](https://railway.app)
2. سجل دخول بـ GitHub

### 2. نشر المشروع
```bash
# ثبت Railway CLI
npm install -g @railway/cli

# تسجيل الدخول
railway login

# ربط المشروع
railway init

# نشر
railway up
```

### 3. الحصول على URL
بعد النشر، ستحصل على URL مثل:
```
wss://your-app.up.railway.app
```

استخدم هذا الـ URL في التطبيقات الأندرويد.

---

## 📊 السجلات (Logs)

السيرفر يسجل كل العمليات المهمة:

```
✅ New connection from ::1
📊 Total connections: 1
🏠 Created new room: 40LY-RJHJ-KNF3
📤 Publisher registered for room 40LY-RJHJ-KNF3
📊 Room 40LY-RJHJ-KNF3: Publisher: ✅, Subscribers: 0

✅ New connection from ::1
📥 Subscriber added to room 40LY-RJHJ-KNF3 (Total: 1)
📊 Room 40LY-RJHJ-KNF3: Publisher: ✅, Subscribers: 1

📊 Relayed 100 messages total
📊 Relayed 200 messages total
...
```

---

## 🔧 Troubleshooting

### السيرفر لا يعمل؟
```bash
# تأكد من Node.js
node --version  # يجب أن يكون >= 18

# أعد تثبيت المكتبات
rm -rf node_modules
npm install
```

### التطبيق لا يتصل؟
1. تأكد من السيرفر يعمل
2. تأكد من الـ URL صحيح
3. تأكد من جدار الحماية لا يمنع المنفذ 8080

---

## 📈 الأداء المتوقع

- **Latency**: < 50ms
- **Throughput**: 1000+ messages/second
- **Memory**: ~50MB
- **CPU**: < 5% (idle), < 30% (under load)

---

## 🎯 الخطوات القادمة

1. ✅ السيرفر جاهز
2. ⏭️ تعديل SensorSender للاتصال بالسيرفر
3. ⏭️ تعديل SensorReceiver للاستقبال من السيرفر
4. ⏭️ اختبار النظام الكامل
