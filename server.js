require('dotenv').config();
const WebSocket = require('ws');

const PORT = process.env.PORT || 8080;
const HEARTBEAT_INTERVAL = parseInt(process.env.HEARTBEAT_INTERVAL) || 30000;

// 🏠 Room System: كل deviceCode له غرفة خاصة
const rooms = new Map();
// Structure: Map<deviceCode, { publisher: WebSocket, subscribers: Set<WebSocket> }>

// 📊 إحصائيات
let stats = {
  totalConnections: 0,
  activeRooms: 0,
  messagesRelayed: 0,
  startTime: Date.now()
};

// إنشاء WebSocket Server
const wss = new WebSocket.Server({ port: PORT });

console.log(`🚀 WebSocket Server running on port ${PORT}`);
console.log(`⏰ Heartbeat interval: ${HEARTBEAT_INTERVAL}ms`);
console.log(`🌐 Ready to accept connections...`);

// عند اتصال جهاز جديد
wss.on('connection', (ws, req) => {
  const clientIP = req.socket.remoteAddress;
  stats.totalConnections++;
  
  console.log(`\n✅ New connection from ${clientIP}`);
  console.log(`📊 Total connections: ${wss.clients.size}`);
  
  // معلومات الجهاز
  let deviceInfo = {
    deviceCode: null,
    role: null, // 'publisher' or 'subscriber'
    connectedAt: Date.now()
  };
  
  // Heartbeat لمراقبة الاتصال
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });
  
  // عند استقبال رسالة
  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data.toString());
      
      // التعامل مع أنواع الرسائل المختلفة
      switch (message.type) {
        case 'register':
          handleRegister(ws, message, deviceInfo);
          break;
          
        case 'sensor_data':
          handleSensorData(ws, message, deviceInfo);
          break;
          
        case 'ping':
          ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
          break;
          
        default:
          console.log(`⚠️  Unknown message type: ${message.type}`);
      }
    } catch (error) {
      console.error(`❌ Error parsing message:`, error.message);
    }
  });
  
  // عند إغلاق الاتصال
  ws.on('close', () => {
    handleDisconnect(ws, deviceInfo);
  });
  
  // عند حدوث خطأ
  ws.on('error', (error) => {
    console.error(`❌ WebSocket error for ${deviceInfo.deviceCode}:`, error.message);
  });
  
  // رسالة ترحيبية
  ws.send(JSON.stringify({
    type: 'welcome',
    message: 'Connected to SensorStream WebSocket Server',
    timestamp: Date.now()
  }));
});

// 📝 تسجيل الجهاز في غرفة
function handleRegister(ws, message, deviceInfo) {
  const { deviceCode, role } = message;
  
  if (!deviceCode || !role) {
    ws.send(JSON.stringify({
      type: 'error',
      message: 'Missing deviceCode or role'
    }));
    return;
  }
  
  deviceInfo.deviceCode = deviceCode;
  deviceInfo.role = role;
  
  // إنشاء الغرفة إذا لم تكن موجودة
  if (!rooms.has(deviceCode)) {
    rooms.set(deviceCode, {
      publisher: null,
      subscribers: new Set()
    });
    stats.activeRooms++;
    console.log(`🏠 Created new room: ${deviceCode}`);
  }
  
  const room = rooms.get(deviceCode);
  
  if (role === 'publisher') {
    // المرسل (SensorSender)
    if (room.publisher) {
      console.log(`⚠️  Replacing existing publisher for ${deviceCode}`);
    }
    room.publisher = ws;
    console.log(`📤 Publisher registered for room ${deviceCode}`);
  } else if (role === 'subscriber') {
    // المستقبل (SensorReceiver)
    room.subscribers.add(ws);
    console.log(`📥 Subscriber added to room ${deviceCode} (Total: ${room.subscribers.size})`);
  }
  
  // تأكيد التسجيل
  ws.send(JSON.stringify({
    type: 'registered',
    deviceCode,
    role,
    timestamp: Date.now()
  }));
  
  console.log(`✅ ${role} registered for ${deviceCode}`);
  logRoomStatus(deviceCode);
}

// 📡 إعادة إرسال بيانات الحساسات
function handleSensorData(ws, message, deviceInfo) {
  const { deviceCode } = message;
  
  if (!deviceCode) {
    console.log(`⚠️  Sensor data without deviceCode`);
    return;
  }
  
  const room = rooms.get(deviceCode);
  
  if (!room) {
    console.log(`⚠️  No room found for ${deviceCode}`);
    return;
  }
  
  // إعادة إرسال البيانات لكل المشتركين في نفس الغرفة
  let sentCount = 0;
  room.subscribers.forEach(subscriber => {
    if (subscriber.readyState === WebSocket.OPEN) {
      subscriber.send(JSON.stringify(message));
      sentCount++;
    }
  });
  
  stats.messagesRelayed++;
  
  // Log كل 100 رسالة لتجنب الإزعاج
  if (stats.messagesRelayed % 100 === 0) {
    console.log(`📊 Relayed ${stats.messagesRelayed} messages total`);
  }
}

// 🔌 فصل الجهاز
function handleDisconnect(ws, deviceInfo) {
  const { deviceCode, role } = deviceInfo;
  
  if (!deviceCode) {
    console.log(`👋 Client disconnected (not registered)`);
    return;
  }
  
  const room = rooms.get(deviceCode);
  
  if (!room) {
    console.log(`👋 Client disconnected from unknown room: ${deviceCode}`);
    return;
  }
  
  if (role === 'publisher') {
    room.publisher = null;
    console.log(`📤 Publisher disconnected from ${deviceCode}`);
  } else if (role === 'subscriber') {
    room.subscribers.delete(ws);
    console.log(`📥 Subscriber disconnected from ${deviceCode} (Remaining: ${room.subscribers.size})`);
  }
  
  // حذف الغرفة إذا كانت فارغة
  if (!room.publisher && room.subscribers.size === 0) {
    rooms.delete(deviceCode);
    stats.activeRooms--;
    console.log(`🗑️  Removed empty room: ${deviceCode}`);
  }
  
  logRoomStatus(deviceCode);
}

// 📊 عرض حالة الغرفة
function logRoomStatus(deviceCode) {
  const room = rooms.get(deviceCode);
  if (room) {
    console.log(`📊 Room ${deviceCode}: Publisher: ${room.publisher ? '✅' : '❌'}, Subscribers: ${room.subscribers.size}`);
  }
}

// ❤️ Heartbeat - فحص الاتصالات الحية
const heartbeat = setInterval(() => {
  wss.clients.forEach(ws => {
    if (ws.isAlive === false) {
      console.log(`💔 Terminating dead connection`);
      return ws.terminate();
    }
    
    ws.isAlive = false;
    ws.ping();
  });
}, HEARTBEAT_INTERVAL);

// 🧹 تنظيف عند إيقاف السيرفر
wss.on('close', () => {
  clearInterval(heartbeat);
  console.log('\n👋 Server shutting down...');
});

// 📊 عرض الإحصائيات كل دقيقة
setInterval(() => {
  const uptime = Math.floor((Date.now() - stats.startTime) / 1000);
  console.log(`\n📈 Server Stats:`);
  console.log(`   Uptime: ${uptime}s`);
  console.log(`   Active Connections: ${wss.clients.size}`);
  console.log(`   Active Rooms: ${stats.activeRooms}`);
  console.log(`   Total Messages Relayed: ${stats.messagesRelayed}`);
  console.log(`   Total Connections: ${stats.totalConnections}`);
}, 60000);

// معالجة الإيقاف بشكل صحيح
process.on('SIGTERM', () => {
  console.log('\n⚠️  SIGTERM received, closing server...');
  wss.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('\n⚠️  SIGINT received, closing server...');
  wss.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});
