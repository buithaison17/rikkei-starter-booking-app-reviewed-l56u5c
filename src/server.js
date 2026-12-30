const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { BookingService, BookingError } = require('./bookingService');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const MAX_BODY_BYTES = 16 * 1024;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    let size = 0;

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new BookingError('Dữ liệu gửi lên quá lớn', 413, 'PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      body += chunk.toString('utf8');
    });

    req.on('end', () => {
      if (!body.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new BookingError('JSON không hợp lệ', 400, 'INVALID_JSON'));
      }
    });

    req.on('error', () => {
      reject(new BookingError('Lỗi đọc dữ liệu request', 400, 'READ_ERROR'));
    });
  });
}

function serveStaticFile(reqPath, res) {
  const safePath = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
  const resolvedPath = path.resolve(PUBLIC_DIR, safePath);

  if (!resolvedPath.startsWith(PUBLIC_DIR)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }

  fs.readFile(resolvedPath, (err, content) => {
    if (err) {
      sendJson(res, 404, { error: 'Không tìm thấy tài nguyên' });
      return;
    }
    const ext = path.extname(resolvedPath);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
}

function createSeededService() {
  const service = new BookingService();
  service.createBooking({
    roomId: 'R101',
    guestName: 'Nguyễn Minh Anh',
    email: 'minhanh@example.com',
    checkIn: '2026-06-10',
    checkOut: '2026-06-12',
    guests: 1
  });
  return service;
}

function createAppServer(bookingService = createSeededService()) {
  return http.createServer(async (req, res) => {
    const requestUrl = new URL(req.url, 'http://localhost');
    const pathname = requestUrl.pathname;

    try {
      if (req.method === 'GET' && pathname === '/api/health') {
        sendJson(res, 200, { status: 'ok' });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/rooms') {
        sendJson(res, 200, { rooms: bookingService.listRooms() });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/bookings') {
        sendJson(res, 200, { bookings: bookingService.listBookings() });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/bookings') {
        const body = await readJsonBody(req);
        const booking = bookingService.createBooking(body);
        sendJson(res, 201, { booking });
        return;
      }

      if (req.method === 'DELETE' && pathname.startsWith('/api/bookings/')) {
        const bookingId = decodeURIComponent(pathname.slice('/api/bookings/'.length));
        const booking = bookingService.cancelBooking(bookingId);
        sendJson(res, 200, { booking });
        return;
      }

      if (req.method === 'GET' && !pathname.startsWith('/api/')) {
        serveStaticFile(pathname, res);
        return;
      }

      sendJson(res, 404, { error: 'Endpoint không tồn tại' });
    } catch (error) {
      if (error instanceof BookingError) {
        sendJson(res, error.statusCode, { error: error.message, code: error.code });
        return;
      }
      sendJson(res, 500, { error: 'Lỗi hệ thống nội bộ' });
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const server = createAppServer();
  server.listen(port, () => {
    console.log(`Booking App đang chạy tại http://localhost:${port}`);
  });
}

module.exports = {
  createAppServer,
  createSeededService
};