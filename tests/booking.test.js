const test = require('node:test');
const assert = require('node:assert/strict');
const { BookingService, BookingError } = require('../src/bookingService');

test('lists all available rooms with metadata', () => {
  const service = new BookingService();
  const rooms = service.listRooms();
  assert.equal(rooms.length, 4);
  assert.equal(rooms[0].id, 'R101');
  assert.equal(rooms[0].maxGuests, 1);
});

test('creates a valid booking and calculates total price for short stay', () => {
  const service = new BookingService();
  const booking = service.createBooking({
    roomId: 'R102',
    guestName: 'Trần Văn Bình',
    email: 'binh@example.com',
    checkIn: '2026-07-01',
    checkOut: '2026-07-04',
    guests: 2
  });

  assert.equal(booking.id, 'BK-1001');
  assert.equal(booking.nights, 3);
  assert.equal(booking.discount, 0);
  assert.equal(booking.totalPrice, 2550000);
  assert.equal(booking.status, 'confirmed');
});

test('applies 10% long-stay discount for 5 or more nights', () => {
  const service = new BookingService();
  const booking = service.createBooking({
    roomId: 'R101',
    guestName: 'Lê Thu Hà',
    email: 'ha@example.com',
    checkIn: '2026-07-10',
    checkOut: '2026-07-15',
    guests: 1
  });

  assert.equal(booking.nights, 5);
  assert.equal(booking.subtotal, 2500000);
  assert.equal(booking.discount, 250000);
  assert.equal(booking.totalPrice, 2250000);
});

test('allows back-to-back bookings on checkout day', () => {
  const service = new BookingService();
  service.createBooking({
    roomId: 'R101',
    guestName: 'Khách Một',
    email: 'one@example.com',
    checkIn: '2026-06-10',
    checkOut: '2026-06-12',
    guests: 1
  });

  const nextBooking = service.createBooking({
    roomId: 'R101',
    guestName: 'Khách Hai',
    email: 'two@example.com',
    checkIn: '2026-06-12',
    checkOut: '2026-06-14',
    guests: 1
  });

  assert.equal(nextBooking.status, 'confirmed');
});

test('rejects booking with partial date overlap', () => {
  const service = new BookingService();
  service.createBooking({
    roomId: 'R102',
    guestName: 'Khách Trước',
    email: 'first@example.com',
    checkIn: '2026-06-10',
    checkOut: '2026-06-13',
    guests: 2
  });

  assert.throws(
    () =>
      service.createBooking({
        roomId: 'R102',
        guestName: 'Khách Sau',
        email: 'second@example.com',
        checkIn: '2026-06-12',
        checkOut: '2026-06-15',
        guests: 2
      }),
    (err) => err instanceof BookingError && err.code === 'ROOM_UNAVAILABLE'
  );
});

test('rejects booking that completely wraps an existing booking', () => {
  const service = new BookingService();
  service.createBooking({
    roomId: 'R101',
    guestName: 'Khách Cũ',
    email: 'old@example.com',
    checkIn: '2026-06-10',
    checkOut: '2026-06-12',
    guests: 1
  });

  assert.throws(
    () =>
      service.createBooking({
        roomId: 'R101',
        guestName: 'Khách Bao Trùm',
        email: 'wrap@example.com',
        checkIn: '2026-06-09',
        checkOut: '2026-06-14',
        guests: 1
      }),
    (err) => err instanceof BookingError && err.code === 'ROOM_UNAVAILABLE'
  );
});

test('allows rebooking after previous booking is cancelled', () => {
  const service = new BookingService();
  const first = service.createBooking({
    roomId: 'R201',
    guestName: 'Khách Hủy',
    email: 'cancel@example.com',
    checkIn: '2026-08-01',
    checkOut: '2026-08-03',
    guests: 3
  });

  service.cancelBooking(first.id);

  const rebooked = service.createBooking({
    roomId: 'R201',
    guestName: 'Khách Mới',
    email: 'new@example.com',
    checkIn: '2026-08-01',
    checkOut: '2026-08-03',
    guests: 4
  });

  assert.equal(rebooked.status, 'confirmed');
});

test('rejects empty guest name or invalid email', () => {
  const service = new BookingService();

  assert.throws(
    () =>
      service.createBooking({
        roomId: 'R101',
        guestName: '   ',
        email: 'valid@example.com',
        checkIn: '2026-09-01',
        checkOut: '2026-09-02',
        guests: 1
      }),
    (err) => err instanceof BookingError && err.statusCode === 400
  );

  assert.throws(
    () =>
      service.createBooking({
        roomId: 'R101',
        guestName: 'Nguyễn An',
        email: 'khong-hop-le',
        checkIn: '2026-09-01',
        checkOut: '2026-09-02',
        guests: 1
      }),
    (err) => err instanceof BookingError && err.statusCode === 400
  );
});

test('rejects overly long guest name (> 100 characters)', () => {
  const service = new BookingService();
  const longName = 'A'.repeat(101);

  assert.throws(
    () =>
      service.createBooking({
        roomId: 'R101',
        guestName: longName,
        email: 'long@example.com',
        checkIn: '2026-09-05',
        checkOut: '2026-09-06',
        guests: 1
      }),
    (err) => err instanceof BookingError && err.statusCode === 400
  );
});

test('rejects non-existent calendar dates such as 2026-02-30', () => {
  const service = new BookingService();

  assert.throws(
    () =>
      service.createBooking({
        roomId: 'R101',
        guestName: 'Phạm Long',
        email: 'long2@example.com',
        checkIn: '2026-02-30',
        checkOut: '2026-03-02',
        guests: 1
      }),
    (err) => err instanceof BookingError && err.statusCode === 400
  );
});

test('rejects check-out date on or before check-in date', () => {
  const service = new BookingService();

  assert.throws(
    () =>
      service.createBooking({
        roomId: 'R101',
        guestName: 'Đỗ Mai',
        email: 'mai@example.com',
        checkIn: '2026-10-10',
        checkOut: '2026-10-10',
        guests: 1
      }),
    (err) => err instanceof BookingError && err.statusCode === 400
  );
});

test('rejects guest count exceeding room capacity or unknown room', () => {
  const service = new BookingService();

  assert.throws(
    () =>
      service.createBooking({
        roomId: 'R101',
        guestName: 'Vũ Nam',
        email: 'nam@example.com',
        checkIn: '2026-10-15',
        checkOut: '2026-10-16',
        guests: 3
      }),
    (err) => err instanceof BookingError && err.statusCode === 400
  );

  assert.throws(
    () =>
      service.createBooking({
        roomId: 'R999',
        guestName: 'Vũ Nam',
        email: 'nam@example.com',
        checkIn: '2026-10-15',
        checkOut: '2026-10-16',
        guests: 1
      }),
    (err) => err instanceof BookingError && err.code === 'NOT_FOUND'
  );
});

test('cancels an existing booking and rejects cancelling twice', () => {
  const service = new BookingService();
  const created = service.createBooking({
    roomId: 'R202',
    guestName: 'Hoàng Yến',
    email: 'yen@example.com',
    checkIn: '2026-11-01',
    checkOut: '2026-11-03',
    guests: 2
  });

  const cancelled = service.cancelBooking(created.id);
  assert.equal(cancelled.status, 'cancelled');

  assert.throws(
    () => service.cancelBooking(created.id),
    (err) => err instanceof BookingError && err.code === 'ALREADY_CANCELLED'
  );
});